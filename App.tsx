import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "./src/i18n";
import { AuthProvider } from "./src/data/auth";
import { ProfileProvider } from "./src/data/profile";
import { PremiumProvider } from "./src/data/premium";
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
  const [fontsLoaded, fontError] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  useEffect(() => {
    configureLocalNotificationPresentation();
  }, []);

  useEffect(() => { if (fontsLoaded || fontError) void SplashScreen.hideAsync(); }, [fontsLoaded, fontError]);
  if (!fontsLoaded && !fontError) return null;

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
          <PremiumProvider>
            <ProfileProvider>
              <AppNavigator />
            </ProfileProvider>
          </PremiumProvider>
        </AuthProvider>
      </ErrorBoundary>
      <DevBundleStamp />
    </>
  );
}
