import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import { Bot, Zap } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue
} from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { AnimatedProgressRing, GlassCard, GradientButton } from "../design-system";
import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import type { TodayData } from "../../services/TodayService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

export function GlassStepCard({
  today,
  progress,
  loading,
  scrollY
}: {
  today?: TodayData;
  progress: number;
  loading: boolean;
  scrollY: SharedValue<number>;
}) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();

  return (
    <ParallaxGlassCard scrollY={scrollY} index={0} style={styles.stepCard}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{t("today.stepProgress", { defaultValue: "Step Progress" })}</Text>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t("today.dailyMovement", { defaultValue: "Daily movement" })}</Text>
        </View>
        <Text style={[styles.sourcePill, { color: theme.colors.primary, backgroundColor: theme.colors.primaryFixed }]}>
          {loading ? t("common.syncing") : formatStepSource(today?.source)}
        </Text>
      </View>

      <View style={styles.stepBody}>
        <AnimatedProgressRing
          size={174}
          strokeWidth={14}
          progress={progress}
          value={today ? today.steps.toLocaleString() : "--"}
          label={today ? t("today.ofGoal", { goal: today.stepGoal.toLocaleString(), defaultValue: "of {{goal}}" }) : t("today.stepsUnit")}
        />
        <View style={styles.stepCopy}>
          <Text style={[styles.stepHeadline, { color: theme.colors.onSurface }]}>{getStepHeadline(t, progress)}</Text>
          <Text style={[styles.bodyText, { color: theme.colors.onSurfaceVariant }]}>
            {today
              ? t("today.stepsRemaining", { steps: Math.max(today.stepGoal - today.steps, 0).toLocaleString(), defaultValue: "{{steps}} steps remaining for today's goal." })
              : t("today.loadingMovement", { defaultValue: "Loading your movement summary." })}
          </Text>
        </View>
      </View>
    </ParallaxGlassCard>
  );
}

export function GlassStatsRow({
  stats,
  scrollY
}: {
  stats: Array<{ icon: LucideIcon; label: string; value: string; unit: string; color: string }>;
  scrollY: SharedValue<number>;
}) {
  return (
    <View style={styles.statsRow}>
      {stats.map((stat, index) => (
        <StaggeredGlassCard key={stat.label} index={index} scrollY={scrollY} style={styles.statCard}>
          <StatCard {...stat} />
        </StaggeredGlassCard>
      ))}
    </View>
  );
}

export function GlassNetEnergyCard({ today, color, scrollY }: { today?: TodayData; color: string; scrollY: SharedValue<number> }) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1600 }), -1, true);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    borderColor: color,
    shadowColor: color,
    shadowOpacity: interpolate(pulse.value, [0, 1], [0.08, 0.22]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.012]) }]
  }));

  return (
    <Animated.View style={pulseStyle}>
      <ParallaxGlassCard scrollY={scrollY} index={4} style={[styles.netCard, { borderColor: color }]}>
        <View style={styles.netHeader}>
          <View style={[styles.netIcon, { backgroundColor: `${color}22` }]}>
            <Zap color={color} size={22} />
          </View>
          <View style={styles.netCopy}>
            <Text style={[styles.eyebrow, { color }]}>{t("today.netEnergy")}</Text>
            <Text style={[styles.bodyText, { color: theme.colors.onSurfaceVariant }]}>
              {today
                ? t("today.energyEquation", { consumed: today.caloriesConsumed.toLocaleString(), burned: today.caloriesBurned.toLocaleString(), defaultValue: "{{consumed}} consumed - {{burned}} burned" })
                : t("today.energyEquationEmpty", { defaultValue: "Calories consumed - calories burned" })}
            </Text>
          </View>
          <Text style={[styles.netValue, { color }]}>{today ? formatSigned(today.netEnergy) : "--"}</Text>
        </View>
        <Text style={[styles.bodyText, { color: theme.colors.onSurfaceVariant }]}>{getNetEnergyLabel(t, today?.netEnergyStatus)}</Text>
      </ParallaxGlassCard>
    </Animated.View>
  );
}

