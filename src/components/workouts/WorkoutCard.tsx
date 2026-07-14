import { Clock3, Dumbbell, Eye, Flame, Play, Star } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { Card, PrimaryButton, SecondaryButton } from "..";
import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import type { WorkoutDetails } from "../../services/WorkoutService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";
import { localizeDifficulty, localizeEquipment, localizeExerciseName, localizeMuscle, localizeWorkoutGoal, localizeWorkoutName } from "../../utils/workoutLocalization";
import { WorkoutMediaPreview } from "./WorkoutMediaPreview";

type WorkoutCardProps = {
  workout: WorkoutDetails;
  index?: number;
  favorite?: boolean;
  completedToday?: boolean;
  onToggleFavorite: () => void;
  onView: () => void;
  onStart: () => void;
};

export function WorkoutCard({
  workout,
  index = 0,
  favorite,
  completedToday,
  onToggleFavorite,
  onView,
  onStart
}: WorkoutCardProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useFitAITheme();
  const entrance = useSharedValue(0);
  const pressed = useSharedValue(0);
  const primaryExercise = workout.exercises[0]?.exercise;
  const muscles = Array.from(new Set(workout.exercises.flatMap((entry) => entry.exercise.muscle_group))).slice(0, 3);
  const equipment = Array.from(new Set(workout.exercises.map((entry) => entry.exercise.equipment))).slice(0, 2);
  const workoutName = localizeWorkoutName(i18n.language, workout.id, workout.name);

  useEffect(() => {
    entrance.value = withDelay(index * 70, withTiming(1, { duration: 280 }));
  }, [entrance, index]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [
      { translateY: withSpring(entrance.value ? 0 : 24, animationSprings.gentle) },
      { perspective: 900 },
      { rotateX: `${pressed.value * -1.8}deg` },
      { translateY: pressed.value * -4 },
      { scale: 1 + pressed.value * 0.012 }
    ]
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Card style={styles.card}>
        <Pressable
          accessibilityRole="button"
          onPress={onView}
          onPressIn={() => {
            pressed.value = withSpring(1, animationSprings.press);
            HapticService.impactLight();
          }}
          onPressOut={() => {
            pressed.value = withSpring(0, animationSprings.press);
          }}
          style={styles.pressArea}
        >
          <View style={styles.mediaWrap}>
            <WorkoutMediaPreview title={workoutName} label={primaryExercise ? localizeExerciseName(i18n.language, primaryExercise.id, primaryExercise.name) : t("workouts.preview", { defaultValue: "Workout preview" })} compact />
            {completedToday ? (
              <View style={[styles.completedBadge, { backgroundColor: theme.colors.primary }]}>
                <Text style={[styles.completedText, { color: "#ffffff" }]}>{t("workouts.doneToday", { defaultValue: "Done today" })}</Text>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={favorite ? t("modal.removeFavorite") : t("modal.saveFavorite")}
              onPress={(event) => {
                event.stopPropagation();
                HapticService.selection();
                SoundService.play("tap");
                onToggleFavorite();
              }}
              style={[styles.favoriteButton, { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor }]}
            >
              <Star color={favorite ? theme.colors.tertiary : theme.colors.onSurface} fill={favorite ? theme.colors.tertiary : "transparent"} size={20} />
            </Pressable>
          </View>

          <View style={styles.copy}>
            <Text style={[styles.goal, { color: theme.colors.primary }]}>{localizeWorkoutGoal(i18n.language, workout.goal)}</Text>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>{workoutName}</Text>
            <View style={styles.metaRow}>
              <Meta icon={<Clock3 color={theme.colors.secondary} size={15} />} text={`${workout.duration} ${t("move.min")}`} />
              <Meta icon={<Flame color="#f97316" size={15} />} text={localizeDifficulty(i18n.language, workout.difficulty)} />
              <Meta icon={<Dumbbell color={theme.colors.tertiary} size={15} />} text={t("workouts.moveCount", { count: workout.exercises.length, defaultValue: "{{count}} moves" })} />
            </View>
            <View style={styles.badgeRow}>
              {[...muscles, ...equipment].slice(0, 5).map((badge) => (
                <View key={badge} style={[styles.badge, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
                  <Text style={[styles.badgeText, { color: theme.colors.onSurfaceVariant }]}>
                    {equipment.includes(badge) ? localizeEquipment(i18n.language, badge) : localizeMuscle(i18n.language, badge)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </Pressable>

        <View style={styles.actions}>
          <SecondaryButton onPress={onView} style={styles.actionButton}>
            <View style={styles.buttonInner}>
              <Eye color={theme.colors.primary} size={17} />
              <Text style={[styles.secondaryButtonText, { color: theme.colors.primary }]}>{t("move.view")}</Text>
            </View>
          </SecondaryButton>
          <PrimaryButton onPress={onStart} style={styles.actionButton}>
            <View style={styles.buttonInner}>
              <Play color="#ffffff" size={17} />
              <Text style={[styles.primaryButtonText, { color: "#ffffff" }]}>{t("move.start")}</Text>
            </View>
          </PrimaryButton>
        </View>
      </Card>
    </Animated.View>
  );
}

function Meta({ icon, text }: { icon: ReactNode; text: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={styles.meta}>
      {icon}
      <Text style={[styles.metaText, { color: theme.colors.onSurfaceVariant }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16
  },
  pressArea: {
    gap: 14
  },
  mediaWrap: {
    position: "relative"
  },
  completedBadge: {
    position: "absolute",
    left: 12,
    top: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999
  },
  completedText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  favoriteButton: {
    position: "absolute",
    right: 12,
    top: 12,
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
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
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  metaText: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17,
    textTransform: "capitalize"
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 999
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "capitalize"
  },
  actions: {
    flexDirection: "row",
    gap: 10
  },
  actionButton: {
    flex: 1
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  }
});
