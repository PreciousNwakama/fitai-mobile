import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Barcode, Bell, Bookmark, Camera, Droplets, Heart, Pencil, Plus, Search, Settings, Trash2, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { AppScreen, Card, IconButton, PrimaryButton, SectionHeader, SecondaryButton } from "../components";
import {
  FoodCard,
  FoodDetailModal as EnhancedFoodDetailModal,
  FoodPhotoScanner,
  MealSection,
  type FuelDetailMode,
  type FuelFoodForm,
  type PhotoFoodLogInput
} from "../components/fuel";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  calculateServingNutrition,
  createFoodLog,
  deleteFoodLog,
  getFavoriteFoods,
  getMealCalorieTarget,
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
import { getTodayWater, getWaterGoal, logWater } from "../services/WaterService";
import { theme } from "../theme";
import { formatLocalizedDate, formatLocalizedNumber, formatLocalizedTime } from "../utils/localeFormat";

const fuelColors = {
  background: "#FCF8FF",
  secondaryBackground: "#F3EEF7",
  glassCard: "rgba(255,255,255,0.72)",
  glassInput: "rgba(255,255,255,0.4)",
  glassBorder: "rgba(0,0,0,0.06)",
  textPrimary: "#1A1A2E",
  textSecondary: "rgba(26,26,46,0.62)",
  textMuted: "rgba(26,26,46,0.4)",
  lightPrimary: "#6B38D4",
  lightPrimarySoft: "#EDE9FE",
  teal: "#006A61",
  tealSoft: "rgba(0,106,97,0.12)",
  tealBorder: "rgba(0,106,97,0.2)",
  primaryGreen: "#00F5A0",
  darkGreen: "#059669",
  lightGreen: "#34D399",
  veryLightGreen: "#6EE7B7",
  greenTint: "rgba(0,245,160,0.15)",
  greenBorder: "rgba(0,245,160,0.3)",
  purple: "#6C3CE1",
  purpleSoft: "#CEBDFF",
  blue: "#47D6FF",
  coral: "#FFB3B0"
};

const defaultForm: FuelFoodForm = {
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
  isFavorite: false,
  imageUrl: undefined,
  ingredients: [],
  nutritionBenefits: undefined
};

