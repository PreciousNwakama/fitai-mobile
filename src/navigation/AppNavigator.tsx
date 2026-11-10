import {PeopleSearchScreen} from "../screens/PeopleSearchScreen";
import {MyProfileQrScreen} from "../screens/MyProfileQrScreen";
import {usePublicationLifecycle} from "../data/usePublicationLifecycle";
import {useChatQueueLifecycle} from "../data/useChatQueueLifecycle";
import { ChannelMembersScreen, ChannelEditScreen } from "../screens/ChannelManagementScreens";
import { ChannelLinkScreen } from "../screens/ChannelLinkScreen";
import { readPendingChannelLink, parseChannelLink } from "../services/ChannelLinkService";
import { ChannelPostDetailScreen } from "../screens/ChannelPostDetailScreen";
import { SavedPostsScreen } from "../screens/SavedPostsScreen";
import { DeferredHubFeatureScreen } from "../screens/DeferredHubFeatureScreen";
import { hubRelease, deferredHubLink } from "../config/hubRelease";
import { deferredMeLink, meFeatureVisible } from "../config/meRelease";
import { DeferredReleaseFeatureScreen } from "../screens/DeferredReleaseFeatureScreen";
import {resolveChatNotification} from '../services/ChatNotificationService';
import {GroupQrScreen,GroupInvitationScreen,GroupInviteContactsScreen} from "../screens/GroupInvitationScreens";
import {readPendingGroupInvitation,clearPendingGroupInvitation} from "../services/GroupInvitationService";
import {useGroupRevocations} from "../data/useGroupRevocations";
import {GroupManagementScreen} from "../screens/GroupManagementScreen";
import { ManageInterestsScreen } from "../screens/ManageInterestsScreen";
import { DarkTheme, DefaultTheme, NavigationContainer, getStateFromPath, useNavigationContainerRef, type InitialState, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator, type NativeStackNavigationOptions } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { reminderTarget } from "../data/messageReminders";
import { CalendarDays, CircleUserRound, Dumbbell, UsersRound, Utensils } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { OnboardingShellScreen } from "../screens/OnboardingShellScreen";
import { ProfileMoreShellScreen as ProfileTabScreen } from "../screens/ProfileMoreShellScreen";
import { PricingScreen } from "../screens/PricingScreen";
import { FuelScreen } from "../screens/FuelScreen/index";
import { MoveScreen } from "../screens/MoveScreen/index";
import { ProgressScreen } from "../screens/ProgressScreen";
import {
  AICoachChatScreen as AIChatScreen,
  FoodScannerScreen,
  NutritionAnalysisScreen,
  SettingsScreen
} from "../screens/SecondaryFeatureScreens";
import { HubScreen } from "../screens/HubScreen/index";
import { CommunityChatScreen } from "../screens/CommunityChatScreen";
import {
  ChannelComposerScreen,
  ChannelDetailScreen,
  ChannelOwnerDashboardScreen,
  ChannelRequestsScreen,
  ChannelsScreen,
  CreateChannelScreen
} from "../screens/ChannelScreens";
import { DirectMessagesScreen } from "../screens/DirectMessagesScreen";
import { ChatDetailScreen } from "../screens/ChatDetailScreen";
import { GroupInfoScreen, GroupMembersScreen } from "../screens/GroupInfoScreen";
import { GroupHistoryScreen } from "../screens/GroupHistoryScreen";
import { ProfileConnectionsScreen } from "../screens/ProfileConnectionsScreen";
import { CommunityProfileScreen } from "../screens/CommunityProfileScreen";
import { ProfileLinkScreen } from "../screens/ProfileLinkScreen";
import { ProfileScannerScreen } from "../screens/ProfileScannerScreen";
import { LiveWorkoutScreen } from "../screens/LiveWorkoutScreen";
import { ReferralScreen } from "../screens/ReferralScreen";
import { CalendarScreen } from "../screens/CalendarScreen";
import { GymFinderScreen } from "../screens/GymFinderScreen";
import { BodyReportScreen } from "../screens/BodyReportScreen";
import { BloodPressureCameraScreen } from "../screens/BloodPressureCameraScreen";
import { EditProfileScreen } from "../screens/EditProfileScreen";
import { EmailVerificationScreen, ForgotPasswordScreen, ResetPasswordScreen, SignInScreen, SignUpScreen } from "../screens/AuthScreens";
import { TodayScreen } from "../screens/TodayScreen/index";
import { WelcomeShellScreen } from "../screens/WelcomeShellScreen";
import { ActiveWorkoutScreen, WorkoutDetailScreen } from "../screens/WorkoutScreens";
import { ExerciseDetailScreen } from "../screens/ExerciseDetailScreen";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { NotificationSettingsScreen } from "../screens/NotificationSettingsScreen";
import { VerificationScreen } from "../screens/VerificationScreen";
import { useFitAITheme } from "../theme/ThemeProvider";
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from "./types";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { isAuthBypassEnabled } from "../config/preview";
import { AICoachAssistant } from "../components/AICoachAssistant";
import { addNavigationBreadcrumb, registerNavigationContainer } from "../services/CrashReportingService";
import { exerciseService } from "../services/ExerciseService";
import { consumePendingProfileId } from "../services/ProfileLinkService";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();
const navigationStateKey = "fitai:navigation:state:v2";

