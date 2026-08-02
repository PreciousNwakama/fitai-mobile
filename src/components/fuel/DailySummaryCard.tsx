import { Flame } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { Card } from "..";
import { EducationInfoButton } from "../education";
import { useFitAITheme } from "../../theme/ThemeProvider";

type DailySummaryCardProps = {
  calories: number;
  calorieGoal: number;
  protein: number;
  proteinGoal: number;
  carbs: number;
  carbsGoal: number;
  fat: number;
  fatGoal: number;
  loading?: boolean;
};

export function DailySummaryCard({
  calories,
  calorieGoal,
  protein,
  proteinGoal,
  carbs,
  carbsGoal,
  fat,
  fatGoal,
  loading
}: DailySummaryCardProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const progress = Math.min(calories / Math.max(calorieGoal, 1), 1);
  const remaining = calorieGoal - calories;
  const animatedProgress = useSharedValue(0);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, { duration: 520 });
  }, [animatedProgress, progress]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`
  }));

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.iconWrap, { backgroundColor: theme.colors.primary }]}>
            <Flame color={theme.colors.onPrimary} size={20} />
          </View>
          <View>
            <View style={styles.educationLabelRow}>
              <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{t("fuel.calorieIntake")}</Text>
              <EducationInfoButton term="calories" label={t("fuel.calorieIntake")} compact />
            </View>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>
              {calories.toLocaleString()} <Text style={[styles.titleMuted, { color: theme.colors.onSurfaceVariant }]}>/ {calorieGoal.toLocaleString()} {t("fuel.kcal")}</Text>
            </Text>
          </View>
        </View>
        <View style={[styles.badge, { backgroundColor: remaining >= 0 ? `${theme.colors.primary}22` : `${theme.colors.error}22` }]}>
          <Text style={[styles.badgeText, { color: remaining >= 0 ? theme.colors.primary : theme.colors.error }]}>
            {loading ? t("common.syncing", { defaultValue: "Syncing" }) : remaining >= 0 ? t("fuel.left", { count: remaining, defaultValue: "{{count}} left" }) : t("fuel.over", { count: Math.abs(remaining), defaultValue: "{{count}} over" })}
          </Text>
        </View>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceContainerHigh }]}>
        <Animated.View style={[styles.progressFill, { backgroundColor: theme.colors.primary }, progressStyle]} />
      </View>

      <View style={styles.macros}>
        <MacroLine label={t("fuel.protein")} current={protein} goal={proteinGoal} color={theme.colors.primary} term="protein" />
        <MacroLine label={t("fuel.carbs")} current={carbs} goal={carbsGoal} color={theme.colors.secondary} term="carbs" />
        <MacroLine label={t("fuel.fat")} current={fat} goal={fatGoal} color={theme.colors.tertiary} term="fat" />
      </View>
    </Card>
  );
}

function MacroLine({ label, current, goal, color, term }: { label: string; current: number; goal: number; color: string; term: "protein" | "carbs" | "fat" }) {
  const { theme } = useFitAITheme();
  const percentage = Math.min(current / Math.max(goal, 1), 1);

  return (
    <View style={styles.macro}>
      <View style={styles.macroHeader}>
        <View style={styles.educationLabelRow}>
          <Text style={[styles.macroLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
          <EducationInfoButton term={term} label={label} compact />
        </View>
        <Text style={[styles.macroValue, { color: theme.colors.onSurface }]}>{Math.round(current)}g / {Math.round(goal)}g</Text>
      </View>
      <View style={[styles.macroTrack, { backgroundColor: theme.colors.surfaceContainerHigh }]}>
        <View style={[styles.macroFill, { width: `${percentage * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12
  },
  titleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    gap: 12
  },
  educationLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  label: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  titleMuted: {
    fontSize: 14,
    fontWeight: "800"
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  progressTrack: {
    height: 8,
    overflow: "hidden",
    borderRadius: 999
  },
  progressFill: {
    height: "100%",
    borderRadius: 999
  },
  macros: {
    gap: 10
  },
  macro: {
    gap: 5
  },
  macroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  macroLabel: {
    fontSize: 12,
    fontWeight: "800"
  },
  macroValue: {
    fontSize: 12,
    fontWeight: "900"
  },
  macroTrack: {
    height: 4,
    overflow: "hidden",
    borderRadius: 999
  },
  macroFill: {
    height: "100%",
    borderRadius: 999
  }
});
