import type { CustomerInfo, PurchasesPackage } from "react-native-purchases";
import Purchases, { LOG_LEVEL, PACKAGE_TYPE, PURCHASES_ERROR_CODE } from "react-native-purchases";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Linking, Platform } from "react-native";

import { useAuth } from "./auth";
import { supabase } from "../lib/supabase";
import { captureApiError } from "../services/CrashReportingService";

export const PEEFIT_PREMIUM_ENTITLEMENT = "peefit_premium";

type PremiumPlan = "monthly" | "annual";
type PremiumStatus = "active" | "inactive" | "cancelled" | "expired" | "refunded" | "billing_issue" | "pending" | "unavailable";
type PremiumContextValue = {
  configured: boolean;
  loading: boolean;
  purchasing: boolean;
  isPremium: boolean;
  status: PremiumStatus;
  monthlyPackage?: PurchasesPackage;
  annualPackage?: PurchasesPackage;
  managementUrl?: string;
  error?: string;
  refresh: () => Promise<void>;
  purchase: (plan: PremiumPlan) => Promise<"purchased" | "pending" | "cancelled">;
  restore: () => Promise<boolean>;
  manage: () => Promise<void>;
};

const PremiumContext = createContext<PremiumContextValue | undefined>(undefined);
let sdkConfigured = false;

