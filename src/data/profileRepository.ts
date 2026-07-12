import type { User } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";
import type { OnboardingInput, UserProfile } from "./profile";

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  age: number | null;
  gender: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  goal: UserProfile["goal"] | null;
  activity_level: UserProfile["activityLevel"] | null;
  onboarding_completed: boolean;
  onboarding_skipped: boolean;
};

export async function loadRemoteProfile(userId: string) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();

  if (error) {
    throw error;
  }

  return data ? mapRowToProfile(data) : null;
}

export async function upsertRemoteProfile(user: User, input: OnboardingInput, flags: Pick<UserProfile, "onboardingCompleted" | "onboardingSkipped">) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email ?? null,
    full_name: user.user_metadata?.full_name ?? null,
    age: input.age ?? null,
    gender: input.gender ?? null,
    height_cm: input.heightCm ?? null,
    weight_kg: input.weightKg ?? null,
    goal: input.goal ?? null,
    activity_level: input.activityLevel ?? null,
    onboarding_completed: flags.onboardingCompleted,
    onboarding_skipped: flags.onboardingSkipped,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw error;
  }
}

function mapRowToProfile(row: ProfileRow): UserProfile {
  return {
    email: row.email ?? undefined,
    fullName: row.full_name ?? undefined,
    age: row.age ?? undefined,
    gender: row.gender ?? undefined,
    heightCm: row.height_cm ?? undefined,
    weightKg: row.weight_kg ?? undefined,
    goal: row.goal ?? undefined,
    activityLevel: row.activity_level ?? undefined,
    onboardingCompleted: row.onboarding_completed,
    onboardingSkipped: row.onboarding_skipped
  };
}
