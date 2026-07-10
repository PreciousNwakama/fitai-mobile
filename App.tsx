import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { theme } from "./src/theme";

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.container}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>F</Text>
          </View>
          <Text style={styles.title}>FitAI</Text>
          <Text style={styles.subtitle}>
            React Native foundation is ready for the premium wellness app.
          </Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.containerPadding
  },
  brandMark: {
    alignItems: "center",
    justifyContent: "center",
    width: 72,
    height: 72,
    marginBottom: theme.spacing.lg,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.primary
  },
  brandMarkText: {
    color: theme.colors.onPrimary,
    fontSize: 34,
    fontWeight: "800"
  },
  title: {
    color: theme.colors.primary,
    fontSize: theme.typography.displayLg.fontSize,
    fontWeight: theme.typography.displayLg.fontWeight,
    lineHeight: theme.typography.displayLg.lineHeight
  },
  subtitle: {
    maxWidth: 300,
    marginTop: theme.spacing.sm,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  }
});
