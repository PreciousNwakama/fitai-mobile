import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Barcode, Bookmark, Camera, Flame, Heart, Pencil, Plus, Search, Trash2, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen, Card, IconButton, MacroBar, PrimaryButton, SectionHeader, SecondaryButton, TopBar } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  calculateServingNutrition,
  createFoodLog,
  deleteFoodLog,
  getFavoriteFoods,
  getRecentFoods,
  getSavedMeals,
  getTodayLogs,
  logFood,
  mealTypes,
  saveMeal,
  searchOpenFoodFacts,
  searchUSDA,
  updateFoodLog,
  type FavoriteFood,
  type FoodLog,
  type FoodSearchResult,
  type MealType,
  type RecentFood,
  type SavedMeal
} from "../services/FoodService";
import { theme } from "../theme";

type DetailMode = "create" | "edit" | "manual";

type FoodForm = {
  mealType: MealType;
  foodName: string;
  brand: string;
  servingLabel: string;
  servingQuantity: string;
  servingWeightG: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  barcode: string;
  isFavorite: boolean;
};

const defaultForm: FoodForm = {
  mealType: "Breakfast",
  foodName: "",
  brand: "",
  servingLabel: "1 serving",
  servingQuantity: "1",
  servingWeightG: "100",
  calories: "",
  proteinG: "",
  carbsG: "",
  fatG: "",
  barcode: "",
  isFavorite: false
};

