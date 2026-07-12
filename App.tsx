import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "./src/data/auth";
import { ProfileProvider } from "./src/data/profile";
import { configureLocalNotificationPresentation } from "./src/data/reminders";
import { AppNavigator } from "./src/navigation";

export default function App() {
  useEffect(() => {
    configureLocalNotificationPresentation();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <ProfileProvider>
          <AppNavigator />
        </ProfileProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
