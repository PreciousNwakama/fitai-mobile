import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Progress from "react-native-progress";
import { Bike, Bot, Dumbbell, Flame, Footprints, Timer, Utensils, Zap } from "lucide-react-native";

import {
  AppScreen,
  Card,
  MetricCard,
  PrimaryButton,
  SectionHeader,
  TopBar
} from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { handleManualEntry } from "../services/HealthService";
import { loadTodayData, type TodayData } from "../services/TodayService";
import { theme } from "../theme";

export function TodayScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile } = useProfile();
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

  const stepProgress = today ? today.steps / today.stepGoal : 0;
  const netEnergyColor = today ? getNetEnergyColor(today.netEnergyStatus) : theme.colors.primary;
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

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <View style={styles.headerRow}>
        <View style={styles.greetingCopy}>
          <Text style={styles.greeting}>{today ? `${today.greeting}, ${firstName(today.profileName)}!` : "Good Morning!"}</Text>
          <Text style={styles.date}>{today?.dateLabel ?? "Loading today"}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => rootNavigation.navigate("ProfileMore")}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
        >
          <Text style={styles.avatarText}>{today?.avatarInitial ?? "F"}</Text>
        </Pressable>
      </View>

      {error ? (
        <Card style={styles.statusCard}>
          <Text style={styles.statusTitle}>Dashboard sync issue</Text>
          <Text style={styles.statusText}>{error}</Text>
        </Card>
      ) : null}

      <Card style={styles.stepCard}>
        <View style={styles.stepTopRow}>
          <View>
            <Text style={styles.eyebrow}>Step Progress</Text>
            <Text style={styles.sectionTitle}>Daily movement</Text>
          </View>
          {loading ? <ActivityIndicator color={theme.colors.primary} /> : <Text style={styles.sourcePill}>{formatStepSource(today?.source)}</Text>}
        </View>

        <View style={styles.stepBody}>
          <View style={styles.ringWrap}>
            <Progress.Circle
              size={172}
              progress={Math.min(Math.max(stepProgress, 0), 1)}
              thickness={14}
              color={theme.colors.primary}
              unfilledColor={theme.colors.surfaceContainerHigh}
              borderWidth={0}
              showsText={false}
            />
            <View style={styles.ringContent}>
              <Text style={styles.ringValue}>{today ? today.steps.toLocaleString() : "--"}</Text>
              <Text style={styles.ringLabel}>of {today ? today.stepGoal.toLocaleString() : "--"}</Text>
            </View>
          </View>
          <View style={styles.stepCopy}>
            <Text style={styles.stepHeadline}>{getStepHeadline(stepProgress)}</Text>
            <Text style={styles.stepText}>
              {today
                ? `${Math.max(today.stepGoal - today.steps, 0).toLocaleString()} steps remaining for today's goal.`
                : "Loading your movement summary."}
            </Text>
          </View>
        </View>
      </Card>

      <Card style={styles.manualStepCard}>
        <View style={styles.manualStepCopy}>
          <Text style={styles.eyebrow}>Manual fallback</Text>
          <Text style={styles.manualStepTitle}>Enter steps manually</Text>
          <Text style={styles.stepText}>Use this when HealthKit or Health Connect is unavailable or permission is denied.</Text>
        </View>
        <View style={styles.manualStepRow}>
          <TextInput
            keyboardType="number-pad"
            placeholder="Steps"
            placeholderTextColor={theme.colors.onSurfaceVariant}
            value={manualSteps}
            onChangeText={(value) => setManualSteps(value.replace(/[^0-9]/g, ""))}
            style={styles.manualStepInput}
          />
          <PrimaryButton disabled={!canSaveManualSteps} onPress={handleSaveManualSteps} style={styles.manualStepButton}>
            {savingManualSteps ? "Saving..." : "Save"}
          </PrimaryButton>
        </View>
      </Card>

      <View style={styles.statGrid}>
        <MetricCard icon={Flame} label="Burned" value={today ? `${today.caloriesBurned}` : "--"} unit="kcal" color="#f97316" style={styles.statCard} />
        <MetricCard icon={Footprints} label="Distance" value={today ? `${today.distanceKm}` : "--"} unit="km" color={theme.colors.secondary} style={styles.statCard} />
        <MetricCard icon={Timer} label="Active" value={today ? `${today.activeMinutes}` : "--"} unit="min" color={theme.colors.tertiary} style={styles.statCard} />
      </View>

      <Card style={[styles.netEnergyCard, { borderColor: `${netEnergyColor}55` }]}>
        <View style={styles.netEnergyHeader}>
          <View style={[styles.netIcon, { backgroundColor: `${netEnergyColor}18` }]}>
            <Zap color={netEnergyColor} size={22} />
          </View>
          <View style={styles.netCopy}>
            <Text style={styles.eyebrow}>Net Energy</Text>
            <Text style={styles.netFormula}>
              {today
                ? `${today.caloriesConsumed.toLocaleString()} consumed - ${today.caloriesBurned.toLocaleString()} burned`
                : "Calories consumed - calories burned"}
            </Text>
          </View>
          <Text style={[styles.netValue, { color: netEnergyColor }]}>
            {today ? formatSigned(today.netEnergy) : "--"}
          </Text>
        </View>
        <Text style={styles.netStatus}>{getNetEnergyLabel(today?.netEnergyStatus)}</Text>
      </Card>

      <View style={styles.quickActions}>
        <QuickAction
          icon={<Utensils color={theme.colors.onPrimary} size={24} />}
          label="Log Meal"
          detail="Add food or scan barcode"
          color={theme.colors.primary}
          onPress={() => rootNavigation.navigate("Main", { screen: "Fuel" })}
        />
        <QuickAction
          icon={<Dumbbell color={theme.colors.onPrimary} size={24} />}
          label="Start Workout"
          detail="Open routines and logging"
          color={theme.colors.tertiary}
          onPress={() => rootNavigation.navigate("Main", { screen: "Move" })}
        />
      </View>

      <Card style={styles.aiCard}>
        <View style={styles.aiIcon}>
          <Bot color={theme.colors.onPrimary} size={22} />
        </View>
        <View style={styles.aiCopy}>
          <SectionHeader title="AI Daily Insight" actionLabel={today ? `${today.foodLogs.length} meals` : undefined} />
          <Text style={styles.aiText}>{today?.insight ?? "Loading your daily recommendation."}</Text>
        </View>
      </Card>

      <Card style={styles.miniSummary}>
        <SectionHeader title="Today's Inputs" actionLabel={today ? `${today.workouts.length} workouts` : "Syncing"} />
        <View style={styles.inputRow}>
          <InputStat icon={<Utensils color={theme.colors.primary} size={18} />} label="Food logs" value={`${today?.foodLogs.length ?? 0}`} />
          <InputStat icon={<Bike color={theme.colors.secondary} size={18} />} label="Workouts" value={`${today?.workouts.length ?? 0}`} />
          <InputStat icon={<Dumbbell color={theme.colors.tertiary} size={18} />} label="Protein" value={`${today?.macros.protein.current ?? 0}g`} />
        </View>
      </Card>
    </AppScreen>
  );
}

