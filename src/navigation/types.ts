import type { NavigatorScreenParams } from "@react-navigation/native";

export type AuthStackParamList = {
  Welcome: undefined;
  Onboarding: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
  AuthCallback: undefined;
  EmailVerification: { email?: string } | undefined;
};

export type MainTabParamList = {
  Today: undefined;
  Fuel: undefined;
  Move: undefined;
  Progress: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  EditOnboarding: undefined;
  EditProfile: undefined;
  ProfileMore: undefined;
  Pricing: undefined;
  Notifications: undefined;
  AICoachChat: undefined;
  AIChat: undefined;
  BodyReport: undefined;
  ActivityCalendar: undefined;
  Calendar: undefined;
  GymFinder: undefined;
  CommunityFeed: undefined;
  Community: undefined;
  SettingsLanguage: undefined;
  Settings: undefined;
  FoodScanner: undefined;
  NutritionAnalysis: undefined;
  WorkoutDetail: { routineId: string };
  ActiveWorkout: { routineId: string };
  ExerciseLibrary: undefined;
  ExerciseDetail: { routineId?: string; exerciseId?: string; exerciseIndex?: number };
};
