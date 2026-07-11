import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Activity,
  Bell,
  Camera,
  Dumbbell,
  Flame,
  MessageCircle,
  Moon,
  Scale,
  Utensils,
  Waves
} from "lucide-react-native";

import {
  ActionTile,
  AppScreen,
  Card,
  ListRow,
  MacroBar,
  MetricCard,
  PrimaryButton,
  ProgressRing,
  SecondaryButton,
  SectionHeader,
  ToggleRow,
  TopBar
} from "./src/components";
import { theme } from "./src/theme";

export default function App() {
  const [smartNotifications, setSmartNotifications] = useState(true);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppScreen contentStyle={styles.screen}>
        <TopBar />

        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Component Preview</Text>
            <Text style={styles.title}>FitAI foundation</Text>
            <Text style={styles.subtitle}>
              Shared native components are ready for the app screens.
            </Text>
          </View>
          <ProgressRing progress={0.84} value="8,432" label="steps" />
        </View>

        <View style={styles.grid}>
          <MetricCard icon={Flame} label="Burned" value="450" unit="kcal" color="#f97316" />
          <MetricCard icon={Utensils} label="Consumed" value="1,680" unit="kcal" color={theme.colors.tertiary} />
        </View>

        <Card style={styles.macroCard}>
          <SectionHeader title="Macros" actionLabel="Today" />
          <View style={styles.macroGrid}>
            <MacroBar label="Protein" current={82} goal={150} unit="g" />
            <MacroBar label="Carbs" current={120} goal={200} unit="g" color={theme.colors.secondary} />
            <MacroBar label="Fat" current={45} goal={65} unit="g" color={theme.colors.tertiary} />
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader title="Quick Actions" />
          <View style={styles.actions}>
            <ActionTile icon={Utensils} label="Log Food" color={theme.colors.tertiary} />
            <ActionTile icon={Dumbbell} label="Workout" />
            <ActionTile icon={MessageCircle} label="Ask AI" color={theme.colors.secondary} />
          </View>
        </View>

        <Card>
          <ListRow icon={Activity} title="Morning Session" subtitle="Yoga flow and mobility" value="45 min" />
          <View style={styles.divider} />
          <ListRow icon={Scale} title="Current Weight" subtitle="Updated from profile" value="168.4 lb" />
          <View style={styles.divider} />
          <ToggleRow
            icon={Bell}
            title="Smart Notifications"
            subtitle="Daily motivation and summaries"
            value={smartNotifications}
            onValueChange={setSmartNotifications}
          />
        </Card>

        <Card style={styles.insightCard}>
          <View style={styles.insightIcon}>
            <Waves color={theme.colors.onPrimary} size={22} />
          </View>
          <View style={styles.insightCopy}>
            <Text style={styles.insightTitle}>Luminous Vitality</Text>
            <Text style={styles.insightText}>
              The shared UI layer now matches the Stitch direction: calm surfaces,
              clear metrics, soft depth, and practical mobile controls.
            </Text>
          </View>
        </Card>

        <View style={styles.buttonRow}>
          <PrimaryButton>Primary Action</PrimaryButton>
          <SecondaryButton>Secondary</SecondaryButton>
        </View>

        <View style={styles.footerRow}>
          <Camera color={theme.colors.onSurfaceVariant} size={18} />
          <Moon color={theme.colors.onSurfaceVariant} size={18} />
          <Text style={styles.footerText}>Navigation starts in Milestone 3.</Text>
        </View>
      </AppScreen>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceContainerLowest,
    ...theme.shadows.ambient
  },
  heroCopy: {
    flex: 1
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  grid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  macroCard: {
    gap: theme.spacing.md
  },
  macroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  section: {
    gap: theme.spacing.md
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  insightCard: {
    flexDirection: "row",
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
  insightCopy: {
    flex: 1
  },
  insightTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  insightText: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  buttonRow: {
    gap: theme.spacing.sm
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.lg
  },
  footerText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
