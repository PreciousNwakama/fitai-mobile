import Constants from "expo-constants";

import type { Session, User } from "@supabase/supabase-js";

type PreviewExtra = {
  appEnv?: string;
  bypassAuth?: boolean | string;
  previewOnboarding?: boolean | string;
};

// Preview mode is opt-in. Backend integration and the normal auth/onboarding
// flow must be exercised by default; set EXPO_PUBLIC_BYPASS_AUTH=true only
// when an intentionally unauthenticated UI review build is needed.
const FORCE_UI_PREVIEW_AUTH_BYPASS = false;
const FORCE_SKIP_PREVIEW_ONBOARDING = false;
const isProductionBuild = process.env.EXPO_PUBLIC_APP_ENV === "production";

const legacyManifest = Constants.manifest as { extra?: PreviewExtra } | null;
const expoExtra = (Constants.expoConfig?.extra ?? legacyManifest?.extra ?? {}) as PreviewExtra;

function readBooleanFlag(value: unknown) {
  return value === true || value === "true" || value === "1";
}

function firstPresentFlag(...values: unknown[]) {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}

export const isAuthBypassEnabled = !isProductionBuild && (FORCE_UI_PREVIEW_AUTH_BYPASS || readBooleanFlag(
  firstPresentFlag(
    process.env.EXPO_PUBLIC_BYPASS_AUTH,
    expoExtra.bypassAuth
  )
));
export const isPreviewOnboardingEnabled = !isProductionBuild && !FORCE_SKIP_PREVIEW_ONBOARDING && readBooleanFlag(
  firstPresentFlag(process.env.EXPO_PUBLIC_PREVIEW_ONBOARDING, expoExtra.previewOnboarding)
);

export const previewUser = {
  id: "fitai-ui-preview-user",
  aud: "authenticated",
  role: "authenticated",
  email: "preview@peefit.local",
  phone: "",
  app_metadata: {
    provider: "preview",
    providers: ["preview"]
  },
  user_metadata: {
    full_name: "Obinna Obi",
    name: "Obinna Obi"
  },
  identities: [],
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  is_anonymous: false
} as User;

export const previewSession = {
  access_token: "fitai-ui-preview-access-token",
  refresh_token: "fitai-ui-preview-refresh-token",
  expires_in: 60 * 60 * 24 * 365,
  expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
  token_type: "bearer",
  user: previewUser
} as Session;