export function PremiumProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [monthlyPackage, setMonthlyPackage] = useState<PurchasesPackage>();
  const [annualPackage, setAnnualPackage] = useState<PurchasesPackage>();
  const [serverStatus, setServerStatus] = useState<PremiumStatus>("inactive");
  const [serverActive, setServerActive] = useState(false);
  const [error, setError] = useState<string>();
  const currentUserId = useRef<string | undefined>(undefined);

  const loadServerState = useCallback(async () => {
    if (!supabase || !user?.id) { setServerActive(false); setServerStatus("inactive"); return; }
    const { data, error: queryError } = await supabase.from("user_subscriptions").select("status,is_active,end_date").eq("user_id", user.id).maybeSingle();
    if (queryError) throw queryError;
    const active = Boolean(data?.is_active) && (!data?.end_date || new Date(data.end_date).getTime() > Date.now());
    setServerActive(active);
    setServerStatus(mapServerStatus(data?.status, active));
  }, [user?.id]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      await loadServerState();
      if (!configured) return;
      const [info, offerings] = await Promise.all([Purchases.getCustomerInfo(), Purchases.getOfferings()]);
      setCustomerInfo(info);
      const packages = offerings.current?.availablePackages ?? [];
      setMonthlyPackage(packages.find((item) => item.packageType === PACKAGE_TYPE.MONTHLY || /month/i.test(item.identifier)));
      setAnnualPackage(packages.find((item) => item.packageType === PACKAGE_TYPE.ANNUAL || /annual|year/i.test(item.identifier)));
    } catch (caught) {
      captureApiError(caught, { service: "PremiumProvider", operation: "refresh" });
      setError(messageFromError(caught));
    } finally {
      setLoading(false);
    }
  }, [configured, loadServerState]);

  useEffect(() => {
    const key = Platform.OS === "android" ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY : Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY : undefined;
    if (!key || Platform.OS === "web") { setConfigured(false); setLoading(false); setServerStatus("unavailable"); return; }
    try {
      if (!sdkConfigured) {
        Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO);
        Purchases.configure({ apiKey: key });
        sdkConfigured = true;
      }
      setConfigured(true);
    } catch (caught) {
      setError(messageFromError(caught));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!configured) { void loadServerState().finally(() => setLoading(false)); return; }
    let mounted = true;
    async function identify() {
      try {
        if (user?.id && currentUserId.current !== user.id) {
          const result = await Purchases.logIn(user.id);
          currentUserId.current = user.id;
          if (mounted) setCustomerInfo(result.customerInfo);
        } else if (!user?.id && currentUserId.current) {
          const info = await Purchases.logOut();
          currentUserId.current = undefined;
          if (mounted) setCustomerInfo(info);
        }
        if (mounted) await refresh();
      } catch (caught) {
        captureApiError(caught, { service: "PremiumProvider", operation: "identify" });
        if (mounted) { setError(messageFromError(caught)); setLoading(false); }
      }
    }
    void identify();
    const listener = (info: CustomerInfo) => { if (mounted) { setCustomerInfo(info); void loadServerState(); } };
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => { mounted = false; Purchases.removeCustomerInfoUpdateListener(listener); };
  }, [configured, loadServerState, refresh, user?.id]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active" && user?.id) void refresh(); });
    return () => subscription.remove();
  }, [refresh, user?.id]);

  const purchase = useCallback(async (plan: PremiumPlan) => {
    if (!configured) throw new Error("Peefit Premium purchases are not configured for this build.");
    if (!user?.id) throw new Error("Sign in before purchasing Peefit Premium.");
    const selected = plan === "annual" ? annualPackage : monthlyPackage;
    if (!selected) throw new Error("This subscription plan is not available from the store yet.");
    setPurchasing(true); setError(undefined);
    try {
      const result = await Purchases.purchasePackage(selected);
      setCustomerInfo(result.customerInfo);
      await loadServerState();
      return "purchased" as const;
    } catch (caught) {
      const purchaseError = caught as { code?: string; userCancelled?: boolean };
      if (purchaseError.userCancelled || purchaseError.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return "cancelled" as const;
      if (purchaseError.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
        setServerStatus("pending");
        return "pending" as const;
      }
      captureApiError(caught, { service: "PremiumProvider", operation: "purchase", extra: { plan } });
      setError(messageFromError(caught));
      throw caught;
    } finally { setPurchasing(false); }
  }, [annualPackage, configured, loadServerState, monthlyPackage, user?.id]);

  const restore = useCallback(async () => {
    if (!configured) throw new Error("Peefit Premium purchases are not configured for this build.");
    setPurchasing(true); setError(undefined);
    try {
      const info = await Purchases.restorePurchases();
      setCustomerInfo(info);
      await loadServerState();
      return Boolean(info.entitlements.active[PEEFIT_PREMIUM_ENTITLEMENT]);
    } catch (caught) {
      captureApiError(caught, { service: "PremiumProvider", operation: "restore" });
      setError(messageFromError(caught));
      throw caught;
    } finally { setPurchasing(false); }
  }, [configured, loadServerState]);

  const manage = useCallback(async () => {
    const url = customerInfo?.managementURL ?? (Platform.OS === "android" ? "https://play.google.com/store/account/subscriptions" : "https://apps.apple.com/account/subscriptions");
    if (!(await Linking.canOpenURL(url))) throw new Error("Subscription management is unavailable on this device.");
    await Linking.openURL(url);
  }, [customerInfo?.managementURL]);

  const entitlement = customerInfo?.entitlements.active[PEEFIT_PREMIUM_ENTITLEMENT];
  const isPremium = Boolean(entitlement?.isActive) || serverActive;
  const status: PremiumStatus = isPremium ? entitlement?.willRenew === false ? "cancelled" : "active" : serverStatus;
  const value = useMemo<PremiumContextValue>(() => ({ configured, loading, purchasing, isPremium, status, monthlyPackage, annualPackage, managementUrl: customerInfo?.managementURL ?? undefined, error, refresh, purchase, restore, manage }), [annualPackage, configured, customerInfo?.managementURL, error, isPremium, loading, manage, monthlyPackage, purchase, purchasing, refresh, restore, status]);
  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

export function usePremium() {
  const value = useContext(PremiumContext);
  if (!value) throw new Error("usePremium must be used inside PremiumProvider");
  return value;
}

function mapServerStatus(status: unknown, active: boolean): PremiumStatus {
  if (active) return status === "canceled" ? "cancelled" : status === "billing_issue" ? "billing_issue" : "active";
  if (status === "refunded" || status === "expired" || status === "billing_issue") return status;
  if (status === "canceled") return "cancelled";
  return "inactive";
}
function messageFromError(error: unknown) { return error instanceof Error && error.message ? error.message : "Peefit Premium could not connect to the store."; }