export function FuelScreen() {
  const { t, i18n } = useTranslation();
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
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingWater, setSavingWater] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [waterIntakeMl, setWaterIntakeMl] = useState(0);
  const [waterGoalMl, setWaterGoalMl] = useState(2500);
  const [error, setError] = useState<string | undefined>();
  const [selectedFood, setSelectedFood] = useState<FoodSearchResult | undefined>();
  const [editingLog, setEditingLog] = useState<FoodLog | undefined>();
  const [form, setForm] = useState<FuelFoodForm>(defaultForm);
  const [detailMode, setDetailMode] = useState<FuelDetailMode>("create");
  const [modalVisible, setModalVisible] = useState(false);
  const [photoScannerVisible, setPhotoScannerVisible] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [barcodeFocused, setBarcodeFocused] = useState(false);

  const refreshFuelData = useCallback(async () => {
    if (!user || !isConfigured) {
      setLogs([]);
      setRecentFoods([]);
      setFavoriteFoods([]);
      setSavedMeals([]);
      setWaterIntakeMl(0);
      setWaterGoalMl(getFallbackWaterGoal(profile.dailyWaterGoal));
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      const [nextLogs, nextRecent, nextFavorites, nextSavedMeals, nextWaterIntake, nextWaterGoal] = await Promise.all([
        getTodayLogs(user.id, selectedDate),
        getRecentFoods(user.id),
        getFavoriteFoods(user.id),
        getSavedMeals(user.id),
        getTodayWater(user.id, selectedDate),
        getWaterGoal(user.id, profile.weightKg)
      ]);
      setLogs(nextLogs);
      setRecentFoods(nextRecent);
      setFavoriteFoods(nextFavorites);
      setSavedMeals(nextSavedMeals);
      setWaterIntakeMl(nextWaterIntake);
      setWaterGoalMl(nextWaterGoal);
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Could not load your food log."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, profile.dailyWaterGoal, profile.weightKg, selectedDate, user]);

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
  const selectedDateLabel = formatLocalizedDate(selectedDate, i18n.language, { month: "short", day: "numeric" });
  const selectedDatePrefix = isSameLocalDay(selectedDate, new Date())
    ? t("fuel.today")
    : formatLocalizedDate(selectedDate, i18n.language, { weekday: "short" });
  const waterProgress = Math.min(waterIntakeMl / Math.max(waterGoalMl, 1), 1);

  function goToDateOffset(offset: number) {
    setSelectedDate((current) => {
      const nextDate = new Date(current);
      nextDate.setDate(current.getDate() + offset);
      return nextDate;
    });
  }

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
      isFavorite: false,
      imageUrl: food.imageUrl,
      ingredients: food.ingredients ?? [],
      nutritionBenefits: food.nutritionBenefits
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
      isFavorite: log.isFavorite,
      imageUrl: log.imageUrl,
      ingredients: log.ingredients ?? [],
      nutritionBenefits: log.nutritionBenefits
    });
    setModalVisible(true);
  }

  function handleServingChange(nextForm: Partial<FuelFoodForm>) {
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
        setError(t("fuel.noBarcodeResult", { defaultValue: "No food found for that barcode. You can still quick-add it manually." }));
      }
    } catch (lookupError) {
      setError(getErrorMessage(lookupError, t("fuel.barcodeLookupFailed", { defaultValue: "Barcode lookup failed." })));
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
          form.isFavorite,
          selectedDate
        );
      } else if (detailMode === "edit" && editingLog) {
        await updateFoodLog(editingLog.id, user.id, buildLogInput(user.id, form, selectedDate));
      } else {
        await createFoodLog(buildLogInput(user.id, form, selectedDate));
      }

      setModalVisible(false);
      await refreshFuelData();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Could not save this food."));
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoLog(foodData: PhotoFoodLogInput) {
    if (!user || !isConfigured) {
      throw new Error(t("fuel.signInRequired", { defaultValue: "Sign in to save food logs." }));
    }

    setSaving(true);
    setError(undefined);

    try {
      await createFoodLog({
        userId: user.id,
        mealType: selectedMeal,
        foodName: foodData.foodName,
        brand: foodData.isEstimated ? t("fuel.photoEstimate", { defaultValue: "Photo estimate" }) : t("fuel.photoLog", { defaultValue: "Photo log" }),
        servingLabel: foodData.servingSize,
        servingQuantity: 1,
        calories: foodData.calories,
        proteinG: foodData.protein,
        carbsG: foodData.carbs,
        fatG: foodData.fat,
        isFavorite: false,
        loggedAt: selectedDate.toISOString()
      });
      await refreshFuelData();
      setPhotoScannerVisible(false);
    } catch (photoLogError) {
      setError(getErrorMessage(photoLogError, t("fuel.photoLogFailed", { defaultValue: "Could not log this food." })));
      throw photoLogError;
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
        setError(getErrorMessage(deleteError, t("fuel.deleteFailed", { defaultValue: "Could not delete this food." })));
      }
    };

    if (typeof window !== "undefined" && !("alert" in window)) {
      void remove();
      return;
    }

    Alert.alert(t("fuel.deleteFood"), t("fuel.confirmDelete", { food: log.foodName, defaultValue: `Remove ${log.foodName} from today's log?` }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => void remove() }
    ]);
  }

  async function handleSaveMeal(mealType: MealType) {
    const logsForMeal = logs.filter((log) => log.mealType === mealType);
    if (!user || logsForMeal.length === 0) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      await saveMeal(user.id, { name: `${mealType} template`, logs: logsForMeal });
      await refreshFuelData();
    } catch (saveError) {
      setError(getErrorMessage(saveError, t("fuel.saveMealFailed", { defaultValue: "Could not save this meal." })));
    } finally {
      setSaving(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshFuelData();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleAddWater(amountMl = 250) {
    if (!user || !isConfigured || savingWater) {
      setError(!user ? t("fuel.signInToSaveWater", { defaultValue: "Sign in to save water intake." }) : undefined);
      return;
    }

    setSavingWater(true);
    setError(undefined);

    try {
      await logWater(user.id, amountMl, selectedDate);
      const nextWaterIntake = await getTodayWater(user.id, selectedDate);
      setWaterIntakeMl(nextWaterIntake);
    } catch (waterError) {
      setError(getErrorMessage(waterError, t("fuel.waterSaveFailed", { defaultValue: "Could not save water intake." })));
    } finally {
      setSavingWater(false);
    }
  }

  return (
    <AppScreen
      contentStyle={styles.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={fuelColors.teal} />}
    >
      <View style={styles.fuelHeader}>
        <View>
          <Text style={styles.headerTitle}>{t("fuel.title")}</Text>
          <Text style={styles.headerSubtitle}>{t("fuel.subtitle")}</Text>
        </View>
        <View style={styles.headerActions}>
          {loading ? <ActivityIndicator color={fuelColors.teal} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
            onPress={() => rootNavigation.navigate("Notifications")}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
          >
            <Bell color={fuelColors.textPrimary} size={19} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
            onPress={() => rootNavigation.navigate("Settings")}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
          >
            <Settings color={fuelColors.textPrimary} size={19} />
          </Pressable>
        </View>
      </View>

      <View style={styles.dateRail}>
        <Pressable accessibilityRole="button" onPress={() => goToDateOffset(-1)} style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}>
          <Text style={styles.dateMuted}>{t("fuel.yesterday")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setSelectedDate(new Date())} style={({ pressed }) => [styles.dateButtonActive, pressed && styles.pressed]}>
          <Text style={styles.dateActive}>{selectedDatePrefix}, {selectedDateLabel}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => goToDateOffset(1)} style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}>
          <Text style={styles.dateMuted}>{t("fuel.tomorrow")}</Text>
        </Pressable>
      </View>

      <Card style={styles.fuelSummaryCard} tone="light">
        <View style={styles.summaryTop}>
          <View>
            <Text style={styles.overline}>{t("fuel.calorieIntake", { defaultValue: t("fuel.calories") })}</Text>
            <Text style={styles.calorieHeadline}>
              {formatLocalizedNumber(summary.calories, i18n.language)}
              <Text style={styles.calorieGoal}>/{formatLocalizedNumber(calorieTarget, i18n.language)}</Text>
            </Text>
          </View>
          <View style={styles.remainingPill}>
            <Text style={styles.remainingText}>{t("fuel.remaining", { kcal: formatLocalizedNumber(remainingCalories, i18n.language) })}</Text>
          </View>
        </View>

        <ProgressBar progress={summary.calories / calorieTarget} color={fuelColors.teal} height={12} />

        <View style={styles.macroGrid}>
          <MacroPill label={t("fuel.protein")} value={`${summary.protein}g`} goal={`${Math.round(macroTargets.protein)}g`} progress={summary.protein / macroTargets.protein} color={fuelColors.veryLightGreen} />
          <MacroPill label={t("fuel.carbs")} value={`${summary.carbs}g`} goal={`${Math.round(macroTargets.carbs)}g`} progress={summary.carbs / macroTargets.carbs} color={fuelColors.lightGreen} />
          <MacroPill label={t("fuel.fat")} value={`${summary.fat}g`} goal={`${Math.round(macroTargets.fat)}g`} progress={summary.fat / macroTargets.fat} color="#FCA5A5" />
        </View>
      </Card>

      <Card style={styles.waterCard} tone="light">
        <View style={styles.waterLeft}>
          <View style={styles.waterIcon}>
            <Droplets color={fuelColors.teal} size={22} />
          </View>
          <View>
            <Text style={styles.overline}>{t("fuel.waterIntake", { defaultValue: t("fuel.water") })}</Text>
            <Text style={styles.waterTitle}>
              {formatWaterLiters(waterIntakeMl)}L <Text style={styles.waterGoalText}>/ {formatWaterLiters(waterGoalMl)}L</Text>
            </Text>
            <Text style={styles.waterProgressText}>{t("today.goalPercent", { percent: Math.round(waterProgress * 100) })}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" disabled={savingWater} onPress={() => void handleAddWater(250)} style={[styles.waterButton, savingWater && styles.disabledButton]}>
          {savingWater ? <ActivityIndicator color={fuelColors.teal} size="small" /> : <Plus color={fuelColors.teal} size={20} />}
        </Pressable>
        <View style={styles.waterProgressTrack}>
          <View style={[styles.waterProgressFill, { width: `${waterProgress * 100}%` }]} />
        </View>
      </Card>

      {error ? (
        <Card style={styles.errorCard} tone="light">
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      {!user ? (
        <Card style={styles.noticeCard} tone="light">
          <Text style={styles.noticeTitle}>{t("auth.signIn")}</Text>
          <Text style={styles.noticeText}>{t("fuel.signInRequired", { defaultValue: "Food search works in preview, but saving logs, favorites, and meals requires your account." })}</Text>
        </Card>
      ) : null}

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search color={fuelColors.textMuted} size={19} />
          <TextInput
            placeholder={t("fuel.searchFood")}
            placeholderTextColor={fuelColors.textMuted}
            value={searchText}
            onChangeText={setSearchText}
            onBlur={() => setSearchFocused(false)}
            onFocus={() => setSearchFocused(true)}
            style={styles.searchInput}
          />
          {searching ? <ActivityIndicator color={fuelColors.teal} /> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("fuel.photoLog", { defaultValue: "Photo log" })} onPress={() => setPhotoScannerVisible(true)} style={({ pressed }) => [styles.photoCircle, pressed && styles.pressed]}>
          <Camera color={fuelColors.teal} size={21} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => rootNavigation.navigate("FoodScanner")} style={styles.scanCircle}>
          <Barcode color={fuelColors.teal} size={22} />
        </Pressable>
      </View>

      <Card style={styles.searchCard} tone="light">
        <SectionHeader title={t("fuel.addFood")} actionLabel={searching ? t("common.search") : "USDA + OFF"} tone="light" />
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
              <FoodCard food={food} mode="result" tone="light" onPress={() => openFoodDetail(food)} />
              {index < searchResults.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
          {searchText.trim().length >= 2 && !searching && searchResults.length === 0 ? (
            <Text style={styles.emptyText}>{t("fuel.noResults", { defaultValue: "No results yet. Try a simpler food name or use Quick Calories." })}</Text>
          ) : null}
        </View>
      </Card>

      <Card style={styles.barcodeCard} tone="light">
        <SectionHeader title={t("fuel.barcode", { defaultValue: "Barcode" })} actionLabel={t("fuel.openFoodFacts")} tone="light" />
        <View style={styles.barcodeRow}>
          <View style={[styles.barcodeInput, barcodeFocused && styles.searchBoxFocused]}>
            <Barcode color={fuelColors.teal} size={19} />
            <TextInput
              keyboardType="number-pad"
              placeholder={t("fuel.enterBarcode", { defaultValue: "Enter barcode manually" })}
              placeholderTextColor={fuelColors.textMuted}
              value={barcodeText}
              onChangeText={(value) => setBarcodeText(value.replace(/[^0-9]/g, ""))}
              onBlur={() => setBarcodeFocused(false)}
              onFocus={() => setBarcodeFocused(true)}
              style={styles.searchInput}
            />
          </View>
          <IconButton icon={Search} label={t("fuel.lookupBarcode", { defaultValue: "Lookup barcode" })} color={fuelColors.teal} tone="light" onPress={handleBarcodeLookup} />
        </View>
        <View style={styles.actionGrid}>
          <ActionButton icon={Camera} label={t("fuel.photoLog", { defaultValue: "Photo Log" })} colors={[fuelColors.primaryGreen, fuelColors.darkGreen]} onPress={() => setPhotoScannerVisible(true)} />
          <ActionButton icon={Plus} label={t("fuel.quickCalories", { defaultValue: "Quick Calories" })} variant="glass" onPress={openManualQuickAdd} />
        </View>
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealCategoryRail}>
        {mealTypes.map((mealType) => (
          <Pressable
            key={mealType}
            accessibilityRole="button"
            onPress={() => setSelectedMeal(mealType)}
            style={[styles.mealCategoryPill, selectedMeal === mealType && styles.mealCategoryPillActive]}
          >
            <Text style={[styles.mealCategoryText, selectedMeal === mealType && styles.mealCategoryTextActive]}>{translateMealType(t, mealType)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.selectedMealList}>
        <View style={styles.mealListHeader}>
          <View>
            <Text style={styles.overline}>{t("fuel.selectedMeal", { defaultValue: "Selected meal" })}</Text>
            <Text style={styles.mealListTitle}>{translateMealType(t, selectedMeal)}</Text>
          </View>
          <Text style={styles.foodCalories}>{formatLocalizedNumber(sumCalories(mealLogs), i18n.language)} {t("fuel.kcal")}</Text>
        </View>
        {mealLogs.length ? (
          <View style={styles.selectedFoodStack}>
            {mealLogs.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                tone="light"
                onPress={() => openEditLog(food)}
                onEdit={() => openEditLog(food)}
                onDelete={() => confirmDeleteLog(food)}
              />
            ))}
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={openManualQuickAdd} style={({ pressed }) => [styles.emptyMealCard, pressed && styles.pressed]}>
            <Utensils color={fuelColors.teal} size={20} />
            <Text style={styles.emptyMealTitle}>{t("fuel.noMealFoods", { meal: translateMealType(t, selectedMeal).toLowerCase(), defaultValue: `No ${selectedMeal.toLowerCase()} foods logged yet` })}</Text>
            <Text style={styles.emptyMealText}>{t("fuel.logFirstMeal")}</Text>
          </Pressable>
        )}
      </View>

      {mealTypes.map((mealType) => (
        <MealSection
          key={mealType}
          mealType={mealType}
          foods={logs.filter((log) => log.mealType === mealType)}
          targetCalories={getMealCalorieTarget(calorieTarget, mealType)}
          tone="light"
          selected={selectedMeal === mealType}
          onSelect={() => setSelectedMeal(mealType)}
          onAddFood={() => {
            setSelectedMeal(mealType);
            openManualQuickAdd();
          }}
          onSaveMeal={() => void handleSaveMeal(mealType)}
          onFoodPress={openEditLog}
          onDeleteFood={confirmDeleteLog}
        />
      ))}

      <View style={styles.section}>
        <SectionHeader title={t("fuel.savedMeals", { defaultValue: "Saved Meals" })} actionLabel={savedMeals.length ? `${savedMeals.length}` : t("fuel.none", { defaultValue: "None" })} tone="light" />
        <Card style={styles.lightCard} tone="light">
          {savedMeals.length ? (
            savedMeals.map((meal, index) => (
              <View key={meal.id}>
                <SavedMealRow meal={meal} />
                {index < savedMeals.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>{t("fuel.savedMealHint", { defaultValue: "Save a meal template from a meal section to reuse it later." })}</Text>
          )}
        </Card>
      </View>

      <EnhancedFoodDetailModal
        visible={modalVisible}
        mode={detailMode}
        form={form}
        saving={saving}
        canSave={canSave}
        tone="light"
        onClose={() => setModalVisible(false)}
        onChange={handleServingChange}
        onSave={handleSaveFood}
      />

      <FoodPhotoScanner
        visible={photoScannerVisible}
        onClose={() => setPhotoScannerVisible(false)}
        onLogFood={handlePhotoLog}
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
        <Utensils color={fuelColors.teal} size={19} />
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
  const { t } = useTranslation();

  return (
    <View style={styles.logRow}>
      <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed }) => [styles.logPressArea, pressed && styles.pressed]}>
        <View style={styles.foodIcon}>
          {log.isFavorite ? <Heart color={theme.colors.tertiary} fill={theme.colors.tertiary} size={18} /> : <Utensils color={fuelColors.teal} size={18} />}
        </View>
        <View style={styles.foodCopy}>
          <Text numberOfLines={1} style={styles.foodName}>{log.foodName}</Text>
          <Text numberOfLines={1} style={styles.foodMeta}>
            {[log.brand, log.servingLabel ?? t("fuel.oneServing", { defaultValue: "1 serving" }), formatTime(log.loggedAt)].filter(Boolean).join(" - ")}
          </Text>
        </View>
        <Text style={styles.foodCalories}>{log.calories} {t("fuel.kcal")}</Text>
      </Pressable>
      <View style={styles.rowActions}>
        <IconButton icon={Pencil} label={t("fuel.editFood")} color={fuelColors.teal} onPress={onEdit} />
        <IconButton icon={Trash2} label={t("fuel.deleteFood")} color={theme.colors.error} onPress={onDelete} />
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

function ActionButton({
  icon: Icon,
  label,
  colors,
  variant = "gradient",
  onPress
}: {
  icon: typeof Camera;
  label: string;
  colors?: readonly [string, string];
  variant?: "gradient" | "glass";
  onPress: () => void;
}) {
  const isGlass = variant === "glass";

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionButton, isGlass && styles.actionButtonGlass, pressed && styles.pressed]}>
      {isGlass ? (
        <>
          <Icon color={fuelColors.textMuted} size={21} />
          <Text style={[styles.actionButtonText, styles.actionButtonTextMuted]}>{label}</Text>
        </>
      ) : (
        <LinearGradient colors={[...(colors ?? [fuelColors.primaryGreen, fuelColors.darkGreen])]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionButtonGradient}>
          <Icon color="#ffffff" size={21} />
          <Text style={styles.actionButtonText}>{label}</Text>
        </LinearGradient>
      )}
    </Pressable>
  );
}

function MacroPill({ label, value, goal, progress, color }: { label: string; value: string; goal: string; progress: number; color: string }) {
  return (
    <View style={styles.macroPill}>
      <Text style={styles.macroLabel}>{label}</Text>
      <ProgressBar progress={progress} color={color} height={5} />
      <Text style={styles.macroValue}>
        {value} <Text style={styles.macroGoal}>/{goal}</Text>
      </Text>
    </View>
  );
}

function ProgressBar({ progress, color, height = 8 }: { progress: number; color: string; height?: number }) {
  return (
    <View style={[styles.progressTrack, { height }]}>
      <View style={[styles.progressFill, { width: `${Math.min(Math.max(progress, 0), 1) * 100}%`, backgroundColor: color }]} />
    </View>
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
  mode: FuelDetailMode;
  form: FuelFoodForm;
  saving: boolean;
  canSave: boolean;
  onClose: () => void;
  onChange: (nextForm: Partial<FuelFoodForm>) => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalPanel}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.eyebrow}>{mode === "edit" ? t("fuel.editFood") : mode === "manual" ? t("fuel.quickAdd") : t("modal.foodDetail")}</Text>
              <Text style={styles.modalTitle}>{form.foodName || t("fuel.foodItem")}</Text>
            </View>
            <SecondaryButton onPress={onClose}>{t("common.close")}</SecondaryButton>
          </View>

          <View style={styles.formStack}>
            <TextInput
              placeholder={t("fuel.foodName")}
              placeholderTextColor={fuelColors.textMuted}
              value={form.foodName}
              onChangeText={(foodName) => onChange({ foodName })}
              style={styles.textInput}
            />
            <TextInput
              placeholder={t("fuel.brandOptional")}
              placeholderTextColor={fuelColors.textMuted}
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
                  <Text style={[styles.mealChipText, form.mealType === mealType && styles.mealChipTextActive]}>{t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType })}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoColumn}>
              <FormInput label={t("fuel.quantity")} value={form.servingQuantity} keyboardType="numeric" onChangeText={(servingQuantity) => onChange({ servingQuantity: cleanNumber(servingQuantity) })} />
              <FormInput label={t("fuel.weightG")} value={form.servingWeightG} keyboardType="numeric" onChangeText={(servingWeightG) => onChange({ servingWeightG: cleanNumber(servingWeightG) })} />
            </View>
            <TextInput
              placeholder={t("fuel.servingLabelPlaceholder")}
              placeholderTextColor={fuelColors.textMuted}
              value={form.servingLabel}
              onChangeText={(servingLabel) => onChange({ servingLabel })}
              style={styles.textInput}
            />

            <View style={styles.twoColumn}>
              <FormInput label={t("fuel.calories")} value={form.calories} keyboardType="numeric" onChangeText={(calories) => onChange({ calories: cleanNumber(calories) })} />
              <FormInput label={t("fuel.proteinG")} value={form.proteinG} keyboardType="numeric" onChangeText={(proteinG) => onChange({ proteinG: cleanNumber(proteinG) })} />
              <FormInput label={t("fuel.carbsG")} value={form.carbsG} keyboardType="numeric" onChangeText={(carbsG) => onChange({ carbsG: cleanNumber(carbsG) })} />
              <FormInput label={t("fuel.fatG")} value={form.fatG} keyboardType="numeric" onChangeText={(fatG) => onChange({ fatG: cleanNumber(fatG) })} />
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.isFavorite }}
              onPress={() => onChange({ isFavorite: !form.isFavorite })}
              style={({ pressed }) => [styles.favoriteToggle, form.isFavorite && styles.favoriteToggleActive, pressed && styles.pressed]}
            >
              <Heart color={form.isFavorite ? theme.colors.onTertiaryFixed : theme.colors.tertiary} fill={form.isFavorite ? theme.colors.tertiary : "transparent"} size={20} />
              <Text style={[styles.favoriteText, form.isFavorite && styles.favoriteTextActive]}>{t("modal.saveFavorite")}</Text>
            </Pressable>
          </View>

          <PrimaryButton disabled={!canSave || saving} onPress={onSave}>
            {saving ? t("common.saving") : mode === "edit" ? t("fuel.updateFood") : t("today.logFood")}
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
        placeholderTextColor={fuelColors.textMuted}
        value={value}
        onChangeText={onChangeText}
        style={styles.numberInput}
      />
    </View>
  );
}

