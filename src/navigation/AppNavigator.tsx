import { NavigationContainer, useNavigationContainerRef, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator, type NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { CalendarDays, ChartNoAxesCombined, CircleUserRound, Dumbbell, Utensils } from "lucide-react-native";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { OnboardingShellScreen } from "../screens/OnboardingShellScreen";
import { ProfileMoreShellScreen } from "../screens/ProfileMoreShellScreen";
import { PricingScreen } from "../screens/PricingScreen";
import { FuelScreen } from "../screens/FuelScreen";
import { MoveScreen } from "../screens/MoveScreen";
import { ProgressScreen } from "../screens/ProgressScreen";
import {
  AICoachChatScreen,
  CommunityFeedScreen,
  FoodScannerScreen,
  NutritionAnalysisScreen,
  SettingsLanguageScreen
} from "../screens/SecondaryFeatureScreens";
import { CalendarScreen as ActivityCalendarScreen } from "../screens/CalendarScreen";
import { GymFinderScreen } from "../screens/GymFinderScreen";
import { BodyReportScreen } from "../screens/BodyReportScreen";
import { EditProfileScreen } from "../screens/EditProfileScreen";
import { EmailVerificationScreen, ForgotPasswordScreen, ResetPasswordScreen, SignInScreen, SignUpScreen } from "../screens/AuthScreens";
import { TodayScreen } from "../screens/TodayScreen";
import { WelcomeShellScreen } from "../screens/WelcomeShellScreen";
import { ActiveWorkoutScreen, WorkoutDetailScreen } from "../screens/WorkoutScreens";
import { ExerciseDetailScreen } from "../screens/ExerciseDetailScreen";
import { ExerciseLibraryScreen } from "../screens/ExerciseLibraryScreen";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { theme } from "../theme";
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from "./types";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { AICoachAssistant } from "../components/AICoachAssistant";
import { addNavigationBreadcrumb, registerNavigationContainer } from "../services/CrashReportingService";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();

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

  return (
    <MainTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: {
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 16,
          height: 82,
          paddingTop: 8,
          paddingBottom: 12,
          borderTopWidth: 1,
          borderTopColor: "rgba(255,255,255,0.08)",
          borderRadius: 18,
          backgroundColor: "rgba(20,18,27,0.92)",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.3,
          shadowRadius: 20,
          elevation: 10
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "800",
          letterSpacing: 0.5,
          textTransform: "uppercase"
        },
        tabBarItemStyle: {
          paddingVertical: 4
        },
        tabBarHideOnKeyboard: true
      }}
    >
      <MainTabs.Screen
        name="Today"
        component={TodayScreen}
        options={{
          tabBarLabel: t("tabs.today"),
          tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Fuel"
        component={FuelScreen}
        options={{
          tabBarLabel: t("tabs.fuel"),
          tabBarIcon: ({ color, size }) => <Utensils color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Move"
        component={MoveScreen}
        options={{
          tabBarLabel: t("tabs.move"),
          tabBarIcon: ({ color, size }) => <Dumbbell color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Progress"
        component={ProgressScreen}
        options={{
          tabBarLabel: t("tabs.progress"),
          tabBarIcon: ({ color, size }) => <ChartNoAxesCombined color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Profile"
        component={ProfileMoreShellScreen}
        options={{
          tabBarLabel: t("tabs.profile", { defaultValue: t("profile.title") }),
          tabBarIcon: ({ color, size }) => <CircleUserRound color={color} size={size} />
        }}
      />
    </MainTabs.Navigator>
  );
}

export function AppNavigator() {
  const { recoveringPassword, session, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const routeNameRef = useRef<string | undefined>(undefined);
  const isLoading = authLoading || (Boolean(session) && profileLoading);
  const needsOnboarding = Boolean(session && !profile.onboardingCompleted);
  const needsAuthFlow = !session || recoveringPassword || needsOnboarding;

  if (isLoading) {
    return null;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      onReady={() => {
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
      }}
    >
      <RootStack.Navigator
        key={session ? recoveringPassword ? "recovery" : needsOnboarding ? "onboarding" : "authenticated" : "guest"}
        initialRouteName={needsAuthFlow ? "Auth" : "Main"}
        screenOptions={{ headerShown: false }}
      >
        {needsAuthFlow ? (
          <>
            <RootStack.Screen name="Auth" component={AuthNavigator} />
            <RootStack.Screen name="Main" component={MainTabNavigator} />
            <RootStack.Screen name="Pricing" component={PricingScreen} options={modalOptions} />
          </>
        ) : (
          <>
            <RootStack.Screen name="Main" component={MainTabNavigator} />
            <RootStack.Screen name="EditOnboarding" component={OnboardingShellScreen} options={modalOptions} />
            <RootStack.Screen name="EditProfile" component={EditProfileScreen} options={modalOptions} />
            <RootStack.Screen name="ProfileMore" component={ProfileMoreShellScreen} options={modalOptions} />
            <RootStack.Screen name="Pricing" component={PricingScreen} options={modalOptions} />
            <RootStack.Screen name="Notifications" component={NotificationsScreen} options={modalOptions} />
            <RootStack.Screen name="AICoachChat" component={AICoachChatScreen} options={transparentModalOptions} />
            <RootStack.Screen name="AIChat" component={AICoachChatScreen} options={transparentModalOptions} />
            <RootStack.Screen name="BodyReport" component={BodyReportScreen} options={modalOptions} />
            <RootStack.Screen name="ActivityCalendar" component={ActivityCalendarScreen} options={modalOptions} />
            <RootStack.Screen name="Calendar" component={ActivityCalendarScreen} options={modalOptions} />
            <RootStack.Screen name="GymFinder" component={GymFinderScreen} options={modalOptions} />
            <RootStack.Screen name="CommunityFeed" component={CommunityFeedScreen} options={modalOptions} />
            <RootStack.Screen name="Community" component={CommunityFeedScreen} options={modalOptions} />
            <RootStack.Screen name="SettingsLanguage" component={SettingsLanguageScreen} options={modalOptions} />
            <RootStack.Screen name="Settings" component={SettingsLanguageScreen} options={modalOptions} />
            <RootStack.Screen name="FoodScanner" component={FoodScannerScreen} options={modalOptions} />
            <RootStack.Screen name="NutritionAnalysis" component={NutritionAnalysisScreen} options={modalOptions} />
            <RootStack.Screen name="WorkoutDetail" component={WorkoutDetailScreen} options={modalOptions} />
            <RootStack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen} options={modalOptions} />
            <RootStack.Screen name="ExerciseLibrary" component={ExerciseLibraryScreen} options={modalOptions} />
            <RootStack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={modalOptions} />
          </>
        )}
      </RootStack.Navigator>
      {!needsAuthFlow ? <AICoachAssistant /> : null}
    </NavigationContainer>
  );
}

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["fitai://", "http://localhost:8082", "http://localhost:3000"],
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
          Progress: "progress",
          Profile: "profile"
        }
      },
      EditOnboarding: "edit-onboarding",
      EditProfile: "edit-profile",
      Pricing: "pricing",
      Notifications: "notifications",
      AICoachChat: "coach",
      AIChat: "ai-chat",
      BodyReport: "body-report",
      ActivityCalendar: "calendar",
      Calendar: "calendar-screen",
      GymFinder: "gyms",
      CommunityFeed: "community",
      Community: "community-feed",
      SettingsLanguage: "settings",
      Settings: "settings-main",
      FoodScanner: "food-scanner",
      NutritionAnalysis: "nutrition-analysis",
      WorkoutDetail: "workouts/:routineId",
      ActiveWorkout: "workouts/:routineId/start",
      ExerciseLibrary: "exercise-library",
      ExerciseDetail: "workouts/:routineId/exercises/:exerciseId"
    }
  }
};
