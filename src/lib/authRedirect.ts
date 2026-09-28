import * as Linking from "expo-linking";
import Constants from "expo-constants";
import { Platform } from "react-native";

type PeefitExpoExtra = { supabaseUrl?: string };

export function getAuthRedirectUrl(path: string) {
  const normalizedPath = path.replace(/^\/+/, "");

  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/${normalizedPath}`;
  }

  return Linking.createURL(normalizedPath);
}

export function getEmailAuthRedirectUrl(path: string) {
  const normalizedPath = path.replace(/^\/?auth\//, "").replace(/^\/+/, "");
  const legacyManifest = Constants.manifest as { extra?: PeefitExpoExtra } | null;
  const extra = (Constants.expoConfig?.extra ?? legacyManifest?.extra ?? {}) as PeefitExpoExtra;
  const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || extra.supabaseUrl;

  if (!configuredUrl || Platform.OS === "web") {
    return getAuthRedirectUrl(`auth/${normalizedPath}`);
  }

  return `${configuredUrl.replace(/\/$/, "")}/functions/v1/auth-redirect?screen=${encodeURIComponent(normalizedPath)}`;
}