export function GlassQuickActions({
  onLogMeal,
  onStartWorkout,
  scrollY
}: {
  onLogMeal: () => void;
  onStartWorkout: () => void;
  scrollY: SharedValue<number>;
}) {
  const { t } = useTranslation();
  return (
    <ParallaxGlassCard scrollY={scrollY} index={5} style={styles.quickCard}>
      <View style={styles.quickActions}>
        <GradientButton variant="primary" onPress={onLogMeal} style={styles.quickButton}>
          {t("actions.logMeal")}
        </GradientButton>
        <GradientButton variant="vitality" onPress={onStartWorkout} style={styles.quickButton}>
          {t("actions.startWorkout")}
        </GradientButton>
      </View>
    </ParallaxGlassCard>
  );
}

export function GlassInsightCard({ insight, meals, scrollY }: { insight?: string; meals?: number; scrollY: SharedValue<number> }) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const shimmer = useSharedValue(0);
  const fade = useSharedValue(0);

  useEffect(() => {
    fade.value = withTiming(1, { duration: 480 });
    shimmer.value = withRepeat(withTiming(1, { duration: 2200 }), -1, false);
  }, [fade, shimmer]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: interpolate(fade.value, [0, 1], [12, 0]) }]
  }));
  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shimmer.value, [0, 1], [-220, 320]) }]
  }));

  return (
    <ParallaxGlassCard scrollY={scrollY} index={6} style={styles.insightCard}>
      <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
        <LinearGradient colors={["transparent", "rgba(255,255,255,0.45)", "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.shimmer} />
      </Animated.View>
      <Animated.View style={[styles.insightContent, fadeStyle]}>
        <View style={[styles.aiIcon, { backgroundColor: theme.colors.primary }]}>
          <Bot color={theme.colors.onPrimary} size={22} />
        </View>
        <View style={styles.insightCopy}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t("today.aiDailyInsight")}</Text>
            {typeof meals === "number" ? <Text style={[styles.miniPill, { color: theme.colors.primary }]}>{t("today.mealCount", { count: meals, defaultValue: "{{count}} meals" })}</Text> : null}
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.onSurfaceVariant }]}>{insight ?? t("today.loadingInsight")}</Text>
        </View>
      </Animated.View>
    </ParallaxGlassCard>
  );
}

export function GlassManualStepsCard({
  children,
  scrollY
}: {
  children: ReactNode;
  scrollY: SharedValue<number>;
}) {
  return (
    <ParallaxGlassCard scrollY={scrollY} index={1} style={styles.manualCard}>
      {children}
    </ParallaxGlassCard>
  );
}

export function ParallaxGlassCard({
  children,
  scrollY,
  index,
  style
}: {
  children: ReactNode;
  scrollY: SharedValue<number>;
  index: number;
  style?: StyleProp<ViewStyle>;
}) {
  const press = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => {
    const offset = index * 120;
    const rotateX = interpolate(scrollY.value, [offset - 260, offset, offset + 260], [4, 0, -3], Extrapolation.CLAMP);
    const translateY = interpolate(scrollY.value, [offset - 260, offset, offset + 260], [10, 0, -8], Extrapolation.CLAMP);

    return {
      transform: [
        { perspective: 900 },
        { rotateX: `${rotateX}deg` },
        { translateY: translateY + interpolate(press.value, [0, 1], [0, 2]) },
        { scale: interpolate(press.value, [0, 1], [1, 0.985]) }
      ]
    };
  });

  return (
    <Pressable
      accessibilityRole="button"
      onPressIn={() => {
        press.value = withSpring(1, animationSprings.press);
        HapticService.impactLight();
        SoundService.play("tap");
      }}
      onPressOut={() => {
        press.value = withSpring(0, animationSprings.press);
      }}
    >
      <Animated.View style={animatedStyle}>
        <GlassCard style={style}>{children}</GlassCard>
      </Animated.View>
    </Pressable>
  );
}

