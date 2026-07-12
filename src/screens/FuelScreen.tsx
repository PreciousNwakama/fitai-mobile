import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { Apple, Barcode, Camera, Flame, Plus, Search, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionTile, AppScreen, Card, ListRow, MacroBar, MetricCard, PrimaryButton, SectionHeader, TopBar } from "../components";
import { useAuth } from "../data/auth";
import { createFoodLog, loadTodayFoodLogs, mealTypes, type FoodLog, type FoodLogInput, type MealType } from "../data/foodLogsRepository";
import { foodItems, todaySummary } from "../data/mockHealth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type FoodForm = {
  mealType: MealType;
  foodName: string;
  servingLabel: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
};

const defaultForm: FoodForm = {
  mealType: "Breakfast",
  foodName: "",
  servingLabel: "",
  calories: "",
  proteinG: "",
  carbsG: "",
  fatG: ""
};

export function FuelScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [form, setForm] = useState<FoodForm>(defaultForm);

  const refreshLogs = useCallback(async () => {
    if (!user || !isConfigured) {
      setLogs([]);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      setLogs(await loadTodayFoodLogs(user.id));
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Could not load today's food logs."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void refreshLogs();
  }, [refreshLogs]);

  const summary = useMemo(() => summarizeLogs(logs), [logs]);
  const calorieTarget = profile.dailyCalorieGoal ?? 2200;
  const macroTargets = {
    protein: profile.dailyProteinGoal ?? 150,
    carbs: profile.dailyCarbsGoal ?? 200,
    fat: profile.dailyFatGoal ?? 65
  };
  const remaining = Math.max(calorieTarget - summary.calories, 0);
  const recentLogs = logs.slice(0, 5);
  const mealSummaries = mealTypes.map((mealType) => summarizeMeal(mealType, logs));
  const canSave = Boolean(user && form.foodName.trim() && toNumber(form.calories) > 0);

  async function handleSaveFood() {
    if (!user || !canSave) {
      return;
    }

    setSaving(true);
    setError(undefined);

    const input: FoodLogInput = {
      userId: user.id,
      mealType: form.mealType,
      foodName: form.foodName.trim(),
      servingLabel: form.servingLabel.trim(),
      calories: toNumber(form.calories),
      proteinG: toNumber(form.proteinG),
      carbsG: toNumber(form.carbsG),
      fatG: toNumber(form.fatG)
    };

    try {
      const nextLog = await createFoodLog(input);
      if (nextLog) {
        setLogs((current) => [nextLog, ...current]);
      }
      setForm({ ...defaultForm, mealType: form.mealType });
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Could not save this food log."));
    } finally {
      setSaving(false);
    }
  }

  function applySuggestion(item: (typeof foodItems)[number]) {
    setForm((current) => ({
      ...current,
      mealType: item.meal as MealType,
      foodName: item.name,
      servingLabel: item.serving,
      calories: String(item.calories),
      proteinG: String(item.protein),
      carbsG: "",
      fatG: ""
    }));
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.summaryCard}>
        <View>
          <Text style={styles.eyebrow}>Fuel Tracking</Text>
          <Text style={styles.title}>{summary.calories.toLocaleString()} kcal logged</Text>
          <Text style={styles.subtitle}>
            {user ? `${remaining} kcal remaining against today's target.` : "Sign in to save food logs to Supabase."}
          </Text>
        </View>
        <View style={styles.metricGrid}>
          <MetricCard icon={Flame} label="Burned" value={`${todaySummary.caloriesBurned}`} unit="kcal" color="#f97316" style={styles.metricCard} />
          <MetricCard icon={Utensils} label="Meals" value={`${summary.loggedMeals}`} unit="logged" color={theme.colors.tertiary} style={styles.metricCard} />
        </View>
      </Card>

      <Card style={styles.logCard}>
        <SectionHeader title="Log Food" actionLabel={loading ? "Syncing" : "Today"} />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {!user ? <Text style={styles.noticeText}>Create an account or sign in to save real food logs.</Text> : null}

        <View style={styles.mealPicker}>
          {mealTypes.map((mealType) => (
            <Pressable
              accessibilityRole="button"
              key={mealType}
              onPress={() => setForm((current) => ({ ...current, mealType }))}
              style={({ pressed }) => [
                styles.mealChip,
                form.mealType === mealType && styles.mealChipActive,
                pressed && styles.pressed
              ]}
            >
              <Text style={[styles.mealChipText, form.mealType === mealType && styles.mealChipTextActive]}>{mealType}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.inputGroup}>
          <View style={styles.searchInputWrap}>
            <Search color={theme.colors.onSurfaceVariant} size={19} />
            <TextInput
              placeholder="Search or enter a food"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={form.foodName}
              onChangeText={(foodName) => setForm((current) => ({ ...current, foodName }))}
              style={styles.searchInput}
            />
          </View>
          <TextInput
            placeholder="Serving, e.g. 1 bowl or 170 g"
            placeholderTextColor={theme.colors.onSurfaceVariant}
            value={form.servingLabel}
            onChangeText={(servingLabel) => setForm((current) => ({ ...current, servingLabel }))}
            style={styles.textInput}
          />
        </View>

        <View style={styles.numberGrid}>
          <NumberInput label="Calories" value={form.calories} onChangeText={(calories) => setForm((current) => ({ ...current, calories }))} />
          <NumberInput label="Protein g" value={form.proteinG} onChangeText={(proteinG) => setForm((current) => ({ ...current, proteinG }))} />
          <NumberInput label="Carbs g" value={form.carbsG} onChangeText={(carbsG) => setForm((current) => ({ ...current, carbsG }))} />
          <NumberInput label="Fat g" value={form.fatG} onChangeText={(fatG) => setForm((current) => ({ ...current, fatG }))} />
        </View>

        <PrimaryButton disabled={!canSave || saving} onPress={handleSaveFood}>
          {saving ? "Saving..." : "Save Food"}
        </PrimaryButton>
      </Card>

      <View style={styles.actions}>
        <ActionTile
          icon={Camera}
          label="Scan Food"
          color={theme.colors.tertiary}
          onPress={() => rootNavigation.navigate("FoodScanner")}
        />
        <ActionTile
          icon={Barcode}
          label="Barcode"
          color={theme.colors.secondary}
          onPress={() => rootNavigation.navigate("FoodScanner")}
        />
        <ActionTile icon={Apple} label="Analyze" onPress={() => rootNavigation.navigate("NutritionAnalysis")} />
      </View>

      <Card style={styles.macroCard}>
        <SectionHeader title="Macros" actionLabel="Live" />
        <View style={styles.macroGrid}>
          <MacroBar label="Protein" current={summary.protein} goal={macroTargets.protein} unit="g" />
          <MacroBar label="Carbs" current={summary.carbs} goal={macroTargets.carbs} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={summary.fat} goal={macroTargets.fat} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Meals" actionLabel={loading ? "Loading" : "Add food"} />
        <Card>
          {mealSummaries.map((meal, index) => (
            <View key={meal.name}>
              <MealSection
                name={meal.name}
                summary={meal.summary}
                calories={meal.calories}
                logged={meal.logged}
                onPress={() => setForm((current) => ({ ...current, mealType: meal.name }))}
              />
              {index < mealSummaries.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Quick Add" />
        <Card>
          {foodItems.map((item, index) => (
            <View key={item.name}>
              <ListRow
                icon={Utensils}
                title={item.name}
                subtitle={`${item.meal} · ${item.serving} · ${item.protein}g protein`}
                value={`${item.calories} kcal`}
                onPress={() => applySuggestion(item)}
              />
              {index < foodItems.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Recent Logs" actionLabel={recentLogs.length ? `${recentLogs.length}` : "Empty"} />
        <Card>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.noticeText}>Loading today's logs...</Text>
            </View>
          ) : recentLogs.length ? (
            recentLogs.map((item, index) => (
              <View key={item.id}>
                <ListRow
                  icon={Utensils}
                  title={item.foodName}
                  subtitle={`${item.mealType} · ${item.servingLabel ?? "Serving not set"} · ${formatTime(item.loggedAt)}`}
                  value={`${item.calories} kcal`}
                />
                {index < recentLogs.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No food logged yet today.</Text>
          )}
        </Card>
      </View>
    </AppScreen>
  );
}

function NumberInput({
  label,
  value,
  onChangeText
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.numberInputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        placeholder="0"
        placeholderTextColor={theme.colors.onSurfaceVariant}
        value={value}
        onChangeText={(nextValue) => onChangeText(nextValue.replace(/[^0-9.]/g, ""))}
        style={styles.numberInput}
      />
    </View>
  );
}

function MealSection({
  name,
  summary,
  calories,
  logged,
  onPress
}: {
  name: MealType;
  summary: string;
  calories: number;
  logged: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.mealSection, pressed && styles.pressed]}>
      <View style={styles.mealLeft}>
        <View style={[styles.mealIcon, !logged && styles.mealIconEmpty]}>
          <Utensils color={logged ? theme.colors.primary : theme.colors.onSurfaceVariant} size={19} />
        </View>
        <View style={styles.mealCopy}>
          <Text style={styles.mealName}>{name}</Text>
          <Text style={[styles.mealSummary, !logged && styles.notLogged]}>{summary}</Text>
        </View>
      </View>
      <View style={styles.mealRight}>
        <Text style={[styles.mealCalories, !logged && styles.notLogged]}>{calories} kcal</Text>
        <Plus color={theme.colors.primary} size={20} />
      </View>
    </Pressable>
  );
}

function summarizeLogs(logs: FoodLog[]) {
  const mealCount = new Set(logs.map((log) => log.mealType)).size;

  return logs.reduce(
    (summary, log) => ({
      calories: summary.calories + log.calories,
      protein: summary.protein + Math.round(log.proteinG),
      carbs: summary.carbs + Math.round(log.carbsG),
      fat: summary.fat + Math.round(log.fatG),
      loggedMeals: mealCount
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, loggedMeals: 0 }
  );
}

function summarizeMeal(mealType: MealType, logs: FoodLog[]) {
  const mealLogs = logs.filter((log) => log.mealType === mealType);
  const calories = mealLogs.reduce((total, log) => total + log.calories, 0);

  return {
    name: mealType,
    calories,
    logged: mealLogs.length > 0,
    summary: mealLogs.length ? mealLogs.map((log) => log.foodName).slice(0, 2).join(", ") : "Not logged yet"
  };
}

function toNumber(value: string) {
  return Number.parseFloat(value) || 0;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  summaryCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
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
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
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
  logCard: {
    gap: theme.spacing.md
  },
  mealPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  mealChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  mealChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
  },
  mealChipText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700"
  },
  mealChipTextActive: {
    color: theme.colors.primary
  },
  inputGroup: {
    gap: theme.spacing.sm
  },
  searchInputWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  searchInput: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize
  },
  textInput: {
    minHeight: 52,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: theme.colors.surfaceContainerLowest,
    fontSize: theme.typography.bodyMd.fontSize
  },
  numberGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  numberInputWrap: {
    flexGrow: 1,
    flexBasis: "47%",
    gap: theme.spacing.xs
  },
  inputLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  numberInput: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.md,
    color: theme.colors.onSurface,
    backgroundColor: theme.colors.surfaceContainerLowest,
    fontSize: theme.typography.bodyMd.fontSize
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  macroCard: {
    gap: theme.spacing.md
  },
  macroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  mealSection: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  mealLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  mealIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: "#eefaf8"
  },
  mealIconEmpty: {
    backgroundColor: theme.colors.surfaceContainerLow
  },
  mealCopy: {
    flex: 1,
    minWidth: 0
  },
  mealName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  mealSummary: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealRight: {
    alignItems: "flex-end",
    gap: theme.spacing.xs
  },
  mealCalories: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  loadingRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  noticeText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyText: {
    paddingVertical: theme.spacing.md,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  errorText: {
    color: theme.colors.error,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  notLogged: {
    opacity: 0.48,
    fontStyle: "italic"
  },
  pressed: {
    opacity: 0.78
  }
});
