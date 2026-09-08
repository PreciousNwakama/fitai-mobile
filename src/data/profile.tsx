import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useAuth } from "./auth";
import { isAuthBypassEnabled, isPreviewOnboardingEnabled, previewUser } from "../config/preview";
import {
  createProfile,
  ensureProfile,
  getActivityLabel,
  getGoalLabel,
  mapInputToProfile,
  updateProfile,
  type ActivityLevelId,
  type ActivityLevelLabel,
  type FitnessGoalId,
  type FitnessGoalLabel,
  type Gender,
  type OnboardingProfileInput,
  type ProfileRecord
} from "../services/ProfileService";

export type FitnessGoal = FitnessGoalLabel;
export type ActivityLevel = ActivityLevelLabel;
export type { ActivityLevelId, FitnessGoalId, Gender, OnboardingProfileInput };

export type UserProfile = Partial<ProfileRecord> & {
  onboardingCompleted: boolean;
  onboardingSkipped: boolean;
};

type ProfileContextValue = {
  profile: UserProfile;
  loading: boolean;
  saving: boolean;
  error?: string;
  refreshProfile: (options?: RefreshProfileOptions) => Promise<void>;
  updateCachedProfile: (patch: Partial<UserProfile>) => void;
  saveOnboarding: (input: OnboardingProfileInput) => Promise<void>;
};

type RefreshProfileOptions = {
  silent?: boolean;
};

const defaultProfile: UserProfile = {
  onboardingCompleted: false,
  onboardingSkipped: false
};
const previewProfile: UserProfile = {
  id: previewUser.id,
  email: previewUser.email,
  fullName: "Obinna Obi",
  handle: "@obinna_obi",
  bio: "Building healthier habits one small choice at a time.",
  age: 32,
  gender: "male",
  heightCm: 174,
  weightKg: 115,
  fitnessGoal: "lose_fat",
  activityLevel: "moderately_active",
  goal: "Lose Fat",
  activityLabel: "Moderately Active",
  units: "metric",
  bmr: 2077,
  tdee: 3219,
  dailyCalorieGoal: 2200,
  dailyProteinGoal: 164,
  dailyCarbsGoal: 247,
  dailyFatGoal: 61,
  dailyStepGoal: 10000,
  dailyWaterGoal: 3,
  onboardingCompleted: true,
  onboardingSkipped: false,
  personalization: {
    primaryGoal: "lose_fat",
    experienceLevel: "beginner",
    motivationStyle: "gentle",
    biggestBarrier: "consistency",
    preferredWorkoutType: "mixed",
    nutritionStyle: "balanced",
    reminderPreference: "gentle",
    coachTone: "encouraging",
    dashboardFocus: "fat_loss",
    targetWeightKg: 111
  }
};
const profileCachePrefix = "fitai.profile";

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const initialProfile = isAuthBypassEnabled && !isPreviewOnboardingEnabled ? previewProfile : defaultProfile;
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const profileRef = useRef<UserProfile>(initialProfile);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const refreshProfile = useCallback(async (options: RefreshProfileOptions = {}) => {
    if (isAuthBypassEnabled && !isPreviewOnboardingEnabled) {
      setProfile(previewProfile);
      setLoading(false);
      setError(undefined);
      return;
    }

    if (!user) {
      setProfile(defaultProfile);
      setLoading(false);
      return;
    }

    const shouldShowLoading = !options.silent && !hasUsableProfile(profileRef.current);
    if (shouldShowLoading) {
      setLoading(true);
    }
    setError(undefined);

    const cachedProfile = await readCachedProfile(user.id);
    if (cachedProfile && hasUsableProfile(cachedProfile)) {
      setProfile(cachedProfile);
    }

    try {
      const remoteProfile = await ensureProfile(user);
      const nextProfile = mergeProfiles(remoteProfile, cachedProfile, createDraftProfile(user));
      setProfile(nextProfile);
      if (remoteProfile || cachedProfile) {
        await writeCachedProfile(user.id, nextProfile);
      }
    } catch (remoteError) {
      const fallbackProfile = cachedProfile ?? (hasUsableProfile(profileRef.current) ? profileRef.current : createDraftProfile(user));
      setError(getErrorMessage(remoteError));
      setProfile(fallbackProfile);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshProfile();
  }, [user]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      loading,
      saving,
      error,
      refreshProfile,
      updateCachedProfile: (patch) => {
        setProfile((current) => ({ ...current, ...patch }));
      },
      saveOnboarding: async (input) => {
        if (!user) {
          throw new Error("Please sign in before completing onboarding.");
        }

        setSaving(true);
        setError(undefined);

        const localCompletedProfile: UserProfile = {
          ...profile,
          ...mapInputToProfile(input, user.email ?? undefined, true),
          id: user.id,
          email: user.email ?? profile.email,
          onboardingCompleted: true,
          onboardingSkipped: false
        };

        setProfile(localCompletedProfile);
        await writeCachedProfile(user.id, localCompletedProfile);

        if (isAuthBypassEnabled) {
          setSaving(false);
          return;
        }

        try {
          const nextProfile = profile.onboardingCompleted
            ? await updateProfile(user, input)
            : await createProfile(user, input);

          const completedProfile = mergeProfiles(nextProfile, localCompletedProfile, localCompletedProfile);
          setProfile(completedProfile);
          await writeCachedProfile(user.id, completedProfile);
        } catch (remoteError) {
          const message = getErrorMessage(remoteError);
          setError(message);
          throw remoteError instanceof Error ? remoteError : new Error(message);
        } finally {
          setSaving(false);
        }
      }
    }),
    [error, loading, profile, saving, user]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

