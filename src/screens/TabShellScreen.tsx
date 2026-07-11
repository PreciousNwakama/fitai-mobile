import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { Activity, Dumbbell, Flame, MessageCircle, Scale, Utensils } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import {
  ActionTile,
  AppScreen,
  Card,
  ListRow,
  MacroBar,
  MetricCard,
  ProgressRing,
  SectionHeader,
  TopBar
} from "../components";
import type { MainTabParamList, RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = BottomTabScreenProps<MainTabParamList>;

const tabCopy: Record<keyof MainTabParamList, { title: string; subtitle: string }> = {
  Today: {
    title: "Today Dashboard",
    subtitle: "Daily steps, food, health signals, and AI insight will land here."
  },
  Fuel: {
    title: "Fuel Tracking",
    subtitle: "Meals, macros, search, scanner, and nutrition analysis will land here."
  },
  Move: {
    title: "Move & Workouts",
    subtitle: "Goal-based routines, exercise details, and workout logging will land here."
  },
  Progress: {
    title: "Progress Analytics",
    subtitle: "Weekly, monthly, and quarterly trends will land here."
  }
};

export function TabShellScreen({ route }: Props) {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = tabCopy[route.name];

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.eyebrow}>{route.name}</Text>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.subtitle}>{copy.subtitle}</Text>
        </View>
        <ProgressRing progress={0.84} value="84%" label="shell" size={132} />
      </Card>

      <View style={styles.grid}>
        <MetricCard icon={Flame} label="Burned" value="450" unit="kcal" color="#f97316" />
        <MetricCard icon={Utensils} label="Consumed" value="1,680" unit="kcal" color={theme.colors.tertiary} />
      </View>

      <Card style={styles.macroCard}>
        <SectionHeader title="Shared Components" actionLabel="Milestone 3" />
        <View style={styles.macroGrid}>
          <MacroBar label="Protein" current={82} goal={150} unit="g" />
          <MacroBar label="Carbs" current={120} goal={200} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={45} goal={65} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <View style={styles.actions}>
        <ActionTile icon={Utensils} label="Log Food" color={theme.colors.tertiary} />
        <ActionTile icon={Dumbbell} label="Workout" />
        <ActionTile icon={MessageCircle} label="Ask AI" color={theme.colors.secondary} />
      </View>

      <Card>
        <ListRow icon={Activity} title="Navigation shell" subtitle="Four bottom tabs are active" value="Ready" />
        <View style={styles.divider} />
        <ListRow
          icon={Scale}
          title="Profile & More"
          subtitle="Opened from the top-right profile icon"
          onPress={() => rootNavigation.navigate("ProfileMore")}
        />
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  heroText: {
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
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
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
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  }
});
