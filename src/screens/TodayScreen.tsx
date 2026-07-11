import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import type { ReactNode } from "react";
import {
  Bed,
  Camera,
  Droplets,
  Dumbbell,
  Flame,
  HeartPulse,
  MessageCircle,
  Scale,
  Timer,
  Utensils
} from "lucide-react-native";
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
import { macroSummary, meals, todaySummary } from "../data/mockHealth";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

export function TodayScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const stepProgress = todaySummary.steps / todaySummary.stepGoal;
  const netEnergy = todaySummary.caloriesConsumed - todaySummary.caloriesBurned;

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View>
            <Text style={styles.eyebrow}>Steps Summary</Text>
            <Text style={styles.date}>{todaySummary.dateLabel}</Text>
          </View>
          <Text style={styles.editAction}>Edit</Text>
        </View>
        <View style={styles.heroBody}>
          <ProgressRing
            progress={stepProgress}
            value={todaySummary.steps.toLocaleString()}
            label={`of ${todaySummary.stepGoal.toLocaleString()}`}
            size={156}
          />
          <View style={styles.sideMetrics}>
            <SmallSignal icon={<Flame color="#f97316" size={18} />} label="Burned" value={`${todaySummary.caloriesBurned} kcal`} />
            <SmallSignal icon={<Timer color={theme.colors.secondary} size={18} />} label="Active" value="1h 12m" />
            <SmallSignal icon={<HeartPulse color={theme.colors.tertiary} size={18} />} label="Heart" value={`${todaySummary.heartRate} bpm`} />
          </View>
        </View>
      </Card>

      <View style={styles.metricGrid}>
        <MetricCard icon={Flame} label="Net Energy" value={netEnergy > 0 ? `+${netEnergy}` : `${netEnergy}`} unit="kcal" color="#f97316" style={styles.metricCard} />
        <MetricCard icon={Utensils} label="Consumed" value={todaySummary.caloriesConsumed.toLocaleString()} unit="kcal" color={theme.colors.tertiary} style={styles.metricCard} />
      </View>

      <Card style={styles.aiCard}>
        <View style={styles.aiIcon}>
          <MessageCircle color={theme.colors.onPrimary} size={22} />
        </View>
        <View style={styles.aiCopy}>
          <Text style={styles.aiTitle}>AI Daily Coach</Text>
          <Text style={styles.aiText}>{todaySummary.aiInsight}</Text>
        </View>
      </Card>

      <Card style={styles.macroCard}>
        <SectionHeader title="Nutrients & Meals" actionLabel="More" />
        <View style={styles.macroGrid}>
          <MacroBar label="Protein" current={macroSummary.protein.current} goal={macroSummary.protein.goal} unit="g" />
          <MacroBar label="Carbs" current={macroSummary.carbs.current} goal={macroSummary.carbs.goal} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={macroSummary.fat.current} goal={macroSummary.fat.goal} unit="g" color={theme.colors.tertiary} />
        </View>
        <View style={styles.divider} />
        {meals.slice(0, 3).map((meal, index) => (
          <View key={meal.name}>
            <MealRow name={meal.name} summary={meal.summary} calories={meal.calories} logged={meal.logged} />
            {index < 2 ? <View style={styles.divider} /> : null}
          </View>
        ))}
      </Card>

      <View style={styles.healthGrid}>
        <HealthCard icon={<Droplets color={theme.colors.secondary} size={20} />} label="Hydration" value={`${todaySummary.hydrationCups}/${todaySummary.hydrationGoal} cups`} />
        <HealthCard icon={<Bed color="#7c3aed" size={20} />} label="Sleep" value={todaySummary.sleep} />
        <HealthCard icon={<Scale color={theme.colors.primary} size={20} />} label="Weight" value={todaySummary.currentWeight} detail={todaySummary.weightDelta} />
        <HealthCard icon={<HeartPulse color={theme.colors.tertiary} size={20} />} label="Heart Rate" value={`${todaySummary.heartRate} bpm`} />
      </View>

      <View style={styles.actions}>
        <ActionTile icon={Dumbbell} label="Log Workout" />
        <ActionTile
          icon={Camera}
          label="Scan Food"
          color={theme.colors.tertiary}
          onPress={() => rootNavigation.navigate("FoodScanner")}
        />
        <ActionTile
          icon={MessageCircle}
          label="Ask AI"
          color={theme.colors.secondary}
          onPress={() => rootNavigation.navigate("AICoachChat")}
        />
      </View>
    </AppScreen>
  );
}

function SmallSignal({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <View style={styles.signalRow}>
      <View style={styles.signalIcon}>{icon}</View>
      <View>
        <Text style={styles.signalLabel}>{label}</Text>
        <Text style={styles.signalValue}>{value}</Text>
      </View>
    </View>
  );
}

function MealRow({ name, summary, calories, logged }: { name: string; summary: string; calories: number; logged: boolean }) {
  return (
    <View style={styles.mealRow}>
      <View>
        <Text style={styles.mealName}>{name}</Text>
        <Text style={[styles.mealSummary, !logged && styles.notLogged]}>{summary}</Text>
      </View>
      <Text style={[styles.mealCalories, !logged && styles.notLogged]}>{calories} kcal</Text>
    </View>
  );
}

function HealthCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail?: string }) {
  return (
    <Card style={styles.healthCard}>
      <View style={styles.healthTop}>
        {icon}
        {detail ? <Text style={styles.healthDetail}>{detail}</Text> : null}
      </View>
      <Text style={styles.healthLabel}>{label}</Text>
      <Text style={styles.healthValue}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  heroCard: {
    gap: theme.spacing.md,
    borderRadius: theme.radii.xl
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  eyebrow: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  date: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight,
    opacity: 0.72
  },
  editAction: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  heroBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.lg
  },
  sideMetrics: {
    flex: 1,
    gap: theme.spacing.md
  },
  signalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  signalIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  signalLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  signalValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  metricGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  metricCard: {
    flex: 1
  },
  aiCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  aiIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  aiCopy: {
    flex: 1
  },
  aiTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  aiText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  macroCard: {
    gap: theme.spacing.md
  },
  macroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  mealRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  mealName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800"
  },
  mealSummary: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize
  },
  mealCalories: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  notLogged: {
    opacity: 0.45,
    fontStyle: "italic"
  },
  healthGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  healthCard: {
    minWidth: "45%",
    flex: 1,
    gap: theme.spacing.xs
  },
  healthTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  healthDetail: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  healthLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize
  },
  healthValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800"
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  }
});
