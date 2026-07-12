import { Clock3, Dumbbell, Flame, Play } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle } from "react-native-reanimated";

import { Card, PrimaryButton } from "..";
import { HapticService } from "../../services/HapticService";
import { getGoalLabel, type WorkoutDetails } from "../../services/WorkoutService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { WorkoutMediaPreview } from "./WorkoutMediaPreview";

type WorkoutOfTheDayProps = {
  workout: WorkoutDetails;
  scrollY?: { value: number };
  onView: () => void;
  onStart: () => void;
};

export function WorkoutOfTheDay({ workout, scrollY, onView, onStart }: WorkoutOfTheDayProps) {
  const { theme } = useFitAITheme();
  const parallaxStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { rotateX: scrollY ? `${interpolate(scrollY.value, [0, 180], [0, -2])}deg` : "0deg" },
      { translateY: scrollY ? interpolate(scrollY.value, [0, 220], [0, -8]) : 0 }
    ]
  }));

  return (
    <Animated.View style={parallaxStyle}>
      <Card style={styles.card}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            HapticService.impactLight();
            onView();
          }}
          style={styles.pressArea}
        >
          <WorkoutMediaPreview title={workout.name} label="Workout of the day" />
          <View style={styles.copy}>
            <Text style={[styles.goal, { color: theme.colors.primary }]}>{getGoalLabel(workout.goal)}</Text>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>{workout.name}</Text>
            <View style={styles.stats}>
              <Stat icon={<Clock3 color={theme.colors.secondary} size={16} />} label={`${workout.duration} min`} />
              <Stat icon={<Flame color="#f97316" size={16} />} label={workout.difficulty} />
              <Stat icon={<Dumbbell color={theme.colors.tertiary} size={16} />} label={`${workout.exercises.length} exercises`} />
            </View>
          </View>
        </Pressable>
        <PrimaryButton onPress={onStart}>
          <View style={styles.buttonInner}>
            <Play color={theme.colors.onPrimary} size={18} />
            <Text style={[styles.buttonText, { color: theme.colors.onPrimary }]}>Start Now</Text>
          </View>
        </PrimaryButton>
      </Card>
    </Animated.View>
  );
}

function Stat({ icon, label }: { icon: ReactNode; label: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={[styles.stat, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
      {icon}
      <Text style={[styles.statText, { color: theme.colors.onSurface }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
    borderRadius: 28
  },
  pressArea: {
    gap: 16
  },
  copy: {
    gap: 8
  },
  goal: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  stat: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 999
  },
  statText: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "capitalize"
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  }
});