export function FuelScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [recentFoods, setRecentFoods] = useState<RecentFood[]>([]);
  const [favoriteFoods, setFavoriteFoods] = useState<FavoriteFood[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<MealType>("Breakfast");
  const [searchText, setSearchText] = useState("");
  const [barcodeText, setBarcodeText] = useState("");
  const [searchResults, setSearchResults] = useState<FoodSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [selectedFood, setSelectedFood] = useState<FoodSearchResult | undefined>();
  const [editingLog, setEditingLog] = useState<FoodLog | undefined>();
  const [form, setForm] = useState<FoodForm>(defaultForm);
  const [detailMode, setDetailMode] = useState<DetailMode>("create");
  const [modalVisible, setModalVisible] = useState(false);

  const refreshFuelData = useCallback(async () => {
    if (!user || !isConfigured) {
      setLogs([]);
      setRecentFoods([]);
      setFavoriteFoods([]);
      setSavedMeals([]);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      const [nextLogs, nextRecent, nextFavorites, nextSavedMeals] = await Promise.all([
        getTodayLogs(user.id),
        getRecentFoods(user.id),
        getFavoriteFoods(user.id),
        getSavedMeals(user.id)
      ]);
      setLogs(nextLogs);
      setRecentFoods(nextRecent);
      setFavoriteFoods(nextFavorites);
      setSavedMeals(nextSavedMeals);
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Could not load your food log."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshFuelData();
    }, [refreshFuelData])
  );

  useEffect(() => {
    let active = true;

    if (searchText.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return () => {
        active = false;
      };
    }

    setSearching(true);
    const timeout = setTimeout(() => {
      void searchUSDA(searchText)
        .then((results) => {
          if (active) {
            setSearchResults(results);
          }
        })
        .catch((searchError) => {
          if (active) {
            setError(getErrorMessage(searchError, "Food search failed."));
          }
        })
        .finally(() => {
          if (active) {
            setSearching(false);
          }
        });
    }, 450);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [searchText]);

  const summary = useMemo(() => summarizeLogs(logs), [logs]);
  const calorieTarget = profile.dailyCalorieGoal ?? 2200;
  const macroTargets = {
    protein: profile.dailyProteinGoal ?? 150,
    carbs: profile.dailyCarbsGoal ?? 220,
    fat: profile.dailyFatGoal ?? 70
  };
  const remainingCalories = calorieTarget - summary.calories;
  const mealLogs = logs.filter((log) => log.mealType === selectedMeal);
  const canSave = Boolean(user && form.foodName.trim() && toNumber(form.calories) > 0 && !saving);

  function openFoodDetail(food: FoodSearchResult) {
    const weight = food.servingWeightG ?? 100;
    const calculated = calculateServingNutrition(food, 1, weight);

    setSelectedFood(food);
    setEditingLog(undefined);
    setDetailMode("create");
    setForm({
      mealType: selectedMeal,
      foodName: food.name,
      brand: food.brand ?? "",
      servingLabel: food.servingSize ?? "1 serving",
      servingQuantity: "1",
      servingWeightG: String(weight),
      calories: String(calculated.calories),
      proteinG: String(calculated.proteinG),
      carbsG: String(calculated.carbsG),
      fatG: String(calculated.fatG),
      barcode: food.barcode ?? "",
      isFavorite: false
    });
    setModalVisible(true);
  }

  function openManualQuickAdd() {
    setSelectedFood(undefined);
    setEditingLog(undefined);
    setDetailMode("manual");
    setForm({ ...defaultForm, mealType: selectedMeal, servingWeightG: "" });
    setModalVisible(true);
  }

  function openEditLog(log: FoodLog) {
    setSelectedFood(undefined);
    setEditingLog(log);
    setDetailMode("edit");
    setForm({
      mealType: log.mealType,
      foodName: log.foodName,
      brand: log.brand ?? "",
      servingLabel: log.servingLabel ?? "1 serving",
      servingQuantity: String(log.servingQuantity ?? 1),
      servingWeightG: log.servingWeightG ? String(log.servingWeightG) : "",
      calories: String(log.calories),
      proteinG: String(log.proteinG),
      carbsG: String(log.carbsG),
      fatG: String(log.fatG),
      barcode: log.barcode ?? "",
      isFavorite: log.isFavorite
    });
    setModalVisible(true);
  }

  function handleServingChange(nextForm: Partial<FoodForm>) {
    setForm((current) => {
      const merged = { ...current, ...nextForm };
      if (!selectedFood || detailMode !== "create") {
        return merged;
      }

      const calculated = calculateServingNutrition(selectedFood, toNumber(merged.servingQuantity) || 1, toNumber(merged.servingWeightG) || undefined);
      return {
        ...merged,
        calories: String(calculated.calories),
        proteinG: String(calculated.proteinG),
        carbsG: String(calculated.carbsG),
        fatG: String(calculated.fatG)
      };
    });
  }

  async function handleBarcodeLookup() {
    if (!barcodeText.trim()) {
      return;
    }

    setSearching(true);
    setError(undefined);

    try {
      const product = await searchOpenFoodFacts(barcodeText);
      if (product) {
        openFoodDetail(product);
      } else {
        setError("No food found for that barcode. You can still quick-add it manually.");
      }
    } catch (lookupError) {
      setError(getErrorMessage(lookupError, "Barcode lookup failed."));
    } finally {
      setSearching(false);
    }
  }

  async function handleSaveFood() {
    if (!user || !canSave) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      if (detailMode === "create" && selectedFood) {
        await logFood(
          user.id,
          selectedFood,
          {
            label: form.servingLabel.trim() || "1 serving",
            quantity: toNumber(form.servingQuantity) || 1,
            weightG: toNumber(form.servingWeightG) || selectedFood.servingWeightG
          },
          form.mealType,
          form.isFavorite
        );
      } else if (detailMode === "edit" && editingLog) {
        await updateFoodLog(editingLog.id, user.id, buildLogInput(user.id, form));
      } else {
        await createFoodLog(buildLogInput(user.id, form));
      }

      setModalVisible(false);
      await refreshFuelData();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Could not save this food."));
    } finally {
      setSaving(false);
    }
  }

  function confirmDeleteLog(log: FoodLog) {
    const remove = async () => {
      if (!user) {
        return;
      }

      try {
        await deleteFoodLog(log.id, user.id);
        setLogs((current) => current.filter((item) => item.id !== log.id));
      } catch (deleteError) {
        setError(getErrorMessage(deleteError, "Could not delete this food."));
      }
    };

    if (typeof window !== "undefined" && !("alert" in window)) {
      void remove();
      return;
    }

    Alert.alert("Delete food?", `Remove ${log.foodName} from today's log?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void remove() }
    ]);
  }

  async function handleSaveSelectedMeal() {
    if (!user || mealLogs.length === 0) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      await saveMeal(user.id, { name: `${selectedMeal} template`, logs: mealLogs });
      await refreshFuelData();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Could not save this meal."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryIcon}>
            <Utensils color={theme.colors.onPrimary} size={26} />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.eyebrow}>Fuel Tracking</Text>
            <Text style={styles.title}>{summary.calories.toLocaleString()} kcal logged</Text>
            <Text style={styles.subtitle}>
              {remainingCalories >= 0
                ? `${remainingCalories.toLocaleString()} kcal remaining today.`
                : `${Math.abs(remainingCalories).toLocaleString()} kcal above target today.`}
            </Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min((summary.calories / calorieTarget) * 100, 100)}%` }]} />
        </View>
        <View style={styles.summaryStats}>
          <SummaryStat label="Goal" value={`${calorieTarget}`} />
          <SummaryStat label="Meals" value={`${new Set(logs.map((log) => log.mealType)).size}`} />
          <SummaryStat label="Foods" value={`${logs.length}`} />
        </View>
      </Card>

      {error ? (
        <Card style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      {!user ? (
        <Card style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Sign in required</Text>
          <Text style={styles.noticeText}>Food search works in preview, but saving logs, favorites, and meals requires your account.</Text>
        </Card>
      ) : null}

      <Card style={styles.macroCard}>
        <SectionHeader title="Macros" actionLabel={loading ? "Syncing" : "Today"} />
        <View style={styles.macroGrid}>
          <MacroBar label="Protein" current={summary.protein} goal={macroTargets.protein} unit="g" />
          <MacroBar label="Carbs" current={summary.carbs} goal={macroTargets.carbs} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={summary.fat} goal={macroTargets.fat} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <Card style={styles.searchCard}>
        <SectionHeader title="Add Food" actionLabel={searching ? "Searching" : "USDA + OFF"} />
        <View style={styles.searchBox}>
          <Search color={theme.colors.onSurfaceVariant} size={19} />
          <TextInput
            placeholder="Search foods, e.g. chicken, rice, yogurt"
            placeholderTextColor={theme.colors.onSurfaceVariant}
            value={searchText}
            onChangeText={setSearchText}
            style={styles.searchInput}
          />
          {searching ? <ActivityIndicator color={theme.colors.primary} /> : null}
        </View>

        {recentFoods.length || favoriteFoods.length ? (
          <View style={styles.compactRail}>
            {[...favoriteFoods.map((food) => ({ ...food, type: "Favorite" })), ...recentFoods.map((food) => ({ ...food, type: "Recent" }))].slice(0, 6).map((food) => (
              <Pressable
                accessibilityRole="button"
                key={`${food.type}-${food.id}`}
                onPress={() => setSearchText(food.foodName)}
                style={({ pressed }) => [styles.railChip, pressed && styles.pressed]}
              >
                <Text style={styles.railChipLabel}>{food.type}</Text>
                <Text numberOfLines={1} style={styles.railChipText}>{food.foodName}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.resultList}>
          {searchResults.map((food, index) => (
            <View key={food.id}>
              <FoodResultRow food={food} onPress={() => openFoodDetail(food)} />
              {index < searchResults.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
          {searchText.trim().length >= 2 && !searching && searchResults.length === 0 ? (
            <Text style={styles.emptyText}>No results yet. Try a simpler food name or use Quick Calories.</Text>
          ) : null}
        </View>
      </Card>

      <Card style={styles.barcodeCard}>
        <SectionHeader title="Barcode" actionLabel="Open Food Facts" />
        <View style={styles.barcodeRow}>
          <View style={styles.barcodeInput}>
            <Barcode color={theme.colors.secondary} size={19} />
            <TextInput
              keyboardType="number-pad"
              placeholder="Enter barcode manually"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={barcodeText}
              onChangeText={(value) => setBarcodeText(value.replace(/[^0-9]/g, ""))}
              style={styles.searchInput}
            />
          </View>
          <IconButton icon={Search} label="Lookup barcode" color={theme.colors.secondary} onPress={handleBarcodeLookup} />
        </View>
        <View style={styles.actionGrid}>
          <ActionButton icon={Camera} label="Scan Barcode" color={theme.colors.secondary} onPress={() => rootNavigation.navigate("FoodScanner")} />
          <ActionButton icon={Plus} label="Quick Calories" color={theme.colors.primary} onPress={openManualQuickAdd} />
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Meals" actionLabel={selectedMeal} />
        <View style={styles.mealTabs}>
          {mealTypes.map((mealType) => (
            <Pressable
              accessibilityRole="button"
              key={mealType}
              onPress={() => setSelectedMeal(mealType)}
              style={({ pressed }) => [styles.mealTab, selectedMeal === mealType && styles.mealTabActive, pressed && styles.pressed]}
            >
              <Text style={[styles.mealTabText, selectedMeal === mealType && styles.mealTabTextActive]}>{mealType}</Text>
              <Text style={[styles.mealTabMeta, selectedMeal === mealType && styles.mealTabTextActive]}>{sumCalories(logs.filter((log) => log.mealType === mealType))} kcal</Text>
            </Pressable>
          ))}
        </View>

        <Card style={styles.mealListCard}>
          <View style={styles.mealListHeader}>
            <Text style={styles.mealListTitle}>{selectedMeal}</Text>
            <View style={styles.mealListActions}>
              <IconButton icon={Bookmark} label="Save meal" color={theme.colors.tertiary} onPress={handleSaveSelectedMeal} />
              <IconButton icon={Plus} label="Add food" color={theme.colors.primary} onPress={openManualQuickAdd} />
            </View>
          </View>
          {mealLogs.length ? (
            mealLogs.map((log, index) => (
              <View key={log.id}>
                <FoodLogRow log={log} onEdit={() => openEditLog(log)} onDelete={() => confirmDeleteLog(log)} />
                {index < mealLogs.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No {selectedMeal.toLowerCase()} foods logged yet.</Text>
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Saved Meals" actionLabel={savedMeals.length ? `${savedMeals.length}` : "None"} />
        <Card>
          {savedMeals.length ? (
            savedMeals.map((meal, index) => (
              <View key={meal.id}>
                <SavedMealRow meal={meal} />
                {index < savedMeals.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>Save a meal template from a meal section to reuse it later.</Text>
          )}
        </Card>
      </View>

      <FoodDetailModal
        visible={modalVisible}
        mode={detailMode}
        form={form}
        saving={saving}
        canSave={canSave}
        onClose={() => setModalVisible(false)}
        onChange={handleServingChange}
        onSave={handleSaveFood}
      />
    </AppScreen>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryStatLabel}>{label}</Text>
      <Text style={styles.summaryStatValue}>{value}</Text>
    </View>
  );
}

function FoodResultRow({ food, onPress }: { food: FoodSearchResult; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.foodRow, pressed && styles.pressed]}>
      <View style={styles.foodIcon}>
        <Utensils color={theme.colors.primary} size={19} />
      </View>
      <View style={styles.foodCopy}>
        <Text numberOfLines={1} style={styles.foodName}>{food.name}</Text>
        <Text numberOfLines={1} style={styles.foodMeta}>
          {[food.brand, food.servingSize ?? "100 g", food.source.toUpperCase()].filter(Boolean).join(" - ")}
        </Text>
      </View>
      <Text style={styles.foodCalories}>{Math.round(food.caloriesPer100g)} kcal</Text>
    </Pressable>
  );
}

function FoodLogRow({ log, onEdit, onDelete }: { log: FoodLog; onEdit: () => void; onDelete: () => void }) {
  return (
    <View style={styles.logRow}>
      <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed }) => [styles.logPressArea, pressed && styles.pressed]}>
        <View style={styles.foodIcon}>
          {log.isFavorite ? <Heart color={theme.colors.tertiary} fill={theme.colors.tertiary} size={18} /> : <Utensils color={theme.colors.primary} size={18} />}
        </View>
        <View style={styles.foodCopy}>
          <Text numberOfLines={1} style={styles.foodName}>{log.foodName}</Text>
          <Text numberOfLines={1} style={styles.foodMeta}>
            {[log.brand, log.servingLabel ?? "1 serving", formatTime(log.loggedAt)].filter(Boolean).join(" - ")}
          </Text>
        </View>
        <Text style={styles.foodCalories}>{log.calories} kcal</Text>
      </Pressable>
      <View style={styles.rowActions}>
        <IconButton icon={Pencil} label="Edit food" color={theme.colors.secondary} onPress={onEdit} />
        <IconButton icon={Trash2} label="Delete food" color={theme.colors.error} onPress={onDelete} />
      </View>
    </View>
  );
}

function SavedMealRow({ meal }: { meal: SavedMeal }) {
  return (
    <View style={styles.savedMealRow}>
      <View style={styles.foodIcon}>
        <Bookmark color={theme.colors.tertiary} size={18} />
      </View>
      <View style={styles.foodCopy}>
        <Text style={styles.foodName}>{meal.name}</Text>
        <Text style={styles.foodMeta}>{meal.totalProtein}g protein - {meal.totalCarbs}g carbs - {meal.totalFat}g fat</Text>
      </View>
      <Text style={styles.foodCalories}>{meal.totalCalories} kcal</Text>
    </View>
  );
}

function ActionButton({ icon: Icon, label, color, onPress }: { icon: typeof Camera; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionButton, { backgroundColor: color }, pressed && styles.pressed]}>
      <Icon color={theme.colors.onPrimary} size={21} />
      <Text style={styles.actionButtonText}>{label}</Text>
    </Pressable>
  );
}

function FoodDetailModal({
  visible,
  mode,
  form,
  saving,
  canSave,
  onClose,
  onChange,
  onSave
}: {
  visible: boolean;
  mode: DetailMode;
  form: FoodForm;
  saving: boolean;
  canSave: boolean;
  onClose: () => void;
  onChange: (nextForm: Partial<FoodForm>) => void;
  onSave: () => void;
}) {
  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalPanel}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.eyebrow}>{mode === "edit" ? "Edit Food" : mode === "manual" ? "Quick Add" : "Food Details"}</Text>
              <Text style={styles.modalTitle}>{form.foodName || "Food item"}</Text>
            </View>
            <SecondaryButton onPress={onClose}>Close</SecondaryButton>
          </View>

          <View style={styles.formStack}>
            <TextInput
              placeholder="Food name"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={form.foodName}
              onChangeText={(foodName) => onChange({ foodName })}
              style={styles.textInput}
            />
            <TextInput
              placeholder="Brand optional"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={form.brand}
              onChangeText={(brand) => onChange({ brand })}
              style={styles.textInput}
            />

            <View style={styles.mealPicker}>
              {mealTypes.map((mealType) => (
                <Pressable
                  accessibilityRole="button"
                  key={mealType}
                  onPress={() => onChange({ mealType })}
                  style={({ pressed }) => [styles.mealChip, form.mealType === mealType && styles.mealChipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.mealChipText, form.mealType === mealType && styles.mealChipTextActive]}>{mealType}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoColumn}>
              <FormInput label="Quantity" value={form.servingQuantity} keyboardType="numeric" onChangeText={(servingQuantity) => onChange({ servingQuantity: cleanNumber(servingQuantity) })} />
              <FormInput label="Weight g" value={form.servingWeightG} keyboardType="numeric" onChangeText={(servingWeightG) => onChange({ servingWeightG: cleanNumber(servingWeightG) })} />
            </View>
            <TextInput
              placeholder="Serving label, e.g. 1 cup"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={form.servingLabel}
              onChangeText={(servingLabel) => onChange({ servingLabel })}
              style={styles.textInput}
            />

            <View style={styles.twoColumn}>
              <FormInput label="Calories" value={form.calories} keyboardType="numeric" onChangeText={(calories) => onChange({ calories: cleanNumber(calories) })} />
              <FormInput label="Protein g" value={form.proteinG} keyboardType="numeric" onChangeText={(proteinG) => onChange({ proteinG: cleanNumber(proteinG) })} />
              <FormInput label="Carbs g" value={form.carbsG} keyboardType="numeric" onChangeText={(carbsG) => onChange({ carbsG: cleanNumber(carbsG) })} />
              <FormInput label="Fat g" value={form.fatG} keyboardType="numeric" onChangeText={(fatG) => onChange({ fatG: cleanNumber(fatG) })} />
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.isFavorite }}
              onPress={() => onChange({ isFavorite: !form.isFavorite })}
              style={({ pressed }) => [styles.favoriteToggle, form.isFavorite && styles.favoriteToggleActive, pressed && styles.pressed]}
            >
              <Heart color={form.isFavorite ? theme.colors.onTertiaryFixed : theme.colors.tertiary} fill={form.isFavorite ? theme.colors.tertiary : "transparent"} size={20} />
              <Text style={[styles.favoriteText, form.isFavorite && styles.favoriteTextActive]}>Save as favorite</Text>
            </Pressable>
          </View>

          <PrimaryButton disabled={!canSave || saving} onPress={onSave}>
            {saving ? "Saving..." : mode === "edit" ? "Update Food" : "Log Food"}
          </PrimaryButton>
        </View>
      </View>
    </Modal>
  );
}

function FormInput({
  label,
  value,
  keyboardType,
  onChangeText
}: {
  label: string;
  value: string;
  keyboardType?: "default" | "numeric";
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.formInputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        keyboardType={keyboardType}
        placeholder="0"
        placeholderTextColor={theme.colors.onSurfaceVariant}
        value={value}
        onChangeText={onChangeText}
        style={styles.numberInput}
      />
    </View>
  );
}

function buildLogInput(userId: string, form: FoodForm) {
  return {
    userId,
    mealType: form.mealType,
    foodName: form.foodName.trim(),
    brand: form.brand.trim() || undefined,
    servingLabel: form.servingLabel.trim() || "1 serving",
    servingQuantity: toNumber(form.servingQuantity) || 1,
    servingWeightG: toNumber(form.servingWeightG) || undefined,
    calories: toNumber(form.calories),
    proteinG: toNumber(form.proteinG),
    carbsG: toNumber(form.carbsG),
    fatG: toNumber(form.fatG),
    barcode: form.barcode.trim() || undefined,
    isFavorite: form.isFavorite
  };
}

function summarizeLogs(logs: FoodLog[]) {
  return logs.reduce(
    (summary, log) => ({
      calories: summary.calories + log.calories,
      protein: Math.round(summary.protein + log.proteinG),
      carbs: Math.round(summary.carbs + log.carbsG),
      fat: Math.round(summary.fat + log.fatG)
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function sumCalories(logs: FoodLog[]) {
  return logs.reduce((total, log) => total + log.calories, 0);
}

function toNumber(value: string) {
  return Number.parseFloat(value) || 0;
}

function cleanNumber(value: string) {
  return value.replace(/[^0-9.]/g, "");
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
    gap: theme.spacing.md,
    borderRadius: theme.radii.xl
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  summaryIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.primary
  },
  summaryCopy: {
    flex: 1,
    minWidth: 0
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
  progressTrack: {
    height: 12,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainer
  },
  progressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  summaryStats: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  summaryStat: {
    flex: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  summaryStatLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  summaryStatValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  errorCard: {
    backgroundColor: theme.colors.errorContainer
  },
  errorText: {
    color: theme.colors.onErrorContainer,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeCard: {
    gap: theme.spacing.xs,
    backgroundColor: "#fff7ed"
  },
  noticeTitle: {
    color: "#9a3412",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  macroCard: {
    gap: theme.spacing.md
  },
  macroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  searchCard: {
    gap: theme.spacing.md
  },
  searchBox: {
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
    minWidth: 0,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  compactRail: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  railChip: {
    maxWidth: 150,
    gap: 2,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  railChipLabel: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  railChipText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  resultList: {
    gap: theme.spacing.xs
  },
  foodRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  foodIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: "#eefaf8"
  },
  foodCopy: {
    flex: 1,
    minWidth: 0
  },
  foodName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  foodMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  foodCalories: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  barcodeCard: {
    gap: theme.spacing.md
  },
  barcodeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  barcodeInput: {
    minHeight: 52,
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  actionGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  actionButton: {
    minHeight: 58,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg
  },
  actionButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  section: {
    gap: theme.spacing.md
  },
  mealTabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  mealTab: {
    flexGrow: 1,
    flexBasis: "47%",
    minHeight: 62,
    justifyContent: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  mealTabActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
  },
  mealTabText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealTabMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  mealTabTextActive: {
    color: theme.colors.primary
  },
  mealListCard: {
    gap: theme.spacing.sm
  },
  mealListHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  mealListTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  mealListActions: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  logRow: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  logPressArea: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  rowActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: theme.spacing.sm
  },
  savedMealRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  emptyText: {
    paddingVertical: theme.spacing.md,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(18,28,42,0.38)"
  },
  modalPanel: {
    maxHeight: "92%",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    backgroundColor: theme.colors.background
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  modalTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  formStack: {
    gap: theme.spacing.md
  },
  textInput: {
    minHeight: 50,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: theme.colors.surfaceContainerLowest,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  mealPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  mealChip: {
    minHeight: 38,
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
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealChipTextActive: {
    color: theme.colors.primary
  },
  twoColumn: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  formInputWrap: {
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
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  favoriteToggle: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  favoriteToggleActive: {
    borderColor: theme.colors.tertiary,
    backgroundColor: theme.colors.tertiaryFixed
  },
  favoriteText: {
    color: theme.colors.tertiary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  favoriteTextActive: {
    color: theme.colors.onTertiaryFixed
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }]
  }
});
