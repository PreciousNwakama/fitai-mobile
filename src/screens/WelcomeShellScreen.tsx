import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Activity, Brain, HeartPulse } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, PrimaryButton, SecondaryButton } from "../components";
import { useProfile } from "../data/profile";
import { theme } from "../theme";
import type { AuthStackParamList, RootStackParamList } from "../navigation";

type Props = NativeStackScreenProps<AuthStackParamList, "Welcome">;

export function WelcomeShellScreen({ navigation }: Props) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const { profile } = useProfile();

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.hero}>
        <View style={styles.ambientShape} />
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>F</Text>
        </View>
        <Text style={styles.title}>FitAI</Text>
        <Text style={styles.subtitle}>Your intelligent health and fitness companion</Text>

        <Card style={styles.insightCard}>
          <View style={styles.insightIcon}>
            <Brain color={theme.colors.onPrimary} size={22} />
          </View>
          <View style={styles.insightTextWrap}>
            <Text style={styles.insightLabel}>AI Insight</Text>
            <Text style={styles.insightText}>Personal coaching starts with your goals.</Text>
          </View>
        </Card>
      </View>

      <View style={styles.benefits}>
        <Benefit icon={<Activity color={theme.colors.primary} size={22} />} title="Track" text="Steps, meals, workouts, and body trends in one app." />
        <Benefit icon={<HeartPulse color={theme.colors.tertiary} size={22} />} title="Improve" text="Turn your health data into clear daily actions." />
        <Benefit icon={<Brain color={theme.colors.secondary} size={22} />} title="Coach" text="Ask FitAI for practical fitness and nutrition guidance." />
      </View>

      <View style={styles.actions}>
        <PrimaryButton onPress={() => navigation.navigate("Onboarding")}>Get Started</PrimaryButton>
        <SecondaryButton onPress={() => rootNavigation?.replace("Main")}>
          {profile.onboardingCompleted ? "Continue to App" : "I already have an account"}
        </SecondaryButton>
      </View>

      <Text style={styles.legal}>By continuing, you agree to FitAI's Terms and Privacy Policy.</Text>
    </AppScreen>
  );
}

function Benefit({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <Card style={styles.benefitCard}>
      <View style={styles.benefitIcon}>{icon}</View>
      <View style={styles.benefitCopy}>
        <Text style={styles.benefitTitle}>{title}</Text>
        <Text style={styles.benefitText}>{text}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: theme.spacing.lg,
    paddingTop: theme.spacing.lg
  },
  hero: {
    alignItems: "center",
    gap: theme.spacing.md,
    overflow: "hidden",
    padding: theme.spacing.lg,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceContainerLowest,
    ...theme.shadows.ambient
  },
  ambientShape: {
    position: "absolute",
    top: -72,
    right: -72,
    width: 180,
    height: 180,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  brandMark: {
    alignItems: "center",
    justifyContent: "center",
    width: 88,
    height: 88,
    borderRadius: 32,
    backgroundColor: theme.colors.primary
  },
  brandMarkText: {
    color: theme.colors.onPrimary,
    fontSize: 42,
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
    maxWidth: 280,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyLg.fontSize,
    lineHeight: theme.typography.bodyLg.lineHeight,
    textAlign: "center"
  },
  insightCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  insightIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  insightTextWrap: {
    flex: 1
  },
  insightLabel: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  insightText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  benefits: {
    gap: theme.spacing.sm
  },
  benefitCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  benefitIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  benefitCopy: {
    flex: 1
  },
  benefitTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  benefitText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  actions: {
    gap: theme.spacing.sm
  },
  legal: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "center",
    opacity: 0.65
  }
});
