import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Flame, Footprints, Menu, Timer, Utensils, Bike, Dumbbell } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { GlassInput, GradientButton } from "../components";
import {
  GlassInsightCard,
  GlassManualStepsCard,
  GlassNetEnergyCard,
  GlassQuickActions,
  GlassStatsRow,
  GlassStepCard,
  ParallaxGlassCard
} from "../components/today/GlassTodayCards";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { handleManualEntry } from "../services/HealthService";
import { loadTodayData, type TodayData } from "../services/TodayService";
import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

export function TodayScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme: activeTheme } = useFitAITheme();
  const { user } = useAuth();
  const { profile } = useProfile();
  const scrollY = useSharedValue(0);
  const [today, setToday] = useState<TodayData | undefined>();
  const [loading, setLoading] = useState(true);
  const [savingManualSteps, setSavingManualSteps] = useState(false);
  const [manualSteps, setManualSteps] = useState("");
  const [error, setError] = useState<string | undefined>();

  const refreshToday = useCallback(async () => {
    setLoading(true);
    setError(undefined);

    try {
      const nextToday = await loadTodayData({
        userId: user?.id,
        email: user?.email,
        profile
      });

      setToday(nextToday);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load today's dashboard.");
    } finally {
      setLoading(false);
    }
  }, [profile, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshToday();
      return undefined;
    }, [refreshToday])
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    }
  });
  const stepProgress = today ? today.steps / today.stepGoal : 0;
  const netEnergyColor = today ? getNetEnergyColor(today.netEnergyStatus, activeTheme.colors.primary, activeTheme.colors.error) : activeTheme.colors.primary;
  const canSaveManualSteps = Number.parseInt(manualSteps, 10) >= 0 && !savingManualSteps;

  async function handleSaveManualSteps() {
    if (!canSaveManualSteps) {
      return;
    }

    setSavingManualSteps(true);
    setError(undefined);

    try {
      await handleManualEntry(Number.parseInt(manualSteps, 10), user?.id);
      setManualSteps("");
      await refreshToday();
    } catch (manualError) {
      setError(manualError instanceof Error ? manualError.message : "Could not save manual steps.");
    } finally {
      setSavingManualSteps(false);
    }
  }

  const stats = [
    {
      icon: Flame,
      label: "Burned",
      value: today ? `${today.caloriesBurned}` : "--",
      unit: "kcal",
      color: "#f97316"
    },
    {
      icon: Footprints,
      label: "Distance",
      value: today ? `${today.distanceKm}` : "--",
      unit: "km",
      color: activeTheme.colors.secondary
    },
    {
      icon: Timer,
      label: "Active",
      value: today ? `${today.activeMinutes}` : "--",
      unit: "min",
      color: activeTheme.colors.tertiary
    }
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: activeTheme.colors.background }]}>
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
      >
        <View style={styles.topBar}>
          <View style={styles.greetingCopy}>
            <Text style={[styles.greeting, { color: activeTheme.colors.onSurface }]}>
              {today ? `${today.greeting}, ${firstName(today.profileName)}!` : "Good Morning!"}
            </Text>
            <Text style={[styles.date, { color: activeTheme.colors.onSurfaceVariant }]}>{today?.dateLabel ?? "Loading today"}</Text>
          </View>
          <View style={styles.topActions}>
            {loading ? <ActivityIndicator color={activeTheme.colors.primary} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile and more"
              onPress={() => rootNavigation.navigate("ProfileMore")}
              style={[styles.menuButton, { backgroundColor: activeTheme.colors.surfaceContainerLow }]}
            >
              <Menu color={activeTheme.colors.primary} size={22} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => rootNavigation.navigate("ProfileMore")}
              style={[styles.avatar, { backgroundColor: activeTheme.colors.primary }]}
            >
              <Text style={[styles.avatarText, { color: activeTheme.colors.onPrimary }]}>{today?.avatarInitial ?? "F"}</Text>
            </Pressable>
          </View>
        </View>

        {error ? (
          <ParallaxGlassCard scrollY={scrollY} index={0} style={styles.errorCard}>
            <Text style={[styles.statusTitle, { color: activeTheme.colors.error }]}>Dashboard sync issue</Text>
            <Text style={[styles.statusText, { color: activeTheme.colors.onSurfaceVariant }]}>{error}</Text>
          </ParallaxGlassCard>
        ) : null}

        <GlassStepCard today={today} progress={stepProgress} loading={loading} scrollY={scrollY} />

        <GlassManualStepsCard scrollY={scrollY}>
          <View style={styles.manualCopy}>
            <Text style={[styles.eyebrow, { color: activeTheme.colors.primary }]}>Manual fallback</Text>
            <Text style={[styles.manualTitle, { color: activeTheme.colors.onSurface }]}>Enter steps manually</Text>
            <Text style={[styles.statusText, { color: activeTheme.colors.onSurfaceVariant }]}>
              Use this when HealthKit or Health Connect is unavailable or permission is denied.
            </Text>
          </View>
          <View style={styles.manualRow}>
            <View style={styles.manualInputWrap}>
              <GlassInput
                keyboardType="number-pad"
                placeholder="Steps"
                value={manualSteps}
                onChangeText={(value) => setManualSteps(value.replace(/[^0-9]/g, ""))}
                style={styles.manualInput}
              />
            </View>
            <GradientButton disabled={!canSaveManualSteps} onPress={handleSaveManualSteps} style={styles.saveButton}>
              {savingManualSteps ? "Saving..." : "Save"}
            </GradientButton>
          </View>
        </GlassManualStepsCard>

        <GlassStatsRow stats={stats} scrollY={scrollY} />

        <GlassNetEnergyCard today={today} color={netEnergyColor} scrollY={scrollY} />

        <GlassQuickActions
          scrollY={scrollY}
          onLogMeal={() => rootNavigation.navigate("Main", { screen: "Fuel" })}
          onStartWorkout={() => rootNavigation.navigate("Main", { screen: "Move" })}
        />

        <GlassInsightCard insight={today?.insight} meals={today?.foodLogs.length} scrollY={scrollY} />

        <ParallaxGlassCard scrollY={scrollY} index={7} style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Text style={[styles.summaryTitle, { color: activeTheme.colors.onSurface }]}>Today's Inputs</Text>
            <Text style={[styles.summaryPill, { color: activeTheme.colors.primary }]}>{today ? `${today.workouts.length} workouts` : "Syncing"}</Text>
          </View>
          <View style={styles.inputRow}>
            <InputStat icon={<Utensils color={activeTheme.colors.primary} size={18} />} label="Food logs" value={`${today?.foodLogs.length ?? 0}`} />
            <InputStat icon={<Bike color={activeTheme.colors.secondary} size={18} />} label="Workouts" value={`${today?.workouts.length ?? 0}`} />
            <InputStat icon={<Dumbbell color={activeTheme.colors.tertiary} size={18} />} label="Protein" value={`${today?.macros.protein.current ?? 0}g`} />
          </View>
        </ParallaxGlassCard>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

function InputStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const { theme: activeTheme } = useFitAITheme();

  return (
    <View style={[styles.inputStat, { backgroundColor: activeTheme.colors.surfaceContainerLow }]}>
      {icon}
      <Text style={[styles.inputLabel, { color: activeTheme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text style={[styles.inputValue, { color: activeTheme.colors.onSurface }]}>{value}</Text>
    </View>
  );
}

function firstName(name: string) {
  return name.split(" ")[0] || name;
}

function getNetEnergyColor(status: TodayData["netEnergyStatus"], primary: string, error: string) {
  if (status === "deficit") {
    return primary;
  }
  if (status === "surplus") {
    return error;
  }
  return "#d97706";
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  scrollContent: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 128
  },
  topBar: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  greetingCopy: {
    flex: 1,
    minWidth: 0
  },
  greeting: {
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  date: {
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  menuButton: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  avatar: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  avatarText: {
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900"
  },
  errorCard: {
    gap: theme.spacing.xs,
    borderRadius: theme.radii.xl
  },
  statusTitle: {
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statusText: {
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  manualCopy: {
    gap: theme.spacing.xs
  },
  eyebrow: {
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  manualTitle: {
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  manualRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    marginTop: theme.spacing.md
  },
  manualInputWrap: {
    flex: 1,
    minWidth: 0
  },
  manualInput: {
    fontWeight: "800"
  },
  saveButton: {
    width: 112
  },
  summaryCard: {
    borderRadius: theme.radii.xl
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  summaryTitle: {
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  summaryPill: {
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900"
  },
  inputRow: {
    flexDirection: "row",
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md
  },
  inputStat: {
    flex: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md
  },
  inputLabel: {
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  inputValue: {
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  }
});
