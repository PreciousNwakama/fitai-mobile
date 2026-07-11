import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, PrimaryButton, SecondaryButton } from "../components";
import { theme } from "../theme";
import type { AuthStackParamList, RootStackParamList } from "../navigation";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

type Props = NativeStackScreenProps<AuthStackParamList, "Welcome">;

export function WelcomeShellScreen({ navigation }: Props) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.brandMark}>
        <Text style={styles.brandMarkText}>F</Text>
      </View>
      <Text style={styles.title}>FitAI</Text>
      <Text style={styles.subtitle}>Your intelligent health and fitness companion</Text>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Navigation shell is ready</Text>
        <Text style={styles.cardText}>
          This milestone connects the auth flow, onboarding placeholder, four-tab app,
          and Profile & More route.
        </Text>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton onPress={() => navigation.navigate("Onboarding")}>Get Started</PrimaryButton>
        <SecondaryButton onPress={() => rootNavigation?.replace("Main")}>Preview App Shell</SecondaryButton>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: theme.spacing.lg
  },
  brandMark: {
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    width: 80,
    height: 80,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.primary
  },
  brandMarkText: {
    color: theme.colors.onPrimary,
    fontSize: 38,
    fontWeight: "800"
  },
  title: {
    color: theme.colors.primary,
    fontSize: theme.typography.displayLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.displayLg.lineHeight,
    textAlign: "center"
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyLg.fontSize,
    lineHeight: theme.typography.bodyLg.lineHeight,
    textAlign: "center"
  },
  card: {
    gap: theme.spacing.sm
  },
  cardTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  cardText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  actions: {
    gap: theme.spacing.sm
  }
});
