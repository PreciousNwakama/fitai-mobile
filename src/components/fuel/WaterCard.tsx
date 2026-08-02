import { Droplets, Plus } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Card } from "..";
import { EducationInfoButton } from "../education";
import { HapticService } from "../../services/HapticService";
import { getTodayWater, getWaterGoal, logWater } from "../../services/WaterService";
import { useFitAITheme } from "../../theme/ThemeProvider";

type WaterCardProps = {
  userId?: string;
  weightKg?: number;
  onChange?: () => void;
};

const quickAmounts = [250, 500, 750];

export function WaterCard({ userId, weightKg, onChange }: WaterCardProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const [waterIntake, setWaterIntake] = useState(0);
  const [waterGoal, setWaterGoal] = useState(2500);
  const [saving, setSaving] = useState(false);
  const progress = Math.min(waterIntake / Math.max(waterGoal, 1), 1);
  const animatedProgress = useSharedValue(0);

  useEffect(() => {
    let active = true;
    async function loadWaterData() {
      if (!userId) {
        return;
      }

      const [intake, goal] = await Promise.all([
        getTodayWater(userId),
        getWaterGoal(userId, weightKg)
      ]);
      if (active) {
        setWaterIntake(intake);
        setWaterGoal(goal);
      }
    }

    void loadWaterData();
    return () => {
      active = false;
    };
  }, [userId, weightKg]);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, { duration: 520 });
  }, [animatedProgress, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`
  }));

  async function handleAddWater(amountMl: number) {
    if (!userId || saving) {
      return;
    }

    setSaving(true);
    try {
      HapticService.success();
      await logWater(userId, amountMl);
      setWaterIntake((current) => current + amountMl);
      onChange?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.iconWrap, { backgroundColor: `${theme.colors.secondary}30` }]}>
            <Droplets color={theme.colors.secondary} size={22} />
          </View>
          <View>
            <View style={styles.educationLabelRow}>
              <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{t("fuel.hydration", { defaultValue: "Hydration" })}</Text>
              <EducationInfoButton term="hydration" label={t("fuel.hydration", { defaultValue: "Hydration" })} compact />
            </View>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>{waterIntake} ml</Text>
          </View>
        </View>
        <Text style={[styles.goal, { color: theme.colors.secondary }]}>{Math.round(progress * 100)}%</Text>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceContainerHigh }]}>
        <Animated.View style={[styles.progressFill, { backgroundColor: theme.colors.secondary }, fillStyle]} />
      </View>
      <Text style={[styles.caption, { color: theme.colors.onSurfaceVariant }]}>
        {t("fuel.waterRemaining", {
          remaining: Math.max(waterGoal - waterIntake, 0),
          goal: waterGoal,
          defaultValue: "{{remaining}} ml remaining of {{goal}} ml"
        })}
      </Text>

      <View style={styles.buttons}>
        {quickAmounts.map((amount) => (
          <Pressable
            accessibilityRole="button"
            key={amount}
            disabled={!userId || saving}
            onPress={() => void handleAddWater(amount)}
            style={({ pressed }) => [
              styles.quickButton,
              { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor },
              pressed && styles.pressed
            ]}
          >
            <Plus color={theme.colors.secondary} size={15} />
            <Text style={[styles.quickText, { color: theme.colors.onSurface }]}>{amount} ml</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  educationLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  iconWrap: {
    width: 44,
    height: 44,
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
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 29
  },
  goal: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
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
  caption: {
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  buttons: {
    flexDirection: "row",
    gap: 8
  },
  quickButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999
  },
  quickText: {
    fontSize: 12,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  }
});