function StaggeredGlassCard({
  children,
  index,
  scrollY,
  style
}: {
  children: ReactNode;
  index: number;
  scrollY: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
}) {
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(index * 100, withSpring(1, animationSprings.gentle));
  }, [enter, index]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: interpolate(enter.value, [0, 1], [20, 0]) }]
  }));

  return (
    <Animated.View style={[styles.statWrap, animatedStyle]}>
      <ParallaxGlassCard scrollY={scrollY} index={index + 2} style={style}>
        {children}
      </ParallaxGlassCard>
    </Animated.View>
  );
}

function StatCard({ icon: Icon, label, value, unit, color }: { icon: LucideIcon; label: string; value: string; unit: string; color: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={styles.statContent}>
      <View style={[styles.statIcon, { backgroundColor: `${color}20` }]}>
        <Icon color={color} size={18} />
      </View>
      <Text style={[styles.statLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text style={[styles.statValue, { color: theme.colors.onSurface }]}>{value}</Text>
      <Text style={[styles.statUnit, { color: theme.colors.onSurfaceVariant }]}>{unit}</Text>
    </View>
  );
}

function getStepHeadline(t: ReturnType<typeof useTranslation>["t"], progress: number) {
  if (progress >= 1) {
    return t("today.goalComplete", { defaultValue: "Goal complete" });
  }
  if (progress >= 0.75) {
    return t("today.almostThere", { defaultValue: "Almost there" });
  }
  if (progress >= 0.4) {
    return t("today.goodMomentum", { defaultValue: "Good momentum" });
  }
  return t("today.startSteady", { defaultValue: "Start steady" });
}

function getNetEnergyLabel(t: ReturnType<typeof useTranslation>["t"], status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return t("today.deficitRange", { defaultValue: "Deficit range. Useful for fat-loss days if protein stays high." });
  }
  if (status === "surplus") {
    return t("today.surplusRange", { defaultValue: "Surplus range. Helpful for muscle gain, but keep it intentional." });
  }
  return t("today.balancedRange", { defaultValue: "Balanced range. You are close to even for the day." });
}

function formatSigned(value: number) {
  return `${value > 0 ? "+" : ""}${value.toLocaleString()} kcal`;
}

function formatStepSource(source?: TodayData["source"]) {
  if (source === "healthkit") {
    return "HealthKit";
  }
  if (source === "healthconnect") {
    return "Health Connect";
  }
  return "Manual";
}

const styles = StyleSheet.create({
  stepCard: {
    borderRadius: 28
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  sourcePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  stepBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    marginTop: 20
  },
  stepCopy: {
    flex: 1,
    minWidth: 0,
    gap: 8
  },
  stepHeadline: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 22
  },
  statsRow: {
    flexDirection: "row",
    gap: 10
  },
  statWrap: {
    flex: 1
  },
  statCard: {
    minHeight: 142,
    borderRadius: 24
  },
  statContent: {
    gap: 7
  },
  statIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statValue: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  statUnit: {
    fontSize: 12,
    fontWeight: "700"
  },
  netCard: {
    borderWidth: 1.5,
    borderRadius: 26
  },
  netHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  netIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16
  },
  netCopy: {
    flex: 1,
    minWidth: 0
  },
  netValue: {
    maxWidth: 112,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22,
    textAlign: "right"
  },
  quickCard: {
    borderRadius: 26
  },
  quickActions: {
    flexDirection: "row",
    gap: 12
  },
  quickButton: {
    flex: 1
  },
  insightCard: {
    overflow: "hidden",
    borderRadius: 26
  },
  insightContent: {
    flexDirection: "row",
    gap: 14
  },
  aiIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22
  },
  insightCopy: {
    flex: 1,
    minWidth: 0,
    gap: 8
  },
  miniPill: {
    fontSize: 12,
    fontWeight: "900"
  },
  shimmer: {
    width: 120,
    height: "100%"
  },
  manualCard: {
    borderRadius: 24
  }
});
