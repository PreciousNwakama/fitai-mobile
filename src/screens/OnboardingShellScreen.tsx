import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, PrimaryButton, SecondaryButton } from "../components";
import type { AuthStackParamList, RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<AuthStackParamList, "Onboarding">;

export function OnboardingShellScreen({ navigation }: Props) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppScreen contentStyle={styles.screen}>
      <Text style={styles.eyebrow}>Optional setup</Text>
      <Text style={styles.title}>Your goals will live here</Text>
      <Text style={styles.subtitle}>
        Milestone 4 will add age, gender, height, weight, goals, activity level,
        and the skip flow.
      </Text>

      <Card style={styles.card}>
        <View style={styles.stepPill}>
          <Text style={styles.stepText}>Step 1 of 1</Text>
        </View>
        <Text style={styles.cardTitle}>Onboarding placeholder</Text>
        <Text style={styles.cardText}>
          This screen exists now so the auth/onboarding stack is in place before
          the real form is built.
        </Text>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton onPress={() => rootNavigation?.replace("Main")}>Continue to App</PrimaryButton>
        <SecondaryButton onPress={() => rootNavigation?.replace("Main")}>Skip for now</SecondaryButton>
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
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  card: {
    gap: theme.spacing.sm
  },
  stepPill: {
    alignSelf: "flex-start",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  stepText: {
    color: theme.colors.onPrimaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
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
