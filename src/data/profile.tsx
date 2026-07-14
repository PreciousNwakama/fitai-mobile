import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useAuth } from "./auth";
import {
  createProfile,
  getActivityLabel,
  getGoalLabel,
  getProfile,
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

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const profileRef = useRef<UserProfile>(defaultProfile);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const refreshProfile = useCallback(async (options: RefreshProfileOptions = {}) => {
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

    try {
      const remoteProfile = await getProfile(user.id);
      setProfile(remoteProfile ?? createDraftProfile(user));
    } catch (remoteError) {
      setError(getErrorMessage(remoteError));
      setProfile((current) => (hasUsableProfile(current) ? current : createDraftProfile(user)));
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

        try {
          const nextProfile = profile.onboardingCompleted
            ? await updateProfile(user, input)
            : await createProfile(user, input);

          setProfile(nextProfile);
        } catch (remoteError) {
          setError(getErrorMessage(remoteError));
          throw remoteError;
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
  const fullName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined;

  return {
    email: user.email ?? undefined,
    fullName,
    onboardingCompleted: false,
    onboardingSkipped: false
  };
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
