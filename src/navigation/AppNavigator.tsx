import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { CalendarDays, ChartNoAxesCombined, CircleUserRound, Dumbbell, Utensils } from "lucide-react-native";

import { OnboardingShellScreen } from "../screens/OnboardingShellScreen";
import { ProfileMoreShellScreen } from "../screens/ProfileMoreShellScreen";
import { FuelScreen } from "../screens/FuelScreen";
import { MoveScreen } from "../screens/MoveScreen";
import { ProgressScreen } from "../screens/ProgressScreen";
import {
  ActivityCalendarScreen,
  AICoachChatScreen,
  BodyReportScreen,
  CommunityFeedScreen,
  FoodScannerScreen,
  GymFinderScreen,
  NutritionAnalysisScreen,
  SettingsLanguageScreen
} from "../screens/SecondaryFeatureScreens";
import { EmailVerificationScreen, ForgotPasswordScreen, SignInScreen, SignUpScreen } from "../screens/AuthScreens";
import { TodayScreen } from "../screens/TodayScreen";
import { WelcomeShellScreen } from "../screens/WelcomeShellScreen";
import { theme } from "../theme";
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from "./types";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();

function AuthNavigator() {
  const { session } = useAuth();

  return (
    <AuthStack.Navigator initialRouteName={session ? "Onboarding" : "Welcome"} screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeShellScreen} />
      <AuthStack.Screen name="Onboarding" component={OnboardingShellScreen} />
      <AuthStack.Screen name="SignIn" component={SignInScreen} />
      <AuthStack.Screen name="SignUp" component={SignUpScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="EmailVerification" component={EmailVerificationScreen} />
    </AuthStack.Navigator>
  );
}

function MainTabNavigator() {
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
          tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Fuel"
        component={FuelScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Utensils color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Move"
        component={MoveScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Dumbbell color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Progress"
        component={ProgressScreen}
        options={{
          tabBarIcon: ({ color, size }) => <ChartNoAxesCombined color={color} size={size} />
        }}
      />
      <MainTabs.Screen
        name="Profile"
        component={ProfileMoreShellScreen}
        options={{
          tabBarIcon: ({ color, size }) => <CircleUserRound color={color} size={size} />
        }}
      />
    </MainTabs.Navigator>
  );
}

export function AppNavigator() {
  const { session, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const isLoading = authLoading || (Boolean(session) && profileLoading);
  const needsOnboarding = Boolean(session && !profile.onboardingCompleted);

  if (isLoading) {
    return null;
  }

  return (
    <NavigationContainer>
      <RootStack.Navigator
        key={session ? needsOnboarding ? "onboarding" : "authenticated" : "guest"}
        initialRouteName={session && !needsOnboarding ? "Main" : "Auth"}
        screenOptions={{ headerShown: false }}
      >
        <RootStack.Screen name="Auth" component={AuthNavigator} />
        <RootStack.Screen name="Main" component={MainTabNavigator} />
        <RootStack.Screen name="ProfileMore" component={ProfileMoreShellScreen} />
        <RootStack.Screen name="AICoachChat" component={AICoachChatScreen} />
        <RootStack.Screen name="BodyReport" component={BodyReportScreen} />
        <RootStack.Screen name="ActivityCalendar" component={ActivityCalendarScreen} />
        <RootStack.Screen name="GymFinder" component={GymFinderScreen} />
        <RootStack.Screen name="CommunityFeed" component={CommunityFeedScreen} />
        <RootStack.Screen name="SettingsLanguage" component={SettingsLanguageScreen} />
        <RootStack.Screen name="FoodScanner" component={FoodScannerScreen} />
        <RootStack.Screen name="NutritionAnalysis" component={NutritionAnalysisScreen} />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