function QuickAction({
  icon,
  label,
  detail,
  color,
  onPress
}: {
  icon: React.ReactNode;
  label: string;
  detail: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.quickAction, { backgroundColor: color }, pressed && styles.pressed]}
    >
      <View style={styles.quickIcon}>{icon}</View>
      <Text style={styles.quickLabel}>{label}</Text>
      <Text style={styles.quickDetail}>{detail}</Text>
    </Pressable>
  );
}

function InputStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.inputStat}>
      {icon}
      <Text style={styles.inputLabel}>{label}</Text>
      <Text style={styles.inputValue}>{value}</Text>
    </View>
  );
}

function firstName(name: string) {
  return name.split(" ")[0] || name;
}

function getStepHeadline(progress: number) {
  if (progress >= 1) {
    return "Goal complete";
  }

  if (progress >= 0.75) {
    return "Almost there";
  }

  if (progress >= 0.4) {
    return "Good momentum";
  }

  return "Start steady";
}

function getNetEnergyColor(status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return theme.colors.primary;
  }

  if (status === "surplus") {
    return theme.colors.error;
  }

  return "#d97706";
}

function getNetEnergyLabel(status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return "Deficit range. Useful for fat-loss days if protein stays high.";
  }

  if (status === "surplus") {
    return "Surplus range. Helpful for muscle gain, but keep it intentional.";
  }

  return "Balanced range. You are close to even for the day.";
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
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  headerRow: {
    minHeight: 64,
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
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  date: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  avatarText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900"
  },
  statusCard: {
    gap: theme.spacing.xs,
    backgroundColor: "#fff7ed"
  },
  statusTitle: {
    color: "#9a3412",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statusText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  stepCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  stepTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  sectionTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  sourcePill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    overflow: "hidden",
    color: theme.colors.primary,
    backgroundColor: theme.colors.primaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  stepBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.lg
  },
  ringWrap: {
    width: 172,
    height: 172,
    alignItems: "center",
    justifyContent: "center"
  },
  ringContent: {
    position: "absolute",
    alignItems: "center"
  },
  ringValue: {
    color: theme.colors.primary,
    fontSize: 31,
    fontWeight: "900"
  },
  ringLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  stepCopy: {
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.xs
  },
  stepHeadline: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  stepText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  manualStepCard: {
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  manualStepCopy: {
    gap: theme.spacing.xs
  },
  manualStepTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  manualStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  manualStepInput: {
    minHeight: 52,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: theme.colors.surfaceContainerLow,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  manualStepButton: {
    minWidth: 108
  },
  statCard: {
    flex: 1
  },
  netEnergyCard: {
    gap: theme.spacing.sm,
    borderWidth: 1.5
  },
  netEnergyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  netIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md
  },
  netCopy: {
    flex: 1,
    minWidth: 0
  },
  netFormula: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  netValue: {
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  netStatus: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  quickActions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  quickAction: {
    minHeight: 126,
    flex: 1,
    justifyContent: "space-between",
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    ...theme.shadows.subtle
  },
  quickIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  quickLabel: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  quickDetail: {
    color: "rgba(255,255,255,0.82)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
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
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.xs
  },
  aiText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  miniSummary: {
    gap: theme.spacing.md
  },
  inputRow: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  inputStat: {
    flex: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  inputLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  inputValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }]
  }
});
