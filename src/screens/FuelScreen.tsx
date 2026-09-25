import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import { Barcode, Bell, Bookmark, Camera, ChevronLeft, ChevronRight, Droplets, Heart, Minus, MoreHorizontal, Pencil, Plus, Search, Trash2, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ActivityIndicator, Alert, Animated, Easing, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { AppScreen, PrimaryButton, SecondaryButton } from "../components";
import { isAuthBypassEnabled } from "../config/preview";
import { EducationInfoButton, type EducationTerm } from "../components/education";
import {
  FoodDetailModal as EnhancedFoodDetailModal,
  FoodPhotoScanner,
  type FuelDetailMode,
  type FuelFoodForm,
  type PhotoFoodLogInput
} from "../components/fuel";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import {
  calculateServingNutrition,
  createFoodLog,
  deleteFoodLog,
  getFavoriteFoods,
  getRecentFoods,
  getSavedMeals,
  getTodayLogs,
  deleteSavedMeal,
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
  background: "#F0F4F8",
  card: "#ffffff",
  cardSoft: "#F8FAFC",
  primary: "#0A1E3D",
  primaryDark: "#06152D",
  primaryLight: "#1A365D",
  accent: "#3B82F6",
  teal: "#006A61",
  tealDark: "#00554f",
  tealSoft: "#e8f7f5",
  sky: "#3B82F6",
  skySoft: "#EFF6FF",
  coral: "#EF4444",
  coralSoft: "#FEF2F2",
  purple: "#8B5CF6",
  purpleSoft: "#F3E8FF",
  success: "#10B981",
  warning: "#F59E0B",
  danger: "#EF4444",
  text: "#0A1E3D",
  muted: "#64748B",
  label: "#64748B",
  border: "#E8EDF5",
  input: "#fbfdff",
  inputBorder: "#e9edf5"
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

const previewMealImage =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80";

function getPreviewFuelLogs(date: Date, userId = "fitai-ui-preview-user"): FoodLog[] {
  const loggedAt = new Date(date);
  loggedAt.setHours(13, 1, 0, 0);

  return [
    {
      id: `preview-breakfast-${date.toISOString().slice(0, 10)}`,
      userId,
      mealType: "Breakfast",
      foodName: "Photo meal estimate",
      brand: "Photo estimate",
      servingLabel: "1 plate",
      servingQuantity: 1,
      servingWeightG: 420,
      calories: 320,
      proteinG: 22,
      carbsG: 34,
      fatG: 12,
      isFavorite: false,
      imageUrl: previewMealImage,
      ingredients: ["Chicken", "Rice", "Vegetables"],
      nutritionBenefits: "A balanced high-protein plate with steady carbs.",
      loggedAt: loggedAt.toISOString()
    }
  ];
}

function getPreviewRecentFoods(date: Date): RecentFood[] {
  return [
    {
      id: `preview-recent-${date.toISOString().slice(0, 10)}`,
      foodName: "Photo meal estimate",
      lastUsed: date.toISOString(),
      usageCount: 1
    }
  ];
}

function getPreviewSavedMeals(date: Date): SavedMeal[] {
  return [
    {
      id: `preview-saved-${date.toISOString().slice(0, 10)}`,
      name: "Breakfast template",
      totalCalories: 320,
      totalProtein: 22,
      totalCarbs: 34,
      totalFat: 12,
      imageUrl: previewMealImage,
      createdAt: date.toISOString()
    }
  ];
}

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
  const [activeFoodMenuLog, setActiveFoodMenuLog] = useState<FoodLog | undefined>();
  const [activeSavedMeal, setActiveSavedMeal] = useState<SavedMeal | undefined>();

  const applyPreviewFuelData = useCallback(() => {
    const previewLogs = getPreviewFuelLogs(selectedDate, user?.id);
    setLogs(previewLogs);
    setRecentFoods(getPreviewRecentFoods(selectedDate));
    setFavoriteFoods([]);
    setSavedMeals(getPreviewSavedMeals(selectedDate));
    setWaterIntakeMl(300);
    setWaterGoalMl(getFallbackWaterGoal(profile.dailyWaterGoal));
    setError(undefined);
    setLoading(false);
  }, [profile.dailyWaterGoal, selectedDate, user?.id]);

  const refreshFuelData = useCallback(async () => {
    if (isAuthBypassEnabled || !user || !isConfigured) {
      applyPreviewFuelData();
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
      if (isAuthBypassEnabled) {
        applyPreviewFuelData();
        return;
      }
      setError(getErrorMessage(loadError, "Could not load your food log."));
    } finally {
      setLoading(false);
    }
  }, [applyPreviewFuelData, isConfigured, profile.weightKg, selectedDate, user]);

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
      const photoImageUrl = foodData.imageUri ? await uploadMealPhoto(foodData.imageUri, user.id) : foodData.imageUrl;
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
        imageUrl: photoImageUrl,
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

  async function handleSaveSingleFood(log: FoodLog) {
    if (!user) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      await saveMeal(user.id, { name: `${log.foodName} template`, logs: [log] });
      await refreshFuelData();
    } catch (saveError) {
      setError(getErrorMessage(saveError, t("fuel.saveMealFailed", { defaultValue: "Could not save this meal." })));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSavedMealToLog(meal: SavedMeal, mealType: MealType) {
    if (!user) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      await createFoodLog({
        userId: user.id,
        mealType,
        foodName: meal.name,
        brand: t("fuel.savedMeal", { defaultValue: "Saved meal" }),
        servingLabel: t("fuel.oneServing", { defaultValue: "1 serving" }),
        servingQuantity: 1,
        calories: meal.totalCalories,
        proteinG: meal.totalProtein,
        carbsG: meal.totalCarbs,
        fatG: meal.totalFat,
        isFavorite: false,
        loggedAt: selectedDate.toISOString()
      });
      setSelectedMeal(mealType);
      await refreshFuelData();
    } catch (addError) {
      setError(getErrorMessage(addError, t("fuel.addSavedMealFailed", { defaultValue: "Could not add this saved meal." })));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSavedMeal(meal: SavedMeal) {
    if (!user) {
      return;
    }

    setSaving(true);
    setError(undefined);

    try {
      await deleteSavedMeal(meal.id, user.id);
      setSavedMeals((current) => current.filter((savedMeal) => savedMeal.id !== meal.id));
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, t("fuel.deleteSavedMealFailed", { defaultValue: "Could not delete this saved meal." })));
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
    if (amountMl < 0) {
      setWaterIntakeMl((current) => Math.max(0, current + amountMl));
      return;
    }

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
        <View style={styles.headerBrand}>
          <LinearGradient colors={[fuelColors.accent, fuelColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logoIcon}>
            <Utensils color="#ffffff" size={19} strokeWidth={2.6} />
          </LinearGradient>
          <View style={styles.headerTextBlock}>
            <Text style={styles.headerTitle} numberOfLines={1}>{t("fuel.title")}</Text>
            <Text style={styles.headerSubtitle} numberOfLines={2}>{t("fuel.subtitle")}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          {loading ? <ActivityIndicator color={fuelColors.teal} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
            onPress={() => rootNavigation.navigate("Notifications")}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
          >
            <Bell color={fuelColors.primary} size={19} />
          </Pressable>
        </View>
      </View>

      <View style={styles.dateRail}>
        <Pressable accessibilityRole="button" onPress={() => goToDateOffset(-1)} style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}>
          <ChevronLeft color={fuelColors.muted} size={18} />
        </Pressable>
        <View style={styles.dateChipGroup}>
          <Pressable accessibilityRole="button" onPress={() => goToDateOffset(-1)} style={({ pressed }) => [styles.dayChip, pressed && styles.pressed]}>
            <Text style={styles.dateMuted}>{t("fuel.yesterday")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setSelectedDate(new Date())} style={({ pressed }) => [styles.dayChipActive, pressed && styles.pressed]}>
            <Text style={styles.dateActive}>{selectedDatePrefix}, {selectedDateLabel}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => goToDateOffset(1)} style={({ pressed }) => [styles.dayChip, pressed && styles.pressed]}>
            <Text style={styles.dateMuted}>{t("fuel.tomorrow")}</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => goToDateOffset(1)} style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}>
          <ChevronRight color={fuelColors.muted} size={18} />
        </Pressable>
      </View>

      <View style={styles.fuelSummaryCard}>
        <View style={styles.ringHeader}>
          <View style={styles.educationLabelRow}>
            <Text style={styles.ringHeaderTitle}>{t("fuel.caloriesLeft", { defaultValue: "Calories Left" })}</Text>
            <EducationInfoButton term="caloriesLeft" label={t("fuel.caloriesLeft", { defaultValue: "Calories Left" })} compact />
          </View>
          <View style={styles.targetPill}>
            <Text style={styles.targetText}>{t("fuel.goalWithValue", { value: formatLocalizedNumber(calorieTarget, i18n.language), defaultValue: `Goal: ${formatLocalizedNumber(calorieTarget, i18n.language)}` })}</Text>
          </View>
        </View>

        <View style={styles.ringWrapper}>
          <CalorieProgressRing
            consumed={summary.calories}
            target={calorieTarget}
            remaining={remainingCalories}
            language={i18n.language}
            kcalLabel={t("fuel.kcalLeft", { defaultValue: "kcal left" })}
            overLabel={t("fuel.kcalOver", { defaultValue: "kcal over" })}
          />
          <View style={styles.ringStats}>
            <MacroLine label={t("fuel.protein")} value={`${summary.protein}g`} progress={summary.protein / macroTargets.protein} color={fuelColors.success} term="protein" />
            <MacroLine label={t("fuel.carbs")} value={`${summary.carbs}g`} progress={summary.carbs / macroTargets.carbs} color={fuelColors.warning} term="carbs" />
            <MacroLine label={t("fuel.fat")} value={`${summary.fat}g`} progress={summary.fat / macroTargets.fat} color={fuelColors.danger} term="fat" />
          </View>
        </View>
      </View>

      <View style={styles.quickActions}>
        <QuickAction icon={Utensils} label={t("fuel.logMeal", { defaultValue: "Log Meal" })} onPress={openManualQuickAdd} />
        <QuickAction icon={Barcode} label={t("fuel.scanFood", { defaultValue: "Scan Food" })} onPress={() => rootNavigation.navigate("FoodScanner")} />
        <QuickAction icon={Droplets} label={t("fuel.addWater", { defaultValue: "Add Water" })} onPress={() => void handleAddWater(250)} loading={savingWater} />
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {!user ? (
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>{t("auth.signIn")}</Text>
          <Text style={styles.noticeText}>{t("fuel.signInRequired", { defaultValue: "Food search works in preview, but saving logs, favorites, and meals requires your account." })}</Text>
        </View>
      ) : null}

      <View style={styles.searchRow}>
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search color={fuelColors.muted} size={19} />
          <TextInput
            placeholder={t("fuel.searchFood")}
            placeholderTextColor="#9aa8c1"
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

      <AnimatedGlassPanel style={styles.searchCard}>
        <FuelSectionHeader title={t("fuel.addFood")} actionLabel={searching ? t("common.search") : "USDA + OFF"} />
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
            <Text style={styles.emptyText}>{t("fuel.noResults", { defaultValue: "No results yet. Try a simpler food name or use Quick Calories." })}</Text>
          ) : null}
        </View>
      </AnimatedGlassPanel>

      <AnimatedGlassPanel style={styles.barcodeCard} sheenColors={["rgba(255,255,255,0)", "rgba(255,255,255,0.52)", "rgba(255,255,255,0)"]}>
        <FuelSectionHeader title={t("fuel.barcode", { defaultValue: "Barcode" })} actionLabel={t("fuel.openFoodFacts")} educationTerm="calories" />
        <View style={styles.barcodeRow}>
          <View style={[styles.barcodeInput, barcodeFocused && styles.searchBoxFocused]}>
            <Barcode color={fuelColors.teal} size={19} />
            <TextInput
              keyboardType="number-pad"
              placeholder={t("fuel.enterBarcode", { defaultValue: "Enter barcode manually" })}
              placeholderTextColor="#9aa8c1"
              value={barcodeText}
              onChangeText={(value) => setBarcodeText(value.replace(/[^0-9]/g, ""))}
              onBlur={() => setBarcodeFocused(false)}
              onFocus={() => setBarcodeFocused(true)}
              style={styles.searchInput}
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("fuel.lookupBarcode", { defaultValue: "Lookup barcode" })} onPress={handleBarcodeLookup} style={({ pressed }) => [styles.barcodeLookupButton, pressed && styles.pressed]}>
            <Search color={fuelColors.teal} size={24} />
          </Pressable>
        </View>
        <View style={styles.actionGrid}>
          <ActionButton icon={Camera} label={t("fuel.photoLog", { defaultValue: "Photo Log" })} colors={[fuelColors.teal, fuelColors.tealDark]} onPress={() => setPhotoScannerVisible(true)} />
          <ActionButton icon={Plus} label={t("fuel.quickCalories", { defaultValue: "Quick Calories" })} variant="glass" onPress={openManualQuickAdd} />
        </View>
      </AnimatedGlassPanel>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealCategoryRail}>
        {mealTypes.map((mealType) => (
          <Pressable
            key={mealType}
            accessibilityRole="button"
            onPress={() => setSelectedMeal(mealType)}
            style={[styles.mealCategoryPill, selectedMeal === mealType && styles.mealCategoryPillActive]}
          >
            <Text style={styles.mealCategoryIcon}>{getMealIcon(mealType)}</Text>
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
          <View style={styles.mealListActions}>
            <Text style={styles.foodCalories}>{formatLocalizedNumber(sumCalories(mealLogs), i18n.language)} {t("fuel.kcal")}</Text>
            <Pressable accessibilityRole="button" onPress={openManualQuickAdd} style={({ pressed }) => [styles.mealActionIconPrimary, pressed && styles.pressed]}>
              <Plus color="#ffffff" size={18} />
            </Pressable>
          </View>
        </View>
        {mealLogs.length ? (
          <View style={styles.selectedFoodStack}>
            {mealLogs.map((food) => (
              <FoodLogRow
                key={food.id}
                log={food}
                onPress={() => openEditLog(food)}
                onMenuPress={() => setActiveFoodMenuLog(food)}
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

      <View style={styles.waterCard}>
        <View style={styles.waterLeft}>
          <View style={styles.waterIcon}>
            <Droplets color={fuelColors.accent} fill={fuelColors.accent} size={25} />
          </View>
          <View>
            <View style={styles.educationLabelRow}>
              <Text style={styles.waterLabel}>{t("fuel.hydration", { defaultValue: "Hydration" })}</Text>
              <EducationInfoButton term="hydration" label={t("fuel.hydration", { defaultValue: "Hydration" })} compact />
            </View>
            <Text style={styles.waterTitle}>
              {formatWaterLiters(waterIntakeMl)} <Text style={styles.waterGoalText}>/ {formatWaterLiters(waterGoalMl)} L</Text>
            </Text>
          </View>
        </View>
        <View style={styles.hydrationControls}>
          <Pressable accessibilityRole="button" disabled={savingWater} onPress={() => void handleAddWater(-250)} style={({ pressed }) => [styles.waterControlButton, pressed && styles.pressed]}>
            <Minus color={fuelColors.muted} size={18} />
          </Pressable>
          <Pressable accessibilityRole="button" disabled={savingWater} onPress={() => void handleAddWater(250)} style={({ pressed }) => [styles.waterControlButtonPrimary, pressed && styles.pressed]}>
            {savingWater ? <ActivityIndicator color="#ffffff" size="small" /> : <Plus color="#ffffff" size={20} />}
          </Pressable>
        </View>
        <View style={styles.waterProgressTrack}>
          <View style={[styles.waterProgressFill, { width: `${waterProgress * 100}%` }]} />
        </View>
      </View>

      <LinearGradient colors={[fuelColors.accent, fuelColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.motivationCard}>
        <Text style={styles.motivationQuote}>{t("fuel.motivationQuote", { defaultValue: "Small choices add up. Keep fueling the version of you that shows up." })}</Text>
        <Text style={styles.motivationAuthor}>{t("fuel.motivationAuthor", { defaultValue: "- Peefit Coach" })}</Text>
      </LinearGradient>

      <View style={styles.section}>
        <FuelSectionHeader title={t("fuel.savedMeals", { defaultValue: "Saved Meals" })} actionLabel={savedMeals.length ? `${savedMeals.length}` : t("fuel.none", { defaultValue: "None" })} />
        <AnimatedGlassPanel style={styles.savedMealsCard} sheenColors={["rgba(255,255,255,0)", "rgba(59,130,246,0.12)", "rgba(255,255,255,0)"]}>
          {savedMeals.length ? (
            savedMeals.map((meal, index) => (
              <View key={meal.id}>
                <SavedMealRow meal={meal} onMenuPress={() => setActiveSavedMeal(meal)} />
                {index < savedMeals.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <View style={styles.savedMealsEmpty}>
              <LinearGradient colors={["rgba(59,130,246,0.14)", "rgba(139,92,246,0.12)"]} style={styles.savedMealsEmptyIcon}>
                <Bookmark color={fuelColors.accent} size={24} />
              </LinearGradient>
              <Text style={styles.savedMealsEmptyTitle}>{t("fuel.noSavedMeals", { defaultValue: "No saved meals yet" })}</Text>
              <Text style={styles.savedMealsEmptyText}>{t("fuel.savedMealHint", { defaultValue: "Save a meal template from a meal section to reuse it later." })}</Text>
            </View>
          )}
        </AnimatedGlassPanel>
      </View>

      <EnhancedFoodDetailModal
        visible={modalVisible}
        mode={detailMode}
        form={form}
        saving={saving}
        canSave={canSave}
        onClose={() => setModalVisible(false)}
        onChange={handleServingChange}
        onSave={handleSaveFood}
      />

      <FoodPhotoScanner
        visible={photoScannerVisible}
        onClose={() => setPhotoScannerVisible(false)}
        onLogFood={handlePhotoLog}
      />

      <FoodLogActionsSheet
        visible={Boolean(activeFoodMenuLog)}
        log={activeFoodMenuLog}
        t={t}
        onClose={() => setActiveFoodMenuLog(undefined)}
        onSave={() => {
          const log = activeFoodMenuLog;
          setActiveFoodMenuLog(undefined);
          if (log) {
            void handleSaveSingleFood(log);
          }
        }}
        onEdit={() => {
          const log = activeFoodMenuLog;
          setActiveFoodMenuLog(undefined);
          if (log) {
            openEditLog(log);
          }
        }}
        onDelete={() => {
          const log = activeFoodMenuLog;
          setActiveFoodMenuLog(undefined);
          if (log) {
            confirmDeleteLog(log);
          }
        }}
      />

      <SavedMealActionsSheet
        visible={Boolean(activeSavedMeal)}
        meal={activeSavedMeal}
        t={t}
        onClose={() => setActiveSavedMeal(undefined)}
        onAdd={(mealType) => {
          const meal = activeSavedMeal;
          setActiveSavedMeal(undefined);
          if (meal) {
            void handleAddSavedMealToLog(meal, mealType);
          }
        }}
        onDelete={() => {
          const meal = activeSavedMeal;
          setActiveSavedMeal(undefined);
          if (meal) {
            void handleDeleteSavedMeal(meal);
          }
        }}
      />

      <Pressable accessibilityRole="button" accessibilityLabel={t("fuel.quickAdd", { defaultValue: "Quick Add" })} hitSlop={10} onPress={openManualQuickAdd} style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
        <LinearGradient colors={[fuelColors.accent, fuelColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabGradient}>
          <Plus color="#ffffff" size={24} />
        </LinearGradient>
      </Pressable>
    </AppScreen>
  );
}

function AnimatedGlassPanel({
  children,
  style,
  sheenColors = ["rgba(255,255,255,0)", "rgba(255,255,255,0.72)", "rgba(255,255,255,0)"]
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  sheenColors?: readonly [string, string, string];
}) {
  const sheenProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(sheenProgress, {
          toValue: 1,
          duration: 5200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.delay(1800),
        Animated.timing(sheenProgress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true
        })
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [sheenProgress]);

  const translateX = sheenProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-260, 420]
  });

  return (
    <View style={[styles.glassPanel, style]}>
      <Animated.View pointerEvents="none" style={[styles.glassSheen, { transform: [{ translateX }, { rotate: "14deg" }] }]}>
        <LinearGradient colors={sheenColors} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.glassSheenGradient} />
      </Animated.View>
      {children}
    </View>
  );
}

function FuelSectionHeader({ title, actionLabel, educationTerm }: { title: string; actionLabel?: string; educationTerm?: EducationTerm }) {
  return (
    <View style={styles.fuelSectionHeader}>
      <View style={styles.educationLabelRow}>
        <Text style={styles.fuelSectionTitle}>{title}</Text>
        {educationTerm ? <EducationInfoButton term={educationTerm} label={title} compact /> : null}
      </View>
      {actionLabel ? <Text style={styles.fuelSectionAction}>{actionLabel}</Text> : null}
    </View>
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

function CalorieProgressRing({
  consumed,
  target,
  remaining,
  language,
  kcalLabel,
  overLabel
}: {
  consumed: number;
  target: number;
  remaining: number;
  language: string;
  kcalLabel: string;
  overLabel: string;
}) {
  const size = 142;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(consumed / Math.max(target, 1), 0), 1);
  const dashOffset = circumference * (1 - progress);
  const displayValue = Math.abs(Math.round(remaining));
  const displayLabel = sanitizeKcalLabel(remaining >= 0 ? kcalLabel : overLabel);

  return (
    <View style={styles.calorieRingWrap}>
      <View style={styles.calorieRingGlow} />
      <Svg width={size} height={size} style={styles.calorieRingSvg}>
        <Defs>
          <SvgLinearGradient id="fuelCalorieRing" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={fuelColors.accent} />
            <Stop offset="1" stopColor={fuelColors.purple} />
          </SvgLinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#E8EDF5" strokeWidth={strokeWidth} fill="transparent" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#fuelCalorieRing)"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.calorieRingCenter}>
        <Text style={styles.calorieRingNumber}>{formatLocalizedNumber(displayValue, language)}</Text>
        <Text style={styles.calorieRingLabel}>{displayLabel}</Text>
      </View>
    </View>
  );
}

function sanitizeKcalLabel(label: string) {
  return label.replace(/\{\{\s*kcal\s*\}\}/g, "").replace(/\s+/g, " ").trim();
}

function MacroLine({ label, value, progress, color, term }: { label: string; value: string; progress: number; color: string; term?: EducationTerm }) {
  return (
    <View style={styles.macroLine}>
      <View style={styles.macroLineHeader}>
        <View style={[styles.macroDot, { backgroundColor: color }]} />
        <View style={styles.macroLineLabelRow}>
          <Text style={styles.macroLineLabel}>{label}</Text>
          {term ? <EducationInfoButton term={term} label={label} compact /> : null}
        </View>
        <Text style={styles.macroLineValue}>{value}</Text>
      </View>
      <View style={styles.macroLineTrack}>
        <View style={[styles.macroLineFill, { width: `${Math.min(Math.max(progress, 0), 1) * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function QuickAction({
  icon: Icon,
  label,
  loading,
  onPress
}: {
  icon: typeof Utensils;
  label: string;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={loading} onPress={onPress} style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
      {loading ? <ActivityIndicator color={fuelColors.accent} size="small" /> : <Icon color={fuelColors.accent} size={26} />}
      <Text style={styles.quickActionLabel}>{label}</Text>
    </Pressable>
  );
}

function FoodThumb({ imageUrl, fallbackIcon }: { imageUrl?: string; fallbackIcon?: "bookmark" | "utensils" }) {
  return (
    <View style={styles.foodThumb}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.foodThumbImage} contentFit="cover" transition={160} />
      ) : fallbackIcon === "bookmark" ? (
        <Bookmark color={fuelColors.primary} size={18} />
      ) : (
        <Utensils color={fuelColors.accent} size={19} />
      )}
    </View>
  );
}

function FoodResultRow({ food, onPress }: { food: FoodSearchResult; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.foodRow, pressed && styles.pressed]}>
      <FoodThumb imageUrl={food.imageUrl} />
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

function FoodLogRow({ log, onPress, onMenuPress }: { log: FoodLog; onPress: () => void; onMenuPress: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={styles.logRow}>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.logPressArea, pressed && styles.pressed]}>
        <FoodThumb imageUrl={log.imageUrl} />
        <View style={styles.foodCopy}>
          <Text numberOfLines={1} style={styles.foodName}>{log.foodName}</Text>
          <Text numberOfLines={1} style={styles.foodMeta}>
            {[log.brand, log.servingLabel ?? t("fuel.oneServing", { defaultValue: "1 serving" }), formatTime(log.loggedAt)].filter(Boolean).join(" - ")}
          </Text>
        </View>
      </Pressable>
      <View style={styles.rowTrailing}>
        <Text style={styles.foodCalories}>{log.calories} {t("fuel.kcal")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.more", { defaultValue: "More" })} onPress={onMenuPress} style={({ pressed }) => [styles.overflowButton, pressed && styles.pressed]}>
          <MoreHorizontal color={fuelColors.muted} size={19} />
        </Pressable>
      </View>
    </View>
  );
}

function SavedMealRow({ meal, onMenuPress }: { meal: SavedMeal; onMenuPress: () => void }) {
  return (
    <View style={styles.savedMealRow}>
      <FoodThumb imageUrl={meal.imageUrl} fallbackIcon="bookmark" />
      <View style={styles.foodCopy}>
        <Text numberOfLines={1} style={styles.foodName}>{meal.name}</Text>
        <Text numberOfLines={1} style={styles.foodMeta}>{meal.totalProtein}g protein - {meal.totalCarbs}g carbs - {meal.totalFat}g fat</Text>
      </View>
      <View style={styles.rowTrailing}>
        <Text style={styles.foodCalories}>{meal.totalCalories} kcal</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Saved meal actions" onPress={onMenuPress} style={({ pressed }) => [styles.overflowButton, pressed && styles.pressed]}>
          <MoreHorizontal color={fuelColors.muted} size={19} />
        </Pressable>
      </View>
    </View>
  );
}

function FoodLogActionsSheet({
  visible,
  log,
  t,
  onClose,
  onSave,
  onEdit,
  onDelete
}: {
  visible: boolean;
  log?: FoodLog;
  t: TFunction;
  onClose: () => void;
  onSave: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  if (!log) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <Pressable style={styles.bottomActionSheet} onPress={(event) => event.stopPropagation()}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle} numberOfLines={1}>{log.foodName}</Text>
          <ActionSheetRow icon={Bookmark} label={t("fuel.saveMeal", { defaultValue: "Save meal" })} onPress={onSave} />
          <ActionSheetRow icon={Pencil} label={t("fuel.editFood", { defaultValue: "Edit" })} onPress={onEdit} />
          <ActionSheetRow icon={Trash2} label={t("fuel.deleteFood", { defaultValue: "Delete" })} danger onPress={onDelete} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SavedMealActionsSheet({
  visible,
  meal,
  t,
  onClose,
  onAdd,
  onDelete
}: {
  visible: boolean;
  meal?: SavedMeal;
  t: TFunction;
  onClose: () => void;
  onAdd: (mealType: MealType) => void;
  onDelete: () => void;
}) {
  if (!meal) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <Pressable style={styles.bottomActionSheet} onPress={(event) => event.stopPropagation()}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle} numberOfLines={1}>{meal.name}</Text>
          {mealTypes.map((mealType) => (
            <ActionSheetRow
              key={mealType}
              icon={Plus}
              label={t("fuel.addToMeal", { meal: translateMealType(t, mealType), defaultValue: `Add to ${translateMealType(t, mealType)}` })}
              onPress={() => onAdd(mealType)}
            />
          ))}
          <ActionSheetRow icon={Trash2} label={t("fuel.deleteSavedMeal", { defaultValue: "Delete saved meal" })} danger onPress={onDelete} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionSheetRow({ icon: Icon, label, danger, onPress }: { icon: ComponentType<{ color?: string; size?: number; strokeWidth?: number }>; label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionSheetRow, pressed && styles.pressed]}>
      <View style={[styles.actionSheetIcon, danger && styles.actionSheetIconDanger]}>
        <Icon color={danger ? fuelColors.coral : fuelColors.primary} size={18} strokeWidth={2.5} />
      </View>
      <Text style={[styles.actionSheetLabel, danger && styles.actionSheetLabelDanger]}>{label}</Text>
    </Pressable>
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
          <Icon color={fuelColors.teal} size={21} />
          <Text style={[styles.actionButtonText, styles.actionButtonTextMuted]}>{label}</Text>
        </>
      ) : (
        <LinearGradient colors={[...(colors ?? [fuelColors.teal, fuelColors.tealDark])]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionButtonGradient}>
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
              placeholderTextColor="#9aa8c1"
              value={form.foodName}
              onChangeText={(foodName) => onChange({ foodName })}
              style={styles.textInput}
            />
            <TextInput
              placeholder={t("fuel.brandOptional")}
              placeholderTextColor="#9aa8c1"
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
              placeholderTextColor="#9aa8c1"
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
              <Heart color={form.isFavorite ? "#ffffff" : fuelColors.coral} fill={form.isFavorite ? fuelColors.coral : "transparent"} size={20} />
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
        placeholderTextColor="#9aa8c1"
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
    imageUrl: form.imageUrl,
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

function getMealIcon(mealType: MealType) {
  switch (mealType) {
    case "Breakfast":
      return "☀️";
    case "Lunch":
      return "🥗";
    case "Dinner":
      return "🍽️";
    case "Snack":
      return "🍪";
    default:
      return "🍴";
  }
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

async function uploadMealPhoto(uri: string, userId: string) {
  if (!supabase || uri.startsWith("http")) {
    return uri;
  }

  try {
    const extension = getImageExtension(uri);
    const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const fileBody =
      Platform.OS === "web"
        ? await fetch(uri).then((response) => response.blob())
        : decode(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }));

    const { error } = await supabase.storage.from("food_photos").upload(filePath, fileBody, {
      cacheControl: "31536000",
      contentType: getImageMimeType(extension),
      upsert: false
    });

    if (error) {
      throw error;
    }

    const { data } = supabase.storage.from("food_photos").getPublicUrl(filePath);
    return data.publicUrl || uri;
  } catch {
    return uri;
  }
}

function getImageExtension(uri: string) {
  const extension = uri.split("?")[0]?.split(".").pop()?.toLowerCase();
  if (extension === "png" || extension === "webp" || extension === "jpg" || extension === "jpeg") {
    return extension === "jpg" ? "jpeg" : extension;
  }

  return "jpeg";
}

function getImageMimeType(extension: string) {
  if (extension === "png") {
    return "image/png";
  }

  if (extension === "webp") {
    return "image/webp";
  }

  return "image/jpeg";
}

function formatTime(value: string) {
  return formatLocalizedTime(new Date(value), undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    gap: 20,
    paddingBottom: 230,
    backgroundColor: fuelColors.background
  },
  fuelHeader: {
    minHeight: 94,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    paddingTop: 30
  },
  headerBrand: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingRight: theme.spacing.sm
  },
  headerTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  logoIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13
  },
  headerSubtitle: {
    flexShrink: 1,
    color: fuelColors.muted,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  headerTitle: {
    color: fuelColors.text,
    fontSize: 23,
    fontWeight: "800",
    lineHeight: 29
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingTop: 0
  },
  headerIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    backgroundColor: "rgba(255,255,255,0.9)",
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3
  },
  dateRail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  dateChipGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 4
  },
  dateButton: {
    minHeight: 36,
    width: 36,
    paddingHorizontal: theme.spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.card,
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3
  },
  dayChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  dayChipActive: {
    minHeight: 34,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.primary
  },
  dateMuted: {
    color: fuelColors.muted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  dateActive: {
    color: "#ffffff",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  fuelSummaryCard: {
    gap: 18,
    padding: 24,
    borderRadius: 20,
    backgroundColor: fuelColors.card,
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 8
  },
  ringHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  educationLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  ringHeaderTitle: {
    color: fuelColors.muted,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  targetPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  targetText: {
    color: fuelColors.muted,
    fontSize: 12,
    fontWeight: "700"
  },
  ringWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24
  },
  calorieRingWrap: {
    width: 142,
    height: 142,
    alignItems: "center",
    justifyContent: "center"
  },
  calorieRingGlow: {
    position: "absolute",
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  calorieRingSvg: {
    position: "absolute"
  },
  calorieRingCenter: {
    alignItems: "center",
    justifyContent: "center"
  },
  calorieRingNumber: {
    color: fuelColors.primary,
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 36
  },
  calorieRingLabel: {
    marginTop: 2,
    color: fuelColors.muted,
    fontSize: 11,
    fontWeight: "700"
  },
  ringStats: {
    flex: 1,
    minWidth: 0,
    gap: 10
  },
  macroLine: {
    gap: 6
  },
  macroLineHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  macroLineLabelRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  macroDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  macroLineLabel: {
    flexShrink: 1,
    color: fuelColors.muted,
    fontSize: 13,
    fontWeight: "700"
  },
  macroLineValue: {
    color: fuelColors.primary,
    fontSize: 13,
    fontWeight: "900"
  },
  macroLineTrack: {
    height: 4,
    overflow: "hidden",
    borderRadius: 4,
    backgroundColor: fuelColors.border
  },
  macroLineFill: {
    height: "100%",
    borderRadius: 4
  },
  quickActions: {
    flexDirection: "row",
    gap: 12
  },
  quickAction: {
    minHeight: 88,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: fuelColors.card,
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 5
  },
  quickActionLabel: {
    color: fuelColors.muted,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center"
  },
  glassPanel: {
    overflow: "hidden",
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.74)",
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.1,
    shadowRadius: 34,
    elevation: 7
  },
  glassSheen: {
    position: "absolute",
    top: -30,
    bottom: -30,
    width: 112,
    opacity: 0.72
  },
  glassSheenGradient: {
    flex: 1
  },
  fuelSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  fuelSectionTitle: {
    color: fuelColors.primary,
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28
  },
  fuelSectionAction: {
    color: fuelColors.purple,
    fontSize: 13,
    fontWeight: "900"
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
    color: fuelColors.label,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  calorieHeadline: {
    color: fuelColors.text,
    fontSize: theme.typography.numberLarge.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.numberLarge.lineHeight,
    letterSpacing: theme.typography.numberLarge.letterSpacing
  },
  calorieGoal: {
    color: fuelColors.muted,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800"
  },
  remainingPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "#cfe8e5",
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
    backgroundColor: fuelColors.tealSoft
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
    color: fuelColors.text,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    color: fuelColors.muted,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  progressTrack: {
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "#e9edf5"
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
    backgroundColor: fuelColors.cardSoft
  },
  summaryStatLabel: {
    color: fuelColors.label,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  summaryStatValue: {
    color: fuelColors.text,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  errorCard: {
    padding: theme.spacing.md,
    borderWidth: 1,
    borderRadius: 18,
    borderColor: "#f3c5bc",
    backgroundColor: fuelColors.coralSoft
  },
  errorText: {
    color: "#8a2c2c",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeCard: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderRadius: 18,
    borderColor: "#d6e2fc",
    backgroundColor: fuelColors.skySoft
  },
  noticeTitle: {
    color: fuelColors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: fuelColors.muted,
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
    color: fuelColors.label,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  macroValue: {
    color: fuelColors.text,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  macroGoal: {
    color: fuelColors.muted,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight
  },
  waterCard: {
    minHeight: 104,
    gap: 14,
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: 20,
    backgroundColor: fuelColors.card,
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 7
  },
  waterLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  waterIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.skySoft
  },
  waterLabel: {
    color: fuelColors.muted,
    fontSize: 13,
    fontWeight: "800"
  },
  waterTitle: {
    color: fuelColors.text,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  waterGoalText: {
    color: fuelColors.muted,
    fontSize: 14,
    fontWeight: "700"
  },
  hydrationControls: {
    position: "absolute",
    right: 22,
    top: 20,
    flexDirection: "row",
    gap: 8
  },
  waterControlButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "#F1F5F9"
  },
  waterControlButtonPrimary: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.accent,
    shadowColor: fuelColors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 5
  },
  disabledButton: {
    opacity: 0.62
  },
  waterProgressTrack: {
    height: 6,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "#e9edf5"
  },
  waterProgressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.accent
  },
  searchCard: {
    gap: theme.spacing.md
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
    borderColor: fuelColors.inputBorder,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.input
  },
  searchBoxFocused: {
    borderColor: "#a8d7d2",
    backgroundColor: "#ffffff"
  },
  scanCircle: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "#cfe8e5",
    backgroundColor: fuelColors.tealSoft
  },
  photoCircle: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "#cfe8e5",
    backgroundColor: fuelColors.tealSoft
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: fuelColors.text,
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
    borderColor: fuelColors.border,
    backgroundColor: fuelColors.cardSoft
  },
  railChipLabel: {
    color: fuelColors.teal,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  railChipText: {
    color: fuelColors.text,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  resultList: {
    gap: theme.spacing.xs
  },
  foodRow: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: fuelColors.card,
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 3
  },
  foodThumb: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 14,
    backgroundColor: fuelColors.border
  },
  foodThumbImage: {
    width: "100%",
    height: "100%"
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
    color: fuelColors.text,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20
  },
  foodMeta: {
    color: fuelColors.muted,
    fontSize: 12,
    lineHeight: 17
  },
  foodCalories: {
    color: fuelColors.primary,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  barcodeCard: {
    gap: theme.spacing.md,
    borderColor: "rgba(0,106,97,0.22)",
    backgroundColor: "rgba(232,247,245,0.72)",
    shadowColor: fuelColors.teal,
    shadowOpacity: 0.12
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
    borderColor: "#cfe8e5",
    borderRadius: theme.radii.full,
    backgroundColor: "#ffffff"
  },
  barcodeLookupButton: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    backgroundColor: "rgba(255,255,255,0.5)"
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
    borderColor: fuelColors.border,
    backgroundColor: fuelColors.cardSoft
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
    color: fuelColors.primary,
    fontWeight: "800"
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
    borderColor: fuelColors.border,
    backgroundColor: fuelColors.card
  },
  mealCategoryPillActive: {
    borderColor: fuelColors.primary,
    backgroundColor: fuelColors.primary
  },
  mealCategoryText: {
    color: fuelColors.label,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  mealCategoryIcon: {
    fontSize: 16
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
    borderColor: fuelColors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: fuelColors.card
  },
  mealTabActive: {
    borderColor: fuelColors.primary,
    backgroundColor: fuelColors.primary
  },
  mealTabText: {
    color: fuelColors.text,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealTabMeta: {
    color: fuelColors.muted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  mealTabTextActive: {
    color: "#ffffff"
  },
  mealListCard: {
    gap: theme.spacing.sm,
    borderColor: "rgba(230,235,245,0.72)",
    backgroundColor: fuelColors.card,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.06,
    shadowRadius: 28,
    elevation: 5
  },
  mealListHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  selectedMealList: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: "rgba(230,235,245,0.72)",
    borderRadius: 24,
    backgroundColor: fuelColors.card,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.05,
    shadowRadius: 24,
    elevation: 4
  },
  selectedFoodStack: {
    gap: theme.spacing.sm
  },
  mealListTitle: {
    color: fuelColors.text,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  mealListActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  mealActionIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: fuelColors.border,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.cardSoft
  },
  mealActionIconPrimary: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.primary
  },
  emptyMealCard: {
    minHeight: 132,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: fuelColors.border,
    borderRadius: 24,
    backgroundColor: fuelColors.cardSoft
  },
  emptyMealTitle: {
    color: fuelColors.text,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  },
  emptyMealText: {
    color: fuelColors.muted,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  logRow: {
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: fuelColors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: "#ffffff"
  },
  logPressArea: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  rowTrailing: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingLeft: 60
  },
  overflowButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: fuelColors.border,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.cardSoft
  },
  rowActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: theme.spacing.sm
  },
  rowActionButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: fuelColors.border,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.cardSoft
  },
  rowActionButtonDanger: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.coralSoft
  },
  savedMealRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  menuOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 18,
    backgroundColor: "rgba(10,30,61,0.22)"
  },
  bottomActionSheet: {
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: fuelColors.primary,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 34,
    elevation: 12
  },
  sheetHandle: {
    width: 42,
    height: 4,
    alignSelf: "center",
    marginBottom: 6,
    borderRadius: 999,
    backgroundColor: "rgba(10,30,61,0.14)"
  },
  sheetTitle: {
    marginBottom: 4,
    color: fuelColors.primary,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  actionSheetRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: 8,
    borderRadius: 16
  },
  actionSheetIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  actionSheetIconDanger: {
    backgroundColor: fuelColors.coralSoft
  },
  actionSheetLabel: {
    flex: 1,
    color: fuelColors.primary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  actionSheetLabelDanger: {
    color: fuelColors.coral
  },
  savedMealsCard: {
    minHeight: 148,
    justifyContent: "center",
    borderColor: "rgba(59,130,246,0.12)",
    backgroundColor: "rgba(255,255,255,0.76)"
  },
  savedMealsEmpty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 8
  },
  savedMealsEmptyIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.12)"
  },
  savedMealsEmptyTitle: {
    color: fuelColors.primary,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22,
    textAlign: "center"
  },
  savedMealsEmptyText: {
    maxWidth: 260,
    color: fuelColors.muted,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    textAlign: "center"
  },
  motivationCard: {
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 20,
    borderRadius: 20,
    shadowColor: fuelColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 7
  },
  motivationQuote: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 24
  },
  motivationAuthor: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    fontWeight: "700"
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 48,
    height: 48,
    overflow: "hidden",
    borderRadius: 16,
    shadowColor: fuelColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 20,
    elevation: 10
  },
  fabGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  emptyText: {
    paddingVertical: theme.spacing.md,
    color: fuelColors.muted,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: fuelColors.border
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
    backgroundColor: fuelColors.background
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  modalTitle: {
    color: fuelColors.text,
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
    borderColor: fuelColors.inputBorder,
    borderRadius: theme.radii.lg,
    color: fuelColors.text,
    backgroundColor: fuelColors.input,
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
    borderColor: fuelColors.border,
    borderRadius: theme.radii.full,
    backgroundColor: fuelColors.card
  },
  mealChipActive: {
    borderColor: fuelColors.primary,
    backgroundColor: fuelColors.primary
  },
  mealChipText: {
    color: fuelColors.muted,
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
    color: fuelColors.label,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  numberInput: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: fuelColors.inputBorder,
    borderRadius: theme.radii.md,
    color: fuelColors.text,
    backgroundColor: fuelColors.input,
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
    borderColor: fuelColors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: fuelColors.card
  },
  favoriteToggleActive: {
    borderColor: "#f4b8ad",
    backgroundColor: fuelColors.coralSoft
  },
  favoriteText: {
    color: fuelColors.coral,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  favoriteTextActive: {
    color: fuelColors.coral
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }]
  }
});
