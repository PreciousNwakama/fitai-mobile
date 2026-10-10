import type { NavigatorScreenParams } from "@react-navigation/native";
import type { SharedLocation } from "../services/LocationSharingService";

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
  Community: { postId?: string } | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  EditOnboarding: undefined;
  EditProfile: undefined;
  Pricing: undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  Verification: undefined;
  AIChat: undefined;
  BodyReport: undefined;
  BloodPressureCamera: undefined;
  Calendar: undefined;
  GymFinder: { location?: SharedLocation } | undefined;
  Progress: undefined;
  Community: { postId?: string } | undefined;
  CommunityChat: { channelId?: string } | undefined;
  Channels: undefined;
  ChannelDetail: { channelId?: string } | undefined;
  CreateChannel: undefined;
  ChannelComposer: { channelId?: string } | undefined;
  ChannelRequests: { channelId?: string } | undefined;
  ChannelOwnerDashboard: { channelId?: string } | undefined;
  DirectMessages: undefined;
  GroupInfo: {threadId:string};
  GroupMembers: {threadId:string};
  GroupQr: {threadId:string};
  GroupInviteContacts: {threadId:string};
  GroupInvitation: {token:string};
  GroupManagement: {threadId:string};
  GroupHistory: {threadId:string};
  ChatDetail: { threadId?: string; recipientName?: string; recipientUserId?: string; focusMessageId?: string; threadType?: "private" | "group" } | undefined;
  ProfileConnections: { initialTab?: "followers" | "following" | "subscribers" } | undefined;
  ProfileScanner: undefined;
  ProfileLink: { userId: string };
  UserProfile: { userId?: string } | undefined;
  CreatorProfile: { creatorId?: string } | undefined;
  LiveWorkout: { streamId?: string } | undefined;
  Referral: undefined;
  Settings: undefined;
  ManageInterests: undefined;
  FoodScanner: undefined;
  NutritionAnalysis: undefined;
  WorkoutDetail: { routineId: string };
  ActiveWorkout: { routineId: string };
  ExerciseDetail: { routineId?: string; exerciseId?: string; exerciseIndex?: number };
};
