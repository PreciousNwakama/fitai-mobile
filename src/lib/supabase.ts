import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { AppState, Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";
import { networkFetch } from "../utils/networkFetch";

type PeefitExpoExtra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabasePublishableKey?: string;
};

const legacyManifest = Constants.manifest as { extra?: PeefitExpoExtra } | null;
const expoExtra = (Constants.expoConfig?.extra ?? legacyManifest?.extra ?? {}) as PeefitExpoExtra;

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  expoExtra.supabaseUrl;
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  expoExtra.supabaseAnonKey ||
  expoExtra.supabasePublishableKey;

const secureStorage = {
  getItem: async (key: string) => {
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(key);
    }

    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }

    await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(key);
      return;
    }

    await SecureStore.deleteItemAsync(key);
  }
};

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseAnonKey as string, {
      global: { fetch: networkFetch },
      auth: {
        storage: secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === "web"
      }
    })
  : null;

// Native apps must restart token refresh when they return from the background.
if (supabase && Platform.OS !== "web") {
  if (AppState.currentState === "active") supabase.auth.startAutoRefresh();
  AppState.addEventListener("change", state => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function getSupabaseConfigMessage() {
  if (isSupabaseConfigured) {
    return "";
  }

  return "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env to enable real authentication.";
}

export async function getEnabledSocialAuthProviders() {
  if (!supabaseUrl || !supabaseAnonKey) return { google: false, apple: false };

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey }
    });
    if (!response.ok) return { google: false, apple: false };
    const settings = await response.json() as { external?: { google?: boolean; apple?: boolean } };
    return {
      google: settings.external?.google === true,
      apple: settings.external?.apple === true
    };
  } catch {
    return { google: false, apple: false };
  }
}
