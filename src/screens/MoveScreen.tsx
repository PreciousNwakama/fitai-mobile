import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { CheckCircle2, Clock3, Dumbbell, Flame, Play, Repeat2, Timer } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ActionTile, AppScreen, Card, ListRow, MetricCard, SectionHeader, TopBar } from "../components";
import { todaySummary, workoutRoutines } from "../data/mockHealth";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

export function MoveScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const featuredRoutine = workoutRoutines[0];

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.heroIcon}>
            <Dumbbell color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Move & Workouts</Text>
            <Text style={styles.title}>Today&apos;s training plan</Text>
            <Text style={styles.subtitle}>Mock routines are grouped by your fitness goal and ready for logging later.</Text>
          </View>
        </View>
        <View style={styles.metricGrid}>
          <MetricCard icon={Clock3} label="Active" value={`${todaySummary.activeMinutes}`} unit="min" color={theme.colors.secondary} style={styles.metricCard} />
          <MetricCard icon={Flame} label="Burned" value={`${todaySummary.caloriesBurned}`} unit="kcal" color="#f97316" style={styles.metricCard} />
        </View>
      </Card>

      <View style={styles.actions}>
        <ActionTile icon={Play} label="Start" />
        <ActionTile icon={Timer} label="Timer" color={theme.colors.secondary} />
        <ActionTile icon={Repeat2} label="Routines" color={theme.colors.tertiary} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Featured Routine" actionLabel={featuredRoutine.duration} />
        <Card style={styles.routineCard}>
          <View style={styles.routineHeader}>
            <View>
              <Text style={styles.routineGoal}>{featuredRoutine.goal}</Text>
              <Text style={styles.routineTitle}>{featuredRoutine.title}</Text>
            </View>
            <View style={styles.intensityPill}>
              <Text style={styles.intensityText}>{featuredRoutine.intensity}</Text>
            </View>
          </View>
          {featuredRoutine.exercises.map((exercise, index) => (
            <View key={exercise.name}>
              <ExerciseRow
                name={exercise.name}
                prescription={exercise.prescription}
                rest={exercise.rest}
                completed={index === 0}
              />
              {index < featuredRoutine.exercises.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
            <Play color={theme.colors.onPrimary} size={20} />
            <Text style={styles.startButtonText}>Start Workout</Text>
          </Pressable>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Goal-Based Routines" />
        {workoutRoutines.map((routine) => (
          <Card key={routine.title} style={styles.routineSummary}>
            <View style={styles.routineSummaryTop}>
              <View>
                <Text style={styles.routineGoal}>{routine.goal}</Text>
                <Text style={styles.routineTitle}>{routine.title}</Text>
              </View>
              <Text style={styles.duration}>{routine.duration}</Text>
            </View>
            <Text style={styles.routineMeta}>
              {routine.exercises.length} exercises · {routine.intensity} intensity
            </Text>
          </Card>
        ))}
      </View>
    </AppScreen>
  );
}

function ExerciseRow({
  name,
  prescription,
  rest,
  completed
}: {
  name: string;
  prescription: string;
  rest: string;
  completed: boolean;
}) {
  return (
    <ListRow
      icon={completed ? CheckCircle2 : Dumbbell}
      title={name}
      subtitle={`${prescription} · Rest ${rest}`}
      value={completed ? "Done" : "Next"}
      color={completed ? theme.colors.primary : theme.colors.secondary}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  heroIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary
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
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  metricGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  metricCard: {
    flex: 1
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  section: {
    gap: theme.spacing.md
  },
  routineCard: {
    gap: theme.spacing.md
  },
  routineHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  routineGoal: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  routineTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  intensityPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  intensityText: {
    color: theme.colors.onPrimaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  startButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary
  },
  startButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  routineSummary: {
    gap: theme.spacing.sm
  },
  routineSummaryTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  duration: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  routineMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  }
});
