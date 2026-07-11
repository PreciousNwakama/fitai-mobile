import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type FitnessGoal = "Lose Fat" | "Build Muscle" | "Improve Endurance" | "Stay Healthy";
export type ActivityLevel = "Sedentary" | "Lightly Active" | "Active" | "Very Active";

export type UserProfile = {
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
  saveOnboarding: (input: OnboardingInput) => void;
  skipOnboarding: () => void;
};

const defaultProfile: UserProfile = {
  onboardingCompleted: false,
  onboardingSkipped: false
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      saveOnboarding: (input) => {
        setProfile({
          ...input,
          onboardingCompleted: true,
          onboardingSkipped: false
        });
      },
      skipOnboarding: () => {
        setProfile((current) => ({
          ...current,
          onboardingCompleted: false,
          onboardingSkipped: true
        }));
      }
    }),
    [profile]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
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