const modalOptions: NativeStackNavigationOptions = {
  presentation: "modal",
  gestureEnabled: true
};

const transparentModalOptions: NativeStackNavigationOptions = {
  presentation: "transparentModal",
  animation: "slide_from_bottom",
  gestureEnabled: true
};

function AuthCallbackScreen() {
  return null;
}

function AuthNavigator() {
  const { recoveringPassword, session } = useAuth();

  if (recoveringPassword) {
    return (
      <AuthStack.Navigator initialRouteName="ResetPassword" screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        <AuthStack.Screen name="SignIn" component={SignInScreen} />
      </AuthStack.Navigator>
    );
  }

  if (session) {
    return (
      <AuthStack.Navigator initialRouteName="Onboarding" screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="Onboarding" component={OnboardingShellScreen} />
      </AuthStack.Navigator>
    );
  }

  return (
    <AuthStack.Navigator initialRouteName="Welcome" screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeShellScreen} />
      <AuthStack.Screen name="SignIn" component={SignInScreen} />
      <AuthStack.Screen name="SignUp" component={SignUpScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <AuthStack.Screen name="AuthCallback" component={AuthCallbackScreen} />
      <AuthStack.Screen name="EmailVerification" component={EmailVerificationScreen} />
    </AuthStack.Navigator>
  );
}

function MainTabNavigator() {
  const { t } = useTranslation();
  const { theme, isDark } = useFitAITheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Platform.OS === "ios" ? Math.max(insets.bottom, 10) : Math.max(insets.bottom, 104);
  const tabContentHeight = 68;

  return (
    <MainTabs.Navigator
      initialRouteName="Today"
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: theme.colors.background
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: {
          height: tabContentHeight + bottomInset,
          paddingTop: 8,
          paddingBottom: bottomInset + 4,
          borderTopWidth: 0,
          borderTopColor: "transparent",
          backgroundColor: "transparent",
          shadowColor: isDark ? "#000" : theme.colors.inverseSurface,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0,
          shadowRadius: 14,
          elevation: 0
        },
        tabBarLabelStyle: {
          fontSize: 8.5,
          fontWeight: "800",
          letterSpacing: 0.2,
          textTransform: "uppercase"
        },
        tabBarIconStyle: {
          marginTop: 0
        },
        tabBarItemStyle: {
          height: 58,
          paddingVertical: 0,
          marginBottom: Platform.OS === "android" ? 54 : Math.max(insets.bottom - 6, 0)
        },
        tabBarHideOnKeyboard: true
      }}
    >
      <MainTabs.Screen
        name="Today"
        component={TodayScreen}
        options={{
          tabBarStyle: { display: "none" },
          tabBarLabel: t("today.title"),
          tabBarIcon: ({ color }) => <CalendarDays color={color} size={20} />
        }}
      />
      <MainTabs.Screen
        name="Fuel"
        component={FuelScreen}
        options={{
          tabBarStyle: { display: "none" },
          tabBarLabel: t("fuel.title"),
          tabBarIcon: ({ color }) => <Utensils color={color} size={20} />
        }}
      />
      <MainTabs.Screen
        name="Move"
        component={MoveScreen}
        options={{
          tabBarStyle: { display: "none" },
          tabBarLabel: t("move.title"),
          tabBarIcon: ({ color }) => <Dumbbell color={color} size={20} />
        }}
      />
      <MainTabs.Screen
        name="Community"
        component={HubScreen}
        options={{
          tabBarStyle: { display: "none" },
          tabBarLabel: t("tabs.hub", { defaultValue: "HUB" }),
          tabBarIcon: ({ color }) => <UsersRound color={color} size={20} />
        }}
      />
      <MainTabs.Screen
        name="Profile"
        component={ProfileTabScreen}
        options={{
          tabBarStyle: { display: "none" },
          tabBarLabel: t("tabs.profile"),
          tabBarIcon: ({ color }) => <CircleUserRound color={color} size={20} />
        }}
      />
    </MainTabs.Navigator>
  );
}

