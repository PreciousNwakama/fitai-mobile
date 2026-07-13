import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { Card, PrimaryButton, SecondaryButton } from "..";
import type { WorkoutExerciseDetail } from "../../services/WorkoutService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { RestTimer } from "./RestTimer";
import { SetTracker } from "./SetTracker";
import { WorkoutMediaPreview } from "./WorkoutMediaPreview";

type ExerciseDetailModalProps = {
  visible: boolean;
  exercise?: WorkoutExerciseDetail;
  completedSets?: number;
  restRemaining?: number;
  onClose: () => void;
  onCompleteSet?: () => void;
};

export function ExerciseDetailModal({
  visible,
  exercise,
  completedSets = 0,
  restRemaining = 0,
  onClose,
  onCompleteSet
}: ExerciseDetailModalProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();

  if (!exercise) {
    return null;
  }

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Card style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{t("exerciseDetail.title")}</Text>
              <Text style={[styles.title, { color: theme.colors.onSurface }]}>{exercise.exercise.name}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.closeButton, { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor }]}>
              <X color={theme.colors.onSurface} size={20} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <WorkoutMediaPreview title={exercise.exercise.name} label={t("workouts.animatedFormPlaceholder", { defaultValue: "Animated form placeholder" })} />

            <View style={styles.badges}>
              {exercise.exercise.muscle_group.map((muscle) => (
                <View key={muscle} style={[styles.badge, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
                  <Text style={[styles.badgeText, { color: theme.colors.onSurfaceVariant }]}>{muscle.replace(/_/g, " ")}</Text>
                </View>
              ))}
            </View>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.min((completedSets / exercise.sets) * 100, 100)}%`, backgroundColor: theme.colors.primary }]} />
            </View>

            <View style={styles.stats}>
              <Stat label={t("exerciseDetail.sets")} value={`${exercise.sets}`} />
              <Stat label={t("exerciseDetail.reps")} value={`${exercise.reps}`} />
              <Stat label={t("exerciseDetail.rest")} value={`${exercise.rest_seconds}s`} />
              <Stat label={t("exerciseDetail.lvl")} value={exercise.exercise.equipment} />
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>{t("exerciseDetail.howToDo")}</Text>
              <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t("workouts.instructionOne", { defaultValue: "1. Set your position and brace your core." })}</Text>
              <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t("workouts.instructionTwo", { defaultValue: "2. Move with control through the full range." })}</Text>
              <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t("workouts.instructionThree", { defaultValue: "3. Keep breathing steady and stop if pain appears." })}</Text>
              <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{exercise.exercise.instructions}</Text>
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>{t("exerciseDetail.alsoWorks")}</Text>
              <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{exercise.exercise.muscle_group.join(", ").replace(/_/g, " ")}</Text>
            </View>

            <SetTracker total={exercise.sets} completed={completedSets} />

            {restRemaining > 0 ? (
              <View style={[styles.timerPanel, { backgroundColor: theme.colors.surfaceContainerLow }]}>
                <RestTimer remaining={restRemaining} total={exercise.rest_seconds} />
                <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{t("workouts.restUnlocks", { defaultValue: "Rest now. The next set unlocks when the timer ends." })}</Text>
              </View>
            ) : null}

            {onCompleteSet ? (
              <PrimaryButton disabled={completedSets >= exercise.sets || restRemaining > 0} onPress={onCompleteSet}>
                {t("exerciseDetail.completeSet")}
              </PrimaryButton>
            ) : null}
            <SecondaryButton onPress={onClose}>{t("common.close")}</SecondaryButton>
          </ScrollView>
        </Card>
      </View>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={[styles.stat, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
      <Text style={[styles.statLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text numberOfLines={1} style={[styles.statValue, { color: theme.colors.onSurface }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.52)"
  },
  sheet: {
    maxHeight: "92%",
    borderRadius: 30,
    gap: 14
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14
  },
  closeButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  },
  content: {
    gap: 16,
    paddingBottom: 16
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  badges: {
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
  progressTrack: {
    height: 10,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  progressFill: {
    height: "100%",
    borderRadius: 999
  },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  stat: {
    flexGrow: 1,
    flexBasis: "45%",
    gap: 4,
    padding: 12,
    borderWidth: 1,
    borderRadius: 16
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statValue: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 20,
    textTransform: "capitalize"
  },
  section: {
    gap: 6
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  body: {
    fontSize: 14,
    lineHeight: 20
  },
  timerPanel: {
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 22
  }
});