function buildLogInput(userId: string, form: FuelFoodForm, loggedAt?: Date) {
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
    isFavorite: form.isFavorite,
    loggedAt: loggedAt?.toISOString()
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

function getFallbackWaterGoal(dailyWaterGoal?: number) {
  if (!dailyWaterGoal || dailyWaterGoal <= 0) {
    return 2500;
  }

  return dailyWaterGoal <= 10 ? Math.round(dailyWaterGoal * 1000) : Math.round(dailyWaterGoal);
}

function formatWaterLiters(amountMl: number) {
  return (amountMl / 1000).toFixed(1);
}

function translateMealType(t: TFunction, mealType: MealType) {
  return t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType });
}

function isSameLocalDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function cleanNumber(value: string) {
  return value.replace(/[^0-9.]/g, "");
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatTime(value: string) {
  return formatLocalizedTime(new Date(value), undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112,
    backgroundColor: fuelColors.background
  },
  fuelHeader: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  headerSubtitle: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.bodySm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodySm.lineHeight,
    maxWidth: 248
  },
  headerTitle: {
    color: fuelColors.lightPrimary,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  headerIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    backgroundColor: fuelColors.glassCard,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3
  },
  dateRail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  dateButton: {
    minHeight: 36,
    paddingHorizontal: theme.spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    backgroundColor: "rgba(255,255,255,0.55)"
  },
  dateButtonActive: {
    minHeight: 38,
    paddingHorizontal: theme.spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.18)",
    backgroundColor: fuelColors.lightPrimarySoft
  },
  dateMuted: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  dateActive: {
    color: fuelColors.lightPrimary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  fuelSummaryCard: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    backgroundColor: fuelColors.glassCard,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 6
  },
  summaryCard: {
    gap: theme.spacing.md,
    borderRadius: theme.radii.xl
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  overline: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  calorieHeadline: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.numberLarge.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.numberLarge.lineHeight,
    letterSpacing: theme.typography.numberLarge.letterSpacing
  },
  calorieGoal: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800"
  },
  remainingPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  remainingText: {
    color: fuelColors.teal,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  summaryIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.xl,
    backgroundColor: fuelColors.teal
  },
  summaryCopy: {
    flex: 1,
    minWidth: 0
  },
  eyebrow: {
    color: fuelColors.teal,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  progressTrack: {
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(26,26,46,0.07)"
  },
  progressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.teal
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
    backgroundColor: "rgba(255,255,255,0.55)"
  },
  summaryStatLabel: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  summaryStatValue: {
    color: fuelColors.textPrimary,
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
    borderColor: "rgba(248,113,113,0.16)",
    backgroundColor: "rgba(248,113,113,0.08)"
  },
  noticeTitle: {
    color: "#B45309",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: fuelColors.textSecondary,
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
  macroPill: {
    flex: 1,
    gap: theme.spacing.xs
  },
  macroLabel: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  macroValue: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  macroGoal: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight
  },
  waterCard: {
    minHeight: 82,
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    backgroundColor: fuelColors.glassCard
  },
  waterLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  waterIcon: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  waterTitle: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  waterGoalText: {
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700"
  },
  waterProgressText: {
    marginTop: 2,
    color: fuelColors.teal,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  waterButton: {
    position: "absolute",
    right: theme.spacing.md,
    top: theme.spacing.md,
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  disabledButton: {
    opacity: 0.62
  },
  waterProgressTrack: {
    height: 5,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(26,26,46,0.07)"
  },
  waterProgressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.teal
  },
  searchCard: {
    gap: theme.spacing.md,
    borderColor: "rgba(255,255,255,0.65)",
    backgroundColor: fuelColors.glassCard
  },
  lightCard: {
    borderColor: "rgba(255,255,255,0.65)",
    backgroundColor: fuelColors.glassCard
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  searchBox: {
    minHeight: 52,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.glassInput
  },
  searchBoxFocused: {
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  scanCircle: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  photoCircle: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.tealSoft
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: fuelColors.textPrimary,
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
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  railChipLabel: {
    color: fuelColors.teal,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  railChipText: {
    color: fuelColors.textPrimary,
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
    backgroundColor: fuelColors.tealSoft
  },
  foodCopy: {
    flex: 1,
    minWidth: 0
  },
  foodName: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  foodMeta: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  foodCalories: {
    color: fuelColors.teal,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  barcodeCard: {
    gap: theme.spacing.md,
    borderColor: fuelColors.tealBorder,
    backgroundColor: fuelColors.glassCard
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
    borderColor: fuelColors.tealBorder,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.tealSoft
  },
  actionGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  actionButton: {
    minHeight: 58,
    flex: 1,
    overflow: "hidden",
    borderRadius: theme.radii.lg
  },
  actionButtonGlass: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    backgroundColor: "rgba(255,255,255,0.52)"
  },
  actionButtonGradient: {
    minHeight: 58,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md
  },
  actionButtonText: {
    color: "#ffffff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  actionButtonTextMuted: {
    color: fuelColors.textSecondary,
    fontWeight: "700"
  },
  section: {
    gap: theme.spacing.md
  },
  mealCategoryRail: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  mealCategoryPill: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  mealCategoryPillActive: {
    borderColor: fuelColors.lightPrimary,
    backgroundColor: fuelColors.lightPrimary
  },
  mealCategoryText: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  mealCategoryTextActive: {
    color: "#ffffff"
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
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  mealTabActive: {
    borderColor: fuelColors.lightPrimary,
    backgroundColor: fuelColors.lightPrimary
  },
  mealTabText: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealTabMeta: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  mealTabTextActive: {
    color: "#ffffff"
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
  selectedMealList: {
    gap: theme.spacing.md
  },
  selectedFoodStack: {
    gap: theme.spacing.sm
  },
  mealListTitle: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  mealListActions: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  emptyMealCard: {
    minHeight: 132,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  emptyMealTitle: {
    color: fuelColors.textPrimary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  },
  emptyMealText: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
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
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(26,26,46,0.08)"
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(26,26,46,0.24)"
  },
  modalPanel: {
    maxHeight: "92%",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    backgroundColor: fuelColors.background
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  modalTitle: {
    color: fuelColors.textPrimary,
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
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.lg,
    color: fuelColors.textPrimary,
    backgroundColor: fuelColors.glassInput,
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
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  mealChipActive: {
    borderColor: fuelColors.lightPrimary,
    backgroundColor: fuelColors.lightPrimary
  },
  mealChipText: {
    color: fuelColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealChipTextActive: {
    color: "#ffffff"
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
    color: fuelColors.textMuted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  numberInput: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.md,
    color: fuelColors.textPrimary,
    backgroundColor: fuelColors.glassInput,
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
    borderColor: fuelColors.glassBorder,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.58)"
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