export function AppNavigator() {
  const { theme, isDark } = useFitAITheme();
  const { recoveringPassword, session, loading: authLoading } = useAuth();
  useGroupRevocations(session?.user.id);
  useChatQueueLifecycle(session?.user.id);
  usePublicationLifecycle(session?.user.id);
  const { profile, loading: profileLoading } = useProfile();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const routeNameRef = useRef<string | undefined>(undefined);
  const [initialNavigationState, setInitialNavigationState] = useState<InitialState>();
  const [navigationStateReady, setNavigationStateReady] = useState(false);
  const [navigationContainerReady, setNavigationContainerReady] = useState(false);
  const [reminderResponse,setReminderResponse] = useState<Notifications.NotificationResponse|null>(null);
  const handledReminderRef = useRef<string | undefined>(undefined);
  const isLoading = isAuthBypassEnabled ? !navigationStateReady : authLoading || (Boolean(session) && profileLoading) || !navigationStateReady;
  const needsOnboarding = isAuthBypassEnabled ? false : Boolean(session && !profile.onboardingCompleted);
  const needsAuthFlow = isAuthBypassEnabled ? false : !session || recoveringPassword || needsOnboarding;
  useEffect(()=>{
    if(Platform.OS==="web")return;
    let active=true,live=false;
    let subscription:ReturnType<typeof Notifications.addNotificationResponseReceivedListener>|undefined;
    try{
      subscription=Notifications.addNotificationResponseReceivedListener(response=>{live=true;if(active)setReminderResponse(response);});
      void Notifications.getLastNotificationResponseAsync().then(response=>{if(active&&!live&&response)setReminderResponse(response);}).catch(()=>undefined);
    }catch{/* Notification APIs may be unavailable in an old preview client. */}
    return()=>{active=false;subscription?.remove();};
  },[]);
  useEffect(()=>{
    if(!reminderResponse||isLoading||needsAuthFlow||!session||!navigationContainerReady||!navigationRef.isReady())return;
    if(reminderResponse.actionIdentifier!==Notifications.DEFAULT_ACTION_IDENTIFIER){setReminderResponse(null);return;}
    const responseData=reminderResponse.notification.request.content.data;
    const target=reminderTarget(responseData);
    if(!target&&typeof responseData?.peefitNotificationId==="string"){
      let active=true;
      void resolveChatNotification(responseData.peefitNotificationId,session.user.id).then(destination=>{if(!active||!destination||!navigationRef.isReady())return;if(destination.screen==="ChannelLink")navigationRef.navigate(destination.screen,{channelId:destination.channelId,postId:destination.postId});else if(destination.screen==="ChannelRequests")navigationRef.navigate(destination.screen,{channelId:destination.channelId});else if(destination.screen==="GroupInvitation")navigationRef.navigate(destination.screen,{token:destination.token});else if(destination.screen==="Notifications")navigationRef.navigate("Notifications");else if(destination.screen==="ChatDetail")navigationRef.navigate(destination.screen,{threadId:destination.threadId,focusMessageId:destination.focusMessageId});else navigationRef.navigate(destination.screen,{threadId:destination.threadId});setReminderResponse(null);void Notifications.clearLastNotificationResponseAsync().catch(()=>undefined);}).catch(()=>undefined);
      return()=>{active=false;};
    }
    if(!target||reminderResponse.actionIdentifier!==Notifications.DEFAULT_ACTION_IDENTIFIER){setReminderResponse(null);return;}
    if(target.userId!==session.user.id)return;
    const identifier=reminderResponse.notification.request.identifier;
    if(handledReminderRef.current===identifier){setReminderResponse(null);return;}
    handledReminderRef.current=identifier;
    navigationRef.navigate("ChatDetail",{threadId:target.threadId,focusMessageId:target.messageId});
    setReminderResponse(null);
    void Notifications.clearLastNotificationResponseAsync().catch(()=>undefined);
  },[reminderResponse,isLoading,needsAuthFlow,session,navigationContainerReady,navigationRef]);

  useEffect(() => {
    let mounted = true;

    async function restoreNavigationState() {
      if (isAuthBypassEnabled || (session && !needsAuthFlow)) {
        try {
          await AsyncStorage.removeItem(navigationStateKey);
        } catch {
          // Ignore stale navigation cleanup failures.
        } finally {
          if (mounted) {
            setInitialNavigationState(undefined);
            setNavigationStateReady(true);
          }
        }
        return;
      }

      if (!session || needsAuthFlow) {
        if (mounted) {
          setInitialNavigationState(undefined);
          setNavigationStateReady(true);
        }
        return;
      }

      try {
        const savedState = await AsyncStorage.getItem(navigationStateKey);
        if (mounted) {
          setInitialNavigationState(savedState ? JSON.parse(savedState) : undefined);
        }
      } catch {
        if (mounted) {
          setInitialNavigationState(undefined);
        }
      } finally {
        if (mounted) {
          setNavigationStateReady(true);
        }
      }
    }

    setNavigationStateReady(false);
    void restoreNavigationState();

    return () => {
      mounted = false;
    };
  }, [needsAuthFlow, session]);

  useEffect(() => {
    if (!isLoading && !needsAuthFlow) {
      exerciseService.prefetchAllExercises();
    }
  }, [isLoading, needsAuthFlow]);

  useEffect(() => {
    if (isLoading || needsAuthFlow || !session || !navigationContainerReady) return;
    let active = true;
    void consumePendingProfileId().then((userId) => {
      if (active && userId && navigationRef.isReady()) navigationRef.navigate("UserProfile", { userId });
    });
    return () => { active = false; };
  }, [isLoading, navigationContainerReady, navigationRef, needsAuthFlow, session]);

  useEffect(()=>{
    if(isLoading||needsAuthFlow||!session||!navigationContainerReady||!navigationRef.isReady())return;let active=true;
    void readPendingGroupInvitation().then(async pending=>{if(active&&pending&&navigationRef.isReady()){navigationRef.navigate("GroupInvitation",{token:pending.token});await clearPendingGroupInvitation(pending.id);}}).catch(()=>undefined);return()=>{active=false;};
  },[isLoading,needsAuthFlow,session,navigationContainerReady,navigationRef]);

  useEffect(()=>{
    if(isLoading||needsAuthFlow||!session||!navigationContainerReady||!navigationRef.isReady())return;let active=true;
    void readPendingChannelLink().then(pending=>{if(active&&pending&&navigationRef.isReady()&&navigationRef.getCurrentRoute()?.name!=="ChannelLink")navigationRef.navigate("ChannelLink",{channelId:pending.channelId,postId:pending.postId,pendingId:pending.id});}).catch(()=>undefined);return()=>{active=false;};
  },[isLoading,needsAuthFlow,session,navigationContainerReady,navigationRef]);

  if (isLoading) {
    return <BootLoadingScreen />;
  }

  const baseNavigationTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.onBackground,
      border: theme.colors.outlineVariant,
      notification: theme.colors.error
    }
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      linking={linking}
      initialState={!needsAuthFlow ? initialNavigationState : undefined}
      onReady={() => {
        setNavigationContainerReady(true);
        registerNavigationContainer(navigationRef);
        const currentRouteName = navigationRef.getCurrentRoute()?.name;
        routeNameRef.current = currentRouteName;
        addNavigationBreadcrumb(currentRouteName);
      }}
      onStateChange={() => {
        const previousRouteName = routeNameRef.current;
        const currentRouteName = navigationRef.getCurrentRoute()?.name;

        if (currentRouteName && currentRouteName !== previousRouteName) {
          addNavigationBreadcrumb(currentRouteName, previousRouteName);
          routeNameRef.current = currentRouteName;
        }

        if (!needsAuthFlow) {
          void AsyncStorage.removeItem(navigationStateKey);
        }
      }}
    >
      <RootStack.Navigator
        key={isAuthBypassEnabled ? "ui-preview" : session ? recoveringPassword ? "recovery" : needsOnboarding ? "onboarding" : "authenticated" : "guest"}
        initialRouteName={needsAuthFlow ? "Auth" : "Main"}
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}
      >
        {needsAuthFlow ? (
          <>
            <RootStack.Screen name="Auth" component={AuthNavigator} />
            <RootStack.Screen name="Main" component={MainTabNavigator} />
            <RootStack.Screen name="Pricing" component={meFeatureVisible("premium") ? PricingScreen : DeferredReleaseFeatureScreen} options={modalOptions} />
          </>
        ) : (
          <>
            <RootStack.Screen name="Main" component={MainTabNavigator} />
            <RootStack.Screen name="EditOnboarding" component={OnboardingShellScreen} options={modalOptions} />
            <RootStack.Screen name="EditProfile" component={EditProfileScreen} options={modalOptions} />
            <RootStack.Screen name="Pricing" component={meFeatureVisible("premium") ? PricingScreen : DeferredReleaseFeatureScreen} options={modalOptions} />
            <RootStack.Screen name="Notifications" component={NotificationsScreen} options={modalOptions} />
            <RootStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={modalOptions} />
            <RootStack.Screen name="Verification" component={VerificationScreen} options={modalOptions} />
            <RootStack.Screen name="AIChat" component={AIChatScreen} options={transparentModalOptions} />
            <RootStack.Screen name="BodyReport" component={BodyReportScreen} options={modalOptions} />
            <RootStack.Screen name="BloodPressureCamera" component={meFeatureVisible("bloodPressure") ? BloodPressureCameraScreen : DeferredReleaseFeatureScreen} options={modalOptions} />
            <RootStack.Screen name="Calendar" component={CalendarScreen} options={modalOptions} />
            <RootStack.Screen name="GymFinder" component={GymFinderScreen} options={modalOptions} />
            <RootStack.Screen name="Progress" component={ProgressScreen} options={modalOptions} />
            <RootStack.Screen name="Community" component={HubScreen} options={modalOptions} />
            <RootStack.Screen name="CommunityChat" component={CommunityChatScreen} options={modalOptions} />
            <RootStack.Screen name="Channels" component={ChannelsScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelPostDetail" component={ChannelPostDetailScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelDetail" component={ChannelDetailScreen} options={modalOptions} />
            <RootStack.Screen name="CreateChannel" component={CreateChannelScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelComposer" component={ChannelComposerScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelMembers" component={ChannelMembersScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelEdit" component={ChannelEditScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelRequests" component={ChannelRequestsScreen} options={modalOptions} />
            <RootStack.Screen name="ChannelOwnerDashboard" component={ChannelOwnerDashboardScreen} options={modalOptions} />
            <RootStack.Screen name="DirectMessages" component={DirectMessagesScreen} options={modalOptions} />
            <RootStack.Screen name="ChatDetail" component={ChatDetailScreen} options={modalOptions} />
            <RootStack.Screen name="GroupInfo" component={GroupInfoScreen} options={modalOptions} />
            <RootStack.Screen name="GroupMembers" component={GroupMembersScreen} options={modalOptions} />
            <RootStack.Screen name="GroupManagement" component={GroupManagementScreen} options={modalOptions} />
            <RootStack.Screen name="GroupQr" component={GroupQrScreen} options={modalOptions} />
            <RootStack.Screen name="GroupInviteContacts" component={GroupInviteContactsScreen} options={modalOptions} />
            <RootStack.Screen name="GroupHistory" component={GroupHistoryScreen} options={modalOptions} />
            <RootStack.Screen name="ProfileConnections" component={ProfileConnectionsScreen} options={modalOptions} />
            <RootStack.Screen name="ProfileScanner" component={ProfileScannerScreen} options={modalOptions} />
            <RootStack.Screen name="MyProfileQr" component={MyProfileQrScreen} options={modalOptions} />
            <RootStack.Screen name="SavedPosts" component={SavedPostsScreen} options={modalOptions} />
            <RootStack.Screen name="UserProfile" component={CommunityProfileScreen} options={modalOptions} />
            <RootStack.Screen name="PeopleSearch" component={PeopleSearchScreen} options={modalOptions} />
            <RootStack.Screen name="CreatorProfile" component={CommunityProfileScreen} options={modalOptions} />
            <RootStack.Screen name="LiveWorkout" component={hubRelease.live ? LiveWorkoutScreen : DeferredHubFeatureScreen} options={modalOptions} />
            <RootStack.Screen name="DeferredHubFeature" component={DeferredHubFeatureScreen} options={modalOptions} />
            <RootStack.Screen name="DeferredReleaseFeature" component={DeferredReleaseFeatureScreen} options={modalOptions} />
            <RootStack.Screen name="Referral" component={ReferralScreen} options={modalOptions} />
            <RootStack.Screen name="Settings" component={SettingsScreen} options={modalOptions} />
            <RootStack.Screen name="ManageInterests" component={ManageInterestsScreen} options={modalOptions} />
            <RootStack.Screen name="FoodScanner" component={FoodScannerScreen} options={modalOptions} />
            <RootStack.Screen name="NutritionAnalysis" component={NutritionAnalysisScreen} options={modalOptions} />
            <RootStack.Screen name="WorkoutDetail" component={WorkoutDetailScreen} options={modalOptions} />
            <RootStack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen} options={modalOptions} />
            <RootStack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={modalOptions} />
          </>
        )}
        <RootStack.Screen name="GroupInvitation" component={GroupInvitationScreen} options={modalOptions} />
        <RootStack.Screen name="ChannelLink" component={ChannelLinkScreen} options={modalOptions} />
        <RootStack.Screen name="ProfileLink" component={ProfileLinkScreen} options={modalOptions} />
      </RootStack.Navigator>
      {!needsAuthFlow ? <AICoachAssistant /> : null}
    </NavigationContainer>
  );
}

