import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "./src/i18n";
import { AuthProvider } from "./src/data/auth";
import { ProfileProvider } from "./src/data/profile";
import { configureLocalNotificationPresentation } from "./src/data/reminders";
import { AppNavigator } from "./src/navigation";
import { FitAIThemeProvider, useFitAITheme } from "./src/theme/ThemeProvider";

export default function App() {
  useEffect(() => {
    configureLocalNotificationPresentation();
  }, []);

  return (
    <SafeAreaProvider>
      <FitAIThemeProvider>
        <AppContent />
      </FitAIThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { isDark } = useFitAITheme();

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <AuthProvider>
        <ProfileProvider>
          <AppNavigator />
        </ProfileProvider>
      </AuthProvider>
    </>
  );
}
