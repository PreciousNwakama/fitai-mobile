import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "./auth";
import { loadRemoteProfile, upsertRemoteProfile } from "./profileRepository";

export type FitnessGoal = "Lose Fat" | "Build Muscle" | "Improve Endurance" | "Stay Healthy";
export type ActivityLevel = "Sedentary" | "Lightly Active" | "Active" | "Very Active";

export type UserProfile = {
  email?: string;
  fullName?: string;
  age?: number;
  gender?: string;
  heightCm?: number;
  weightKg?: number;
  goal?: FitnessGoal;
  activityLevel?: ActivityLevel;
  onboardingCompleted: boolean;
  onboardingSkipped: boolean;
};

export type OnboardingInput = {
  age?: number;
  gender?: string;
  heightCm?: number;
  weightKg?: number;
  goal?: FitnessGoal;
  activityLevel?: ActivityLevel;
};

type ProfileContextValue = {
  profile: UserProfile;
  loading: boolean;
  error?: string;
  saveOnboarding: (input: OnboardingInput) => void;
  skipOnboarding: () => void;
};

const defaultProfile: UserProfile = {
  onboardingCompleted: false,
  onboardingSkipped: false
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!user) {
        setProfile(defaultProfile);
        return;
      }

      setLoading(true);
      setError(undefined);

      try {
        const remoteProfile = await loadRemoteProfile(user.id);

        if (active && remoteProfile) {
          setProfile(remoteProfile);
        }
      } catch (remoteError) {
        if (active) {
          setError(getErrorMessage(remoteError));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [user]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      loading,
      error,
      saveOnboarding: (input) => {
        const nextProfile = {
          ...profile,
          ...input,
          onboardingCompleted: true,
          onboardingSkipped: false
        };

        setProfile(nextProfile);

        if (user) {
          void upsertRemoteProfile(user, input, {
            onboardingCompleted: true,
            onboardingSkipped: false
          }).catch((remoteError) => setError(getErrorMessage(remoteError)));
        }
      },
      skipOnboarding: () => {
        setProfile((current) => ({
          ...current,
          onboardingCompleted: false,
          onboardingSkipped: true
        }));

        if (user) {
          void upsertRemoteProfile(user, profile, {
            onboardingCompleted: false,
            onboardingSkipped: true
          }).catch((remoteError) => setError(getErrorMessage(remoteError)));
        }
      }
    }),
    [error, loading, profile, user]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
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

export const fitnessGoals: FitnessGoal[] = [
  "Lose Fat",
  "Build Muscle",
  "Improve Endurance",
  "Stay Healthy"
];

export const activityLevels: ActivityLevel[] = [
  "Sedentary",
  "Lightly Active",
  "Active",
  "Very Active"
];

export function getProfileCompletion(profile: UserProfile) {
  const fields = [
    profile.age,
    profile.gender,
    profile.heightCm,
    profile.weightKg,
    profile.goal,
    profile.activityLevel
  ];
  const completed = fields.filter(Boolean).length;

  return {
    completed,
    total: fields.length,
    percentage: Math.round((completed / fields.length) * 100)
  };
}
