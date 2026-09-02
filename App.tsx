import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "./src/i18n";
import { AuthProvider } from "./src/data/auth";
import { ProfileProvider } from "./src/data/profile";
import { configureLocalNotificationPresentation } from "./src/data/reminders";
import { AppNavigator } from "./src/navigation";
import { ErrorBoundary } from "./src/components/ErrorBoundary";
import { DevBundleStamp } from "./src/components/DevBundleStamp";
import { initializeCrashReporting, wrapWithCrashReporting } from "./src/services/CrashReportingService";
import { FitAIThemeProvider, useFitAITheme } from "./src/theme/ThemeProvider";

initializeCrashReporting();

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({
  duration: 650,
  fade: true
});

function App() {
  useEffect(() => {
    configureLocalNotificationPresentation();
    void SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <FitAIThemeProvider>
          <AppContent />
        </FitAIThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default wrapWithCrashReporting(App);

function AppContent() {
  const { isDark } = useFitAITheme();

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <ErrorBoundary>
        <AuthProvider>
          <ProfileProvider>
            <AppNavigator />
          </ProfileProvider>
        </AuthProvider>
      </ErrorBoundary>
      <DevBundleStamp />
    </>
  );
}
