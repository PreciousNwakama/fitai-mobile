import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, BookOpen, CalendarDays, Check, ExternalLink, Radio, RotateCcw, ShieldCheck, Sparkles, X, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { usePremium } from "../data/premium";

type PlanId = "monthly" | "annual";

type Plan = {
  id: PlanId;
  name: string;
  price: string;
  period: string;
  saving?: string;
  icon: LucideIcon;
  featured?: boolean;
};

type PremiumFeature = {
  key: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

const heroImage = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85";

const premiumFeatures: PremiumFeature[] = [
  {
    key: "creatorPosts",
    title: "Premium Creator Posts",
    description: "Open premium programs and posts from every Peefit creator",
    icon: BookOpen
  },
  {
    key: "liveSessions",
    title: "Premium Live Sessions",
    description: "Join members-only live workouts and creator sessions",
    icon: Radio
  },
  {
    key: "allCreators",
    title: "One Peefit Membership",
    description: "Use one entitlement across premium creator content",
    icon: ShieldCheck
  },
  {
    key: "restore",
    title: "Cross-device Restore",
    description: "Restore access with the same Peefit and store accounts",
    icon: RotateCcw
  }
];

export function PricingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const premium = usePremium();
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("annual");

  const plans: Plan[] = [
    { id: "monthly", name: "Monthly", price: premium.monthlyPackage?.product.priceString ?? "Store price", period: "/month", icon: CalendarDays },
    { id: "annual", name: "Annual", price: premium.annualPackage?.product.priceString ?? "Store price", period: "/year", saving: "Best value", icon: Sparkles, featured: true }
  ];

  const selectedPlanDetails = plans.find((plan) => plan.id === selectedPlan) ?? plans[1];

  function selectPlan(planId: PlanId) {
    HapticService.selection();
    setSelectedPlan(planId);
  }

  async function handleSubscribe() {
    try {
      const result = await premium.purchase(selectedPlan);
      if (result === "purchased") {
        HapticService.success();
        Alert.alert("Peefit Premium activated", "Your premium creator posts and live sessions are now unlocked.");
      } else if (result === "pending") {
        Alert.alert("Purchase pending", "Your app store is still processing this purchase. Peefit will unlock Premium automatically after approval.");
      }
    } catch (error) {
      Alert.alert("Purchase could not be completed", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function restorePurchases() {
    try {
      const restored = await premium.restore();
      HapticService.success();
      Alert.alert(restored ? "Premium restored" : "No active purchase found", restored ? "Your Peefit Premium access is active again." : "No active Peefit Premium purchase was found for this store account.");
    } catch (error) {
      Alert.alert("Restore failed", error instanceof Error ? error.message : "Please try again.");
    }
  }

  const openLegal = (url: string) => void Linking.openURL(url);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <X color="#64748B" size={22} strokeWidth={2.6} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("pricing.title", { defaultValue: "Upgrade to Premium" })}</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Image source={{ uri: heroImage }} style={styles.heroImage} />
          <LinearGradient colors={["rgba(10,30,61,0.72)", "rgba(59,130,246,0.5)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroOverlay} />
          <View style={styles.heroContent}>
            <Text style={styles.heroBadge}>{t("pricing.premiumBadge", { defaultValue: "Premium" })}</Text>
            <Text style={styles.heroTitle}>{t("pricing.heroTitle", { defaultValue: "Unlock Your Full Potential" })}</Text>
            <Text style={styles.heroSubtitle}>{t("pricing.heroSubtitle", { defaultValue: "Experience the ultimate personalized fitness journey" })}</Text>
          </View>
        </View>

        <View style={styles.plans}>
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              selected={selectedPlan === plan.id}
              onPress={() => selectPlan(plan.id)}
            />
          ))}
        </View>

        <View style={styles.subscriptionStatus}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subscriptionStatusTitle}>{premium.isPremium ? "Peefit Premium is active" : "Subscription status"}</Text>
            <Text style={styles.subscriptionStatusText}>{statusCopy(premium.status, premium.configured, premium.error)}</Text>
          </View>
          {premium.isPremium ? <Check color="#10B981" size={24} strokeWidth={3} /> : null}
        </View>

        <View style={styles.featuresCard}>
          <Text style={styles.featuresTitle}>{t("pricing.whatsIncluded", { defaultValue: "What's Included" })}</Text>
          {premiumFeatures.map((feature, index) => (
            <FeatureRow key={feature.key} feature={feature} last={index === premiumFeatures.length - 1} />
          ))}
        </View>

        <Pressable accessibilityRole="button" disabled={premium.purchasing || premium.isPremium || !premium.configured} onPress={() => void handleSubscribe()} style={({ pressed }) => [styles.subscribeButton, (premium.purchasing || premium.isPremium || !premium.configured) && styles.subscribeButtonDisabled, pressed && styles.subscribeButtonPressed]}>
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.subscribeGradient}>
            {premium.purchasing ? <ActivityIndicator color="#FFFFFF" /> : <><Text style={styles.subscribeText}>{premium.isPremium ? "Premium active" : `Choose ${selectedPlanDetails.name}`}</Text><ArrowRight color="#ffffff" size={19} strokeWidth={2.6} /></>}
          </LinearGradient>
        </Pressable>
        <Text style={styles.disclaimer}>
          {t("pricing.disclaimer", { defaultValue: "By subscribing, you agree to our terms and will be charged automatically. Cancel anytime." })}
        </Text>

        <View style={styles.footer}>
          <View style={styles.footerLinks}>
            <Pressable accessibilityRole="link" onPress={() => openLegal("https://peefit.com/terms")} style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.footerLink}>{t("legal.termsTitle", { defaultValue: "Terms of Service" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => openLegal("https://peefit.com/privacy-policy")} style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.footerLink}>{t("legal.privacyTitle", { defaultValue: "Privacy Policy" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={premium.purchasing || !premium.configured} onPress={() => void restorePurchases()} style={({ pressed }) => [styles.footerAction, pressed && styles.pressed]}>
              <RotateCcw color="#64748B" size={14} /><Text style={styles.footerLink}>{t("pricing.restorePurchase", { defaultValue: "Restore Purchase" })}</Text>
            </Pressable>
            {premium.isPremium ? <Pressable accessibilityRole="button" onPress={() => void premium.manage().catch((error) => Alert.alert("Subscriptions", error instanceof Error ? error.message : "Subscription management is unavailable."))} style={({ pressed }) => [styles.footerAction, pressed && styles.pressed]}><ExternalLink color="#64748B" size={14} /><Text style={styles.footerLink}>Manage subscription</Text></Pressable> : null}
          </View>
          <View style={styles.footerDivider} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanCard({ plan, selected, onPress }: { plan: Plan; selected: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const Icon = plan.icon;

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.planCard, plan.featured && styles.planCardFeatured, selected && styles.planCardSelected, pressed && styles.pressed]}>
      {plan.featured ? (
        <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bestBadge}>
          <Text style={styles.bestBadgeText}>{t("pricing.bestValue", { defaultValue: "Best Value" })}</Text>
        </LinearGradient>
      ) : null}
      <View style={styles.planTop}>
        <View style={styles.planLeft}>
          <Text style={styles.planName}>{t(`pricing.plans.${plan.id}.name`, { defaultValue: plan.name })}</Text>
          <Text style={styles.planPrice}>
            {plan.price} <Text style={styles.planPeriod}>{t(`pricing.plans.${plan.id}.period`, { defaultValue: plan.period })}</Text>
          </Text>
          {plan.saving ? <Text style={styles.planSaving}>{t(`pricing.plans.${plan.id}.saving`, { defaultValue: plan.saving })}</Text> : null}
        </View>
        <View style={styles.planIcon}>
          <Icon color={plan.featured ? "#8B5CF6" : "#3B82F6"} size={28} strokeWidth={2.4} />
        </View>
      </View>
      {selected ? (
        <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={styles.checkmark}>
          <Check color="#ffffff" size={15} strokeWidth={3} />
        </LinearGradient>
      ) : null}
    </Pressable>
  );
}

function FeatureRow({ feature, last }: { feature: PremiumFeature; last: boolean }) {
  const { t } = useTranslation();
  const Icon = feature.icon;

  return (
    <View style={[styles.featureRow, last && styles.featureRowLast]}>
      <View style={styles.featureIconWrap}>
        <Icon color="#3B82F6" size={22} strokeWidth={2.35} />
      </View>
      <View style={styles.featureCopy}>
        <Text style={styles.featureTitle}>{t(`pricing.features.${feature.key}.title`, { defaultValue: feature.title })}</Text>
        <Text style={styles.featureDescription}>{t(`pricing.features.${feature.key}.description`, { defaultValue: feature.description })}</Text>
      </View>
    </View>
  );
}

function statusCopy(status: ReturnType<typeof usePremium>["status"], configured: boolean, error?: string) {
  if (!configured) return "Store products will appear after the RevenueCat key is added to this build.";
  if (error) return `Using the last known access state. ${error}`;
  if (status === "active") return "Renews automatically unless cancelled in your store account.";
  if (status === "cancelled") return "Cancellation is scheduled. Access continues until the current period ends.";
  if (status === "billing_issue") return "The store reported a billing issue. Update your payment method to keep access.";
  if (status === "refunded") return "This purchase was refunded and premium access has ended.";
  if (status === "expired") return "Your previous subscription has expired. Choose a plan to return to Premium.";
  if (status === "pending") return "The store is still processing this purchase.";
  return "Choose monthly or annual access. Prices come directly from your device's app store.";
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerTitle: {
    flex: 1,
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  headerSpacer: {
    width: 40
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32
  },
  hero: {
    position: "relative",
    height: 220,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 20,
    borderRadius: 20,
    backgroundColor: "#0A1E3D"
  },
  heroImage: {
    position: "absolute",
    width: "100%",
    height: "100%"
  },
  heroOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  heroContent: {
    alignItems: "center",
    padding: 24
  },
  heroBadge: {
    overflow: "hidden",
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: 999,
    color: "#FFFFFF",
    backgroundColor: "rgba(255,255,255,0.15)",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 15,
    textTransform: "uppercase"
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
    textAlign: "center"
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.86)",
    marginTop: 7,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
  },
  plans: {
    gap: 12,
    marginBottom: 20
  },
  planCard: {
    position: "relative",
    minHeight: 102,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  planCardFeatured: {
    paddingTop: 24
  },
  planCardSelected: {
    borderColor: "#3B82F6",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.18,
    shadowRadius: 30
  },
  bestBadge: {
    position: "absolute",
    top: -10,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderRadius: 999
  },
  bestBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  planTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  planLeft: {
    flex: 1,
    minWidth: 0
  },
  planName: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  planPrice: {
    color: "#0A1E3D",
    marginTop: 2,
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 38
  },
  planPeriod: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600"
  },
  planSaving: {
    color: "#10B981",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  planIcon: {
    paddingTop: 4,
    paddingRight: 20
  },
  checkmark: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12
  },
  featuresCard: {
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  subscriptionStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    marginBottom: 20,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.14)"
  },
  subscriptionStatusTitle: { color: "#0A1E3D", fontSize: 14, fontWeight: "900" },
  subscriptionStatusText: { color: "#64748B", marginTop: 4, fontSize: 12, fontWeight: "600", lineHeight: 18 },
  featuresTitle: {
    color: "#0A1E3D",
    marginBottom: 14,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  featureRow: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  featureRowLast: {
    borderBottomWidth: 0
  },
  featureIconWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "rgba(59,130,246,0.06)"
  },
  featureCopy: {
    flex: 1,
    minWidth: 0
  },
  featureTitle: {
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 19
  },
  featureDescription: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19
  },
  subscribeButton: {
    height: 56,
    overflow: "hidden",
    borderRadius: 14,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8
  },
  subscribeButtonPressed: {
    transform: [{ scale: 0.965 }]
  },
  subscribeButtonDisabled: { opacity: 0.58 },
  subscribeGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  subscribeText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  disclaimer: {
    color: "rgba(100,116,139,0.78)",
    marginTop: 11,
    paddingHorizontal: 12,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 17,
    textAlign: "center"
  },
  footer: {
    alignItems: "center",
    gap: 14,
    paddingTop: 20,
    paddingBottom: 8
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 16
  },
  footerAction: { flexDirection: "row", alignItems: "center", gap: 5 },
  footerLink: {
    color: "#3B82F6",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  footerDivider: {
    width: 60,
    height: 3,
    borderRadius: 999,
    backgroundColor: "rgba(10,30,61,0.06)"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
