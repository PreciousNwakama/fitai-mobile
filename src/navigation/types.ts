import type { NavigatorScreenParams } from "@react-navigation/native";

export type AuthStackParamList = {
  Welcome: undefined;
  Onboarding: undefined;
};

export type MainTabParamList = {
  Today: undefined;
  Fuel: undefined;
  Move: undefined;
  Progress: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: undefined;
  ProfileMore: undefined;
  AICoachChat: undefined;
  BodyReport: undefined;
  ActivityCalendar: undefined;
  GymFinder: undefined;
  CommunityFeed: undefined;
  SettingsLanguage: undefined;
  FoodScanner: undefined;
  NutritionAnalysis: undefined;
};