function createDraftProfile(user: NonNullable<ReturnType<typeof useAuth>["user"]>): UserProfile {
  const fullName = getUserMetadataName(user) ?? humanizeEmailName(user.email);

  return {
    email: user.email ?? undefined,
    fullName,
    onboardingCompleted: false,
    onboardingSkipped: false
  };
}

function getUserMetadataName(user: NonNullable<ReturnType<typeof useAuth>["user"]>) {
  const metadataName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name
        : undefined;

  const trimmedName = metadataName?.trim();
  return trimmedName || undefined;
}

function humanizeEmailName(email?: string | null) {
  const localPart = email?.split("@")[0]?.trim();
  if (!localPart) {
    return undefined;
  }

  const words = localPart
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .split(" ")
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length === 0) {
    return undefined;
  }

  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function getProfileCacheKey(userId: string) {
  return `${profileCachePrefix}.${userId}`;
}

async function readCachedProfile(userId: string): Promise<UserProfile | undefined> {
  try {
    const rawProfile = await AsyncStorage.getItem(getProfileCacheKey(userId));
    if (!rawProfile) {
      return undefined;
    }

    const parsedProfile = JSON.parse(rawProfile) as UserProfile;
    return parsedProfile && typeof parsedProfile === "object" ? parsedProfile : undefined;
  } catch {
    return undefined;
  }
}

async function writeCachedProfile(userId: string, nextProfile: UserProfile) {
  try {
    await AsyncStorage.setItem(getProfileCacheKey(userId), JSON.stringify(nextProfile));
  } catch {
    // Local cache is a convenience fallback. The in-memory profile still keeps the app moving.
  }
}

function mergeProfiles(remoteProfile: UserProfile | null | undefined, cachedProfile: UserProfile | null | undefined, fallbackProfile: UserProfile): UserProfile {
  if (cachedProfile?.onboardingCompleted && remoteProfile && !remoteProfile.onboardingCompleted) {
    return {
      ...remoteProfile,
      ...cachedProfile,
      onboardingCompleted: true,
      onboardingSkipped: cachedProfile.onboardingSkipped || remoteProfile.onboardingSkipped
    };
  }

  if (remoteProfile) {
    return remoteProfile;
  }

  return cachedProfile ?? fallbackProfile;
}

function hasUsableProfile(profile: UserProfile) {
  return Boolean(profile.id || profile.email || profile.fullName || profile.onboardingCompleted || profile.onboardingSkipped || profile.avatarUrl);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Profile sync failed.";
}

export function useProfile() {
  const value = useContext(ProfileContext);

  if (!value) {
    throw new Error("useProfile must be used inside ProfileProvider");
  }

  return value;
}

export const fitnessGoals: Array<{
  id: FitnessGoalId;
  label: FitnessGoalLabel;
  description: string;
}> = [
  {
    id: "lose_fat",
    label: getGoalLabel("lose_fat"),
    description: "A focused calorie deficit with high-protein targets."
  },
  {
    id: "build_muscle",
    label: getGoalLabel("build_muscle"),
    description: "A controlled surplus for strength and lean mass."
  },
  {
    id: "maintain",
    label: getGoalLabel("maintain"),
    description: "Steady nutrition targets to protect your routine."
  },
  {
    id: "improve_endurance",
    label: getGoalLabel("improve_endurance"),
    description: "Balanced fueling for stamina and recovery."
  }
];

export const activityLevels: Array<{
  id: ActivityLevelId;
  label: ActivityLevelLabel;
  description: string;
}> = [
  {
    id: "sedentary",
    label: getActivityLabel("sedentary"),
    description: "Mostly seated with light daily movement."
  },
  {
    id: "lightly_active",
    label: getActivityLabel("lightly_active"),
    description: "Light exercise or walks a few days weekly."
  },
  {
    id: "moderately_active",
    label: getActivityLabel("moderately_active"),
    description: "Regular workouts three to five days weekly."
  },
  {
    id: "very_active",
    label: getActivityLabel("very_active"),
    description: "Hard training most days or active work."
  },
  {
    id: "extra_active",
    label: getActivityLabel("extra_active"),
    description: "Athlete-level training or very demanding work."
  }
];

export const genderOptions: Array<{ id: Gender; label: string }> = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "other", label: "Other" }
];

export function getProfileCompletion(profile: UserProfile) {
  const fields = [
    profile.fullName,
    profile.age,
    profile.gender,
    profile.heightCm,
    profile.weightKg,
    profile.fitnessGoal,
    profile.activityLevel
  ];
  const completed = fields.filter(Boolean).length;

  return {
    completed,
    total: fields.length,
    percentage: Math.round((completed / fields.length) * 100)
  };
}