function BootLoadingScreen() {
  const { theme } = useFitAITheme();

  return (
    <View style={[styles.bootContainer, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.bootCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
        <Text style={[styles.bootLogo, { color: theme.colors.primary }]}>Peefit</Text>
        <ActivityIndicator color={theme.colors.primary} size="small" />
        <Text style={[styles.bootText, { color: theme.colors.onSurfaceVariant }]}>Loading your health dashboard...</Text>
      </View>
    </View>
  );
}

const linking: LinkingOptions<RootStackParamList> = {
  getStateFromPath:(path,options)=>{if(deferredHubLink(path))return getStateFromPath("feature-unavailable",options);if(deferredMeLink(path))return getStateFromPath("release-unavailable",options);if(/^\/?channel(?:\/|$)/.test(path)&&!parseChannelLink(`peefit://${path.replace(/^\/+/,"")}`))return undefined;return getStateFromPath(path,options);},
  prefixes: ["peefit://", "https://peefit.com", "https://www.peefit.com", "http://localhost:8081", "http://localhost:8082", "http://localhost:19006", "http://localhost:3000"],
  config: {
    screens: {
      Auth: {
        path: "",
        screens: {
          Welcome: "",
          SignIn: "sign-in",
          SignUp: "sign-up",
          ForgotPassword: "forgot-password",
          ResetPassword: "auth/reset-password",
          EmailVerification: "auth/verified",
          AuthCallback: "auth/callback",
          Onboarding: "onboarding"
        }
      },
      Main: {
        path: "app",
        screens: {
          Today: "today",
          Fuel: "fuel",
          Move: "move",
          Community: "hub",
          Profile: "profile"
        }
      },
      EditOnboarding: "edit-onboarding",
      EditProfile: "edit-profile",
      Pricing: "pricing",
      Notifications: "notifications",
      NotificationSettings: "notification-settings",
      Verification: "verification",
      AIChat: "ai-chat",
      BodyReport: "body-report",
      BloodPressureCamera: "blood-pressure-camera",
      Calendar: "calendar",
      GymFinder: "gyms",
      Progress: "progress",
      Community: "post/:postId?",
      CommunityChat: "community-chat/:channelId",
      ChannelLink: "channel/:channelId/:postId?",
      Channels: "channels",
      CreateChannel: "channels/create",
      ChannelDetail: "channels/:channelId",
      ChannelComposer: "channels/:channelId/compose",
      ChannelRequests: "channels/:channelId/requests",
      ChannelOwnerDashboard: "channels/:channelId/dashboard",
      DirectMessages: "messages",
      ChatDetail: "messages/:threadId",
      ProfileConnections: "profile-connections/:initialTab",
      ProfileScanner: "profile/scan",
      ProfileLink: "profile/:userId",
      GroupInvitation: "group-invite/:token",
      UserProfile: "member/:userId",
      CreatorProfile: "creator/:creatorId",
      LiveWorkout: "live-workout/:streamId",
      DeferredHubFeature: "feature-unavailable",
      DeferredReleaseFeature: "release-unavailable",
      Referral: "rewards",
      Settings: "settings",
      ManageInterests: "manage-interests",
      FoodScanner: "food-scanner",
      NutritionAnalysis: "nutrition-analysis",
      WorkoutDetail: "workouts/:routineId",
      ActiveWorkout: "workouts/:routineId/start",
      ExerciseDetail: "workouts/:routineId/exercises/:exerciseId"
    }
  }
};

const styles = StyleSheet.create({
  bootContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  bootCard: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 12,
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 6
  },
  bootLogo: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.4
  },
  bootText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center"
  }
});
