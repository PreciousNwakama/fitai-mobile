import { NavigationContainer, useNavigationContainerRef, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { CalendarDays, ChartNoAxesCombined, Dumbbell, Utensils } from "lucide-react-native";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { OnboardingShellScreen } from "../screens/OnboardingShellScreen";
import { ProfileMoreShellScreen } from "../screens/ProfileMoreShellScreen";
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
import { EmailVerificationScreen, ForgotPasswordScreen, ResetPasswordScreen, SignInScreen, SignUpScreen } from "../screens/AuthScreens";
import { TodayScreen } from "../screens/TodayScreen";
import { WelcomeShellScreen } from "../screens/WelcomeShellScreen";
import { ActiveWorkoutScreen, WorkoutDetailScreen } from "../screens/WorkoutScreens";
import { ExerciseDetailScreen } from "../screens/ExerciseDetailScreen";
import { ExerciseLibraryScreen } from "../screens/ExerciseLibraryScreen";
import { theme } from "../theme";
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from "./types";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { AICoachAssistant } from "../components/AICoachAssistant";
import { addNavigationBreadcrumb, registerNavigationContainer } from "../services/CrashReportingService";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();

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
          minHeight: 76,
          paddingTop: 10,
          paddingBottom: 16,
          borderTopWidth: 0,
          backgroundColor: theme.colors.surfaceContainerLowest
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "800"
        }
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
          <RootStack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <>
            <RootStack.Screen name="Main" component={MainTabNavigator} />
            <RootStack.Screen name="EditOnboarding" component={OnboardingShellScreen} />
            <RootStack.Screen name="ProfileMore" component={ProfileMoreShellScreen} />
            <RootStack.Screen name="AICoachChat" component={AICoachChatScreen} />
            <RootStack.Screen name="AIChat" component={AICoachChatScreen} />
            <RootStack.Screen name="BodyReport" component={BodyReportScreen} />
            <RootStack.Screen name="ActivityCalendar" component={ActivityCalendarScreen} />
            <RootStack.Screen name="Calendar" component={ActivityCalendarScreen} />
            <RootStack.Screen name="GymFinder" component={GymFinderScreen} />
            <RootStack.Screen name="CommunityFeed" component={CommunityFeedScreen} />
            <RootStack.Screen name="Community" component={CommunityFeedScreen} />
            <RootStack.Screen name="SettingsLanguage" component={SettingsLanguageScreen} />
            <RootStack.Screen name="Settings" component={SettingsLanguageScreen} />
            <RootStack.Screen name="FoodScanner" component={FoodScannerScreen} />
            <RootStack.Screen name="NutritionAnalysis" component={NutritionAnalysisScreen} />
            <RootStack.Screen name="WorkoutDetail" component={WorkoutDetailScreen} />
            <RootStack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen} />
            <RootStack.Screen name="ExerciseLibrary" component={ExerciseLibraryScreen} />
            <RootStack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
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
          Progress: "progress"
        }
      },
      EditOnboarding: "edit-onboarding",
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
