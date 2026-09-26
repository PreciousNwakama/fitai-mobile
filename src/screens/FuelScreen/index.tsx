import { MaterialIcons } from "@expo/vector-icons";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { useNavigation } from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { BarcodeScanner } from "./components/BarcodeScanner";
import { AICoachMotivation } from "./components/AICoachMotivation";
import { BottomSheet } from "./components/BottomSheet";
import { CalorieSummary } from "./components/CalorieSummary";
import { DateSelector } from "./components/DateSelector";
import { GlassCard } from "./components/GlassCard";
import { QuickActions } from "./components/QuickActions";
import { SearchToolbar } from "./components/SearchToolbar";
import { useFuelData, type FuelData, type MealName } from "./hooks/useFuelData";
import type { FoodLog, FoodSearchResult, MealType } from "../../services/FoodService";
import { foodRecognitionService } from "../../services/FoodRecognitionService";
import { colors, styles } from "./styles";

const meals: MealName[] = ["Breakfast", "Lunch", "Dinner", "Snacks"];
const mealIcons: Record<MealName, { icon: keyof typeof MaterialIcons.glyphMap; color: string; background: string }> = {
  Breakfast: { icon: "wb-sunny", color: "#F97316", background: "#FFF3E6" },
  Lunch: { icon: "eco", color: "#22A06B", background: "#E8F8F2" },
  Dinner: { icon: "dinner-dining", color: "#6D3BE5", background: "#F0E9FF" },
  Snacks: { icon: "apple", color: "#E24A6A", background: "#FFECEF" }
};
const waterUnits = ["ml", "L", "oz", "cup"] as const;

type SheetName = "meal" | "water" | "barcode" | "camera" | "guidance" | "foodActions" | null;
type WaterUnit = typeof waterUnits[number];

export function FuelScreen() {
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data, loading, error, selectedDate, dateLabel, setDate, refresh, addFoodLog, addWater, updateFood, deleteFood } = useFuelData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMeal, setSelectedMeal] = useState<MealName>("Breakfast");
  const [draftMeal, setDraftMeal] = useState<MealName>("Breakfast");
  const [editingFood, setEditingFood] = useState<FoodLog | null>(null);
  const [actionFood, setActionFood] = useState<FoodLog | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [foodProtein, setFoodProtein] = useState("");
  const [foodCarbs, setFoodCarbs] = useState("");
  const [foodFat, setFoodFat] = useState("");
  const [nutritionBasis, setNutritionBasis] = useState("");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [scannedFood, setScannedFood] = useState<FoodSearchResult | null>(null);
  const [recognizingFood, setRecognizingFood] = useState(false);
  const [savingMeal, setSavingMeal] = useState(false);
  const [mealSaved, setMealSaved] = useState(false);
  const [savingWater, setSavingWater] = useState(false);
  const [waterSaved, setWaterSaved] = useState(false);
  const [waterAmount, setWaterAmount] = useState("");
  const [waterUnit, setWaterUnit] = useState<WaterUnit>("ml");
  const ambient = useSharedValue(1);

  useEffect(() => { ambient.value = withRepeat(withSequence(withTiming(1.06, { duration: 2200 }), withTiming(1, { duration: 2200 })), -1, false); }, [ambient]);
  const ambientStyle = useAnimatedStyle(() => ({ transform: [{ scale: ambient.value }], opacity: 0.65 }));
  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  const shiftDate = useCallback((amount: number) => { const date = new Date(selectedDate); date.setDate(date.getDate() + amount); setDate(date); }, [selectedDate, setDate]);

  const resetMealForm = useCallback(() => {
    setEditingFood(null);
    setFoodName("");
    setFoodCalories("");
    setFoodProtein("");
    setFoodCarbs("");
    setFoodFat("");
    setNutritionBasis("");
    setCapturedImage(null);
    setScannedFood(null);
    setMealSaved(false);
    setRecognizingFood(false);
  }, []);

  const openMealSheet = useCallback(() => {
    resetMealForm();
    setDraftMeal(selectedMeal);
    setSheet("meal");
  }, [resetMealForm, selectedMeal]);

  const openPhotoLogSheet = useCallback(() => {
    resetMealForm();
    setDraftMeal(selectedMeal);
    setSheet("camera");
  }, [resetMealForm, selectedMeal]);

  const openEditMeal = useCallback((food: FoodLog) => {
    setEditingFood(food);
    setDraftMeal(toMealName(food.mealType));
    setSelectedMeal(toMealName(food.mealType));
    setFoodName(food.foodName);
    setFoodCalories(String(food.calories));
    setFoodProtein(String(food.proteinG));
    setFoodCarbs(String(food.carbsG));
    setFoodFat(String(food.fatG));
    setCapturedImage(food.imageUrl ?? null);
    setScannedFood(food.barcode ? {
      id: food.foodId ?? `off-${food.barcode}`,
      externalId: food.barcode,
      barcode: food.barcode,
      name: food.foodName,
      brand: food.brand,
      caloriesPer100g: food.calories,
      proteinPer100g: food.proteinG,
      carbsPer100g: food.carbsG,
      fatPer100g: food.fatG,
      servingSize: food.servingLabel,
      servingWeightG: food.servingWeightG,
      imageUrl: food.imageUrl,
      source: "openfoodfacts"
    } : null);
    setNutritionBasis("");
    setMealSaved(false);
    setActionFood(null);
    setSheet("meal");
  }, []);

  const chooseMeal = useCallback((meal: MealName) => {
    if (meal === draftMeal) return;
    setDraftMeal(meal);
    setSelectedMeal(meal);
  }, [draftMeal]);

  const saveFood = useCallback(async () => {
    if (savingMeal) return;
    const calories = Number(foodCalories);
    if (!foodName.trim() || !Number.isFinite(calories) || calories <= 0) {
      Alert.alert("Complete your entry", "Add a food name and calories before saving.");
      return;
    }
    setSavingMeal(true);
    setMealSaved(false);
    try {
      const input = {
        mealType: draftMeal === "Snacks" ? "Snack" as MealType : draftMeal,
        foodName: foodName.trim(),
        calories: Math.round(calories),
        proteinG: Number(foodProtein) || 0,
        carbsG: Number(foodCarbs) || 0,
        fatG: Number(foodFat) || 0,
        imageUrl: capturedImage ?? undefined,
        brand: scannedFood?.brand,
        barcode: scannedFood?.barcode,
        servingLabel: scannedFood?.servingSize,
        servingWeightG: scannedFood?.servingWeightG,
        loggedAt: editingFood?.loggedAt ?? selectedDate.toISOString()
      };
      if (editingFood) await updateFood(editingFood.id, input);
      else await addFoodLog(input);
      setSelectedMeal(draftMeal);
      setMealSaved(true);
      setTimeout(() => { setSheet(null); resetMealForm(); }, 650);
    } catch (saveError) {
      Alert.alert(editingFood ? "Could not update meal" : "Could not save meal", saveError instanceof Error ? saveError.message : "Please try again.");
    } finally {
      setSavingMeal(false);
    }
  }, [addFoodLog, capturedImage, draftMeal, editingFood, foodCalories, foodCarbs, foodFat, foodName, foodProtein, resetMealForm, savingMeal, scannedFood, selectedDate, updateFood]);

  const removeFood = useCallback(async (food: FoodLog) => {
    try {
      setSheet(null);
      setActionFood(null);
      await deleteFood(food.id);
    } catch (deleteError) {
      Alert.alert("Could not delete meal", deleteError instanceof Error ? deleteError.message : "Please try again.");
    }
  }, [deleteFood]);

  const showFoodActions = useCallback((food: FoodLog) => {
    setActionFood(food);
    setSheet("foodActions");
  }, []);

  const addWaterAmount = useCallback(async (amountMl: number, closeAfterSave = false) => {
    if (savingWater) return;
    setSavingWater(true);
    setWaterSaved(false);
    try {
      await addWater(amountMl);
      setWaterSaved(true);
      if (closeAfterSave) setTimeout(() => { setSheet(null); setWaterSaved(false); }, 650);
    } catch (saveError) {
      Alert.alert("Could not save water", saveError instanceof Error ? saveError.message : "Please try again.");
    } finally {
      setSavingWater(false);
    }
  }, [addWater, savingWater]);

  const addManualWater = useCallback(async () => {
    const amount = Number(waterAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert("Enter water amount", "Add the amount you drank before saving.");
      return;
    }
    await addWaterAmount(convertWaterToMl(amount, waterUnit), true);
    setWaterAmount("");
  }, [addWaterAmount, waterAmount, waterUnit]);

  const capturePhoto = useCallback(async (library = false, recognize = true) => {
    const result = library
      ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 })
      : await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (result.canceled) return;
    const uri = result.assets[0]?.uri ?? null;
    setCapturedImage(uri);
    if (!uri || !recognize) return;
    setRecognizingFood(true);
    setMealSaved(false);
    setNutritionBasis("Peefit is reading your food photo...");
    setSheet("meal");
    try {
      const estimate = await foodRecognitionService.recognizeFoodFromImage(uri);
      setFoodName(estimate.foodName || "Photo meal estimate");
      setFoodCalories(String(Math.round(estimate.calories || 0)));
      setFoodProtein(String(Math.round(estimate.protein || 0)));
      setFoodCarbs(String(Math.round(estimate.carbs || 0)));
      setFoodFat(String(Math.round(estimate.fat || 0)));
      setNutritionBasis(estimate.message || `Peefit photo estimate${estimate.confidence ? ` (${estimate.confidence}% confidence)` : ""}. Review and adjust if needed.`);
    } catch {
      setFoodName((current) => current || "Photo meal estimate");
      setFoodCalories((current) => current || "0");
      setNutritionBasis("Peefit could not read this photo automatically. Add or adjust the details manually.");
    } finally {
      setRecognizingFood(false);
    }
  }, []);

  if (!fontsLoaded || (loading && !data)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading your fuel dashboard...</Text></View>;
  if (!data) return null;

  const currentMealFoods = data.logs.filter((log) => toMealName(log.mealType) === selectedMeal);

  return <SafeAreaView edges={["top"]} style={styles.safeArea}><View style={styles.screen}><Animated.View pointerEvents="none" style={[styles.ambientGlow, ambientStyle]} /><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
    <View style={{ height: 10 }} />
    <DateSelector date={dateLabel} onPrevious={() => shiftDate(-1)} onToday={() => setDate(new Date())} onNext={() => shiftDate(1)} />
    {error ? <Text style={styles.loadingText}>{error}</Text> : null}
    <CalorieSummary calories={data.calories} macros={data.macros} />
    <QuickActions onLogMeal={openPhotoLogSheet} onScanFood={() => setSheet("barcode")} onAddWater={() => setSheet("water")} />
    <SearchToolbar value={search} onChangeText={setSearch} onCamera={openPhotoLogSheet} onBarcode={() => setSheet("barcode")} />
    <MealSection selectedMeal={selectedMeal} onSelectMeal={setSelectedMeal} foods={currentMealFoods} onLog={openMealSheet} dateLabel={dateLabel} onFoodActions={showFoodActions} />
    <WaterCard water={data.water.current} goal={data.water.goal} onDecrease={() => Alert.alert("Water logs are synced", "To correct a water entry, remove it from your activity history.")} onIncrease={() => void addWaterAmount(250)} onOpen={() => setSheet("water")} />
    <AICoachMotivation message={data.aiMessage} onPress={() => setSheet("guidance")} />
    <Animated.View entering={FadeInUp.delay(800).duration(450)}><LinearGradient colors={[colors.primary, "#4F8DDF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.motivationCard}><Text style={styles.motivationTitle}>Fuel your next win</Text><Text style={styles.motivationText}>Small, nourishing choices create momentum.</Text></LinearGradient></Animated.View>
  </ScrollView><BottomNav bottom={Math.max(insets.bottom + 16, 40)} navigation={navigation} /><FuelSheets sheet={sheet} setSheet={setSheet} data={data} draftMeal={draftMeal} chooseMeal={chooseMeal} foodName={foodName} setFoodName={setFoodName} foodCalories={foodCalories} setFoodCalories={setFoodCalories} foodProtein={foodProtein} setFoodProtein={setFoodProtein} foodCarbs={foodCarbs} setFoodCarbs={setFoodCarbs} foodFat={foodFat} setFoodFat={setFoodFat} nutritionBasis={nutritionBasis} setNutritionBasis={setNutritionBasis} capturedImage={capturedImage} setCapturedImage={setCapturedImage} setScannedFood={setScannedFood} capturePhoto={capturePhoto} recognizingFood={recognizingFood} saveFood={saveFood} savingMeal={savingMeal} mealSaved={mealSaved} editingFood={editingFood} water={data.water.current} waterAmount={waterAmount} setWaterAmount={setWaterAmount} waterUnit={waterUnit} setWaterUnit={setWaterUnit} savingWater={savingWater} waterSaved={waterSaved} onAddWater={addWaterAmount} onAddManualWater={addManualWater} actionFood={actionFood} onEditFood={openEditMeal} onDeleteFood={removeFood} /></View></SafeAreaView>;
}

function MealSection({ selectedMeal, onSelectMeal, foods, onLog, dateLabel, onFoodActions }: { selectedMeal: MealName; onSelectMeal: (meal: MealName) => void; foods: FoodLog[]; onLog: () => void; dateLabel: string; onFoodActions: (food: FoodLog) => void }) {
  return <Animated.View entering={FadeInUp.delay(430).duration(450)} style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Meals</Text><Text style={styles.sectionLink}>{dateLabel.startsWith("Today") ? "Today" : dateLabel}</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealRail}>{meals.map((meal) => <Pressable key={meal} onPress={() => onSelectMeal(meal)} style={({ pressed }) => [styles.mealChip, selectedMeal === meal && styles.mealChipActive, pressed && styles.pressed]}><View style={[styles.mealChipIcon, { backgroundColor: selectedMeal === meal ? "rgba(255,255,255,0.22)" : mealIcons[meal].background }]}><MaterialIcons name={mealIcons[meal].icon} size={15} color={selectedMeal === meal ? colors.white : mealIcons[meal].color} /></View><Text style={[styles.mealChipText, selectedMeal === meal && styles.mealChipTextActive]}>{meal}</Text></Pressable>)}</ScrollView><GlassCard style={styles.mealCard}>{foods.length ? foods.map((food) => <View key={food.id} style={styles.loggedFoodRow}>{food.imageUrl ? <Image source={{ uri: food.imageUrl }} style={styles.loggedFoodImage} /> : <View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={18} color={colors.secondary} /></View>}<View style={styles.loggedFoodCopy}><Text style={styles.mealEmptyTitle}>{food.foodName}</Text><Text style={styles.mealEmptyText}>{food.calories} kcal - {food.proteinG}g protein - {food.carbsG}g carbs - {food.fatG}g fat</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Edit or delete ${food.foodName}`} onPress={() => onFoodActions(food)} hitSlop={8} style={({ pressed }) => [styles.foodActionButton, pressed && styles.pressed]}><MaterialIcons name="more-horiz" size={21} color={colors.muted} /></Pressable></View>) : <><View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={22} color={colors.secondary} /></View><Text style={styles.mealEmptyTitle}>No {selectedMeal.toLowerCase()} foods logged yet</Text><Text style={styles.mealEmptyText}>Build your plate and keep your fuel visible.</Text></>}<Pressable onPress={onLog} style={({ pressed }) => [styles.addMealButton, pressed && styles.pressed]}><Text style={styles.addMealText}>+ Log food</Text></Pressable></GlassCard></Animated.View>;
}

function WaterCard({ water, goal, onDecrease, onIncrease, onOpen }: { water: number; goal: number; onDecrease: () => void; onIncrease: () => void; onOpen: () => void }) {
  return <Animated.View entering={FadeInUp.delay(540).duration(450)}><GlassCard style={styles.waterCard}><Pressable onPress={onOpen} style={styles.waterInfo}><View style={styles.waterIcon}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /></View><View><Text style={styles.waterLabel}>Hydration</Text><Text style={styles.waterValue}>{water.toFixed(1)} <Text style={styles.waterGoal}>/ {goal.toFixed(1)} L</Text></Text></View></Pressable><View style={styles.waterControls}><Pressable accessibilityRole="button" accessibilityLabel="Decrease water" onPress={onDecrease} style={({ pressed }) => [styles.waterButton, pressed && styles.pressed]}><MaterialIcons name="remove" size={18} color={colors.muted} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Add water" onPress={onIncrease} style={({ pressed }) => [styles.waterButton, styles.waterButtonPrimary, pressed && styles.pressed]}><MaterialIcons name="add" size={20} color={colors.white} /></Pressable></View><View style={styles.waterProgress}><View style={[styles.waterFill, { width: `${Math.min(water / goal, 1) * 100}%` }]} /></View></GlassCard></Animated.View>;
}

type SheetProps = {
  sheet: SheetName;
  setSheet: (sheet: SheetName) => void;
  data: FuelData;
  draftMeal: MealName;
  chooseMeal: (meal: MealName) => void;
  foodName: string;
  setFoodName: (value: string) => void;
  foodCalories: string;
  setFoodCalories: (value: string) => void;
  foodProtein: string;
  setFoodProtein: (value: string) => void;
  foodCarbs: string;
  setFoodCarbs: (value: string) => void;
  foodFat: string;
  setFoodFat: (value: string) => void;
  nutritionBasis: string;
  setNutritionBasis: (value: string) => void;
  capturedImage: string | null;
  setCapturedImage: (value: string | null) => void;
  setScannedFood: (value: FoodSearchResult | null) => void;
  capturePhoto: (library?: boolean, recognize?: boolean) => Promise<void>;
  recognizingFood: boolean;
  saveFood: () => void;
  savingMeal: boolean;
  mealSaved: boolean;
  editingFood: FoodLog | null;
  water: number;
  waterAmount: string;
  setWaterAmount: (value: string) => void;
  waterUnit: WaterUnit;
  setWaterUnit: (value: WaterUnit) => void;
  savingWater: boolean;
  waterSaved: boolean;
  onAddWater: (amountMl: number, closeAfterSave?: boolean) => Promise<void>;
  onAddManualWater: () => Promise<void>;
  actionFood: FoodLog | null;
  onEditFood: (food: FoodLog) => void;
  onDeleteFood: (food: FoodLog) => Promise<void>;
};

function FuelSheets(p: SheetProps) {
  if (!p.sheet) return null;
  const headers = {
    meal: { title: p.editingFood ? "Edit meal" : "Log a meal", subtitle: p.editingFood ? "Update this logged meal" : "Add nutrition to your selected meal", icon: "restaurant" },
    water: { title: "Add water", subtitle: "Keep your hydration moving", icon: "water-drop" },
    barcode: { title: "Scan food", subtitle: "Scan a product barcode or enter its number", icon: "qr-code-scanner" },
    camera: { title: "Photo log", subtitle: "Capture a meal and add an estimate", icon: "photo-camera" },
    guidance: { title: "Fuel guidance", subtitle: "A small plan for the rest of today", icon: "auto-awesome" },
    foodActions: { title: p.actionFood?.foodName ?? "Meal options", subtitle: "Choose what you want to change", icon: "more-horiz" }
  } as const;
  const header = headers[p.sheet];
  return <BottomSheet visible {...header} collapsible onClose={() => p.setSheet(null)}>
    {p.sheet === "meal" ? <MealSheet p={p} /> : null}
    {p.sheet === "water" ? <WaterSheet p={p} /> : null}
    {p.sheet === "barcode" ? <BarcodeScanner onManualEntry={() => { p.setScannedFood(null); p.setNutritionBasis(""); p.setSheet("meal"); }} onFound={(food) => { const factor = food.servingWeightG ? food.servingWeightG / 100 : 1; p.setScannedFood(food); p.setCapturedImage(food.imageUrl ?? null); p.setFoodName(food.name); p.setFoodCalories(String(Math.round(food.caloriesPer100g * factor))); p.setFoodProtein(String(roundOne(food.proteinPer100g * factor))); p.setFoodCarbs(String(roundOne(food.carbsPer100g * factor))); p.setFoodFat(String(roundOne(food.fatPer100g * factor))); p.setNutritionBasis(food.servingWeightG ? `Nutrition from Open Food Facts for ${food.servingSize ?? `${food.servingWeightG} g`}. Review the values before saving.` : "Nutrition from Open Food Facts, per 100 g. Adjust the values for the amount you ate before saving."); p.setSheet("meal"); }} /> : null}
    {p.sheet === "camera" ? <><View style={styles.cameraPreview}>{p.capturedImage ? <Image source={{ uri: p.capturedImage }} style={styles.capturedImage} /> : <><MaterialIcons name="photo-camera" size={36} color={colors.primary} /><Text style={styles.scannerText}>Capture a meal photo here</Text></>}</View><View style={styles.sheetOptionRow}><Pressable onPress={() => void p.capturePhoto(false, true)} style={styles.sheetOption}><MaterialIcons name="camera-alt" size={18} color={colors.primary} /><Text style={styles.sheetOptionText}>Take photo</Text></Pressable><Pressable onPress={() => void p.capturePhoto(true, true)} style={styles.sheetOption}><MaterialIcons name="photo-library" size={18} color={colors.primary} /><Text style={styles.sheetOptionText}>Gallery</Text></Pressable></View><Text style={styles.scannerText}>Taking or selecting a photo will open the meal form with a Peefit nutrition estimate.</Text><Pressable accessibilityRole="button" onPress={() => { p.setNutritionBasis("Manual entry is available as a backup. Add the details you know, then save once."); p.setSheet("meal"); }} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Enter manually instead</Text></Pressable></> : null}
    {p.sheet === "foodActions" && p.actionFood ? <FoodActionsSheet p={p} food={p.actionFood} /> : null}
    {p.sheet === "guidance" ? <><View style={styles.guidanceRow}><MaterialIcons name="restaurant" size={22} color={colors.orange} /><Text style={styles.guidanceText}>Pair your next meal with a lean protein and colourful produce.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /><Text style={styles.guidanceText}>Add one glass of water before your next snack.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="check-circle" size={22} color={colors.success} /><Text style={styles.guidanceText}>Your logged protein is a great start - keep the streak going.</Text></View><Pressable onPress={() => p.setSheet(null)} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Got it</Text></Pressable></> : null}
  </BottomSheet>;
}

function FoodActionsSheet({ p, food }: { p: SheetProps; food: FoodLog }) {
  return <View style={styles.actionSheetCard}>
    <View style={styles.actionSheetHeader}>
      {food.imageUrl ? <Image source={{ uri: food.imageUrl }} style={styles.actionSheetImage} /> : <View style={styles.actionSheetIcon}><MaterialIcons name="restaurant" size={22} color={colors.primary} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.actionSheetTitle}>{food.foodName}</Text>
        <Text style={styles.actionSheetSubtitle}>{food.calories} kcal · {food.proteinG}g protein · {food.carbsG}g carbs · {food.fatG}g fat</Text>
      </View>
    </View>
    <Pressable onPress={() => p.onEditFood(food)} style={({ pressed }) => [styles.actionSheetOption, pressed && styles.pressed]}>
      <View style={styles.actionSheetOptionIcon}><MaterialIcons name="edit" size={19} color={colors.primary} /></View>
      <View style={{ flex: 1 }}><Text style={styles.actionSheetOptionTitle}>Edit meal</Text><Text style={styles.actionSheetOptionText}>Update photo, meal type, calories or macros.</Text></View>
      <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
    </Pressable>
    <Pressable onPress={() => void p.onDeleteFood(food)} style={({ pressed }) => [styles.actionSheetOption, pressed && styles.pressed]}>
      <View style={[styles.actionSheetOptionIcon, styles.actionSheetDeleteIcon]}><MaterialIcons name="delete-outline" size={19} color="#E24A6A" /></View>
      <View style={{ flex: 1 }}><Text style={[styles.actionSheetOptionTitle, styles.actionSheetDeleteTitle]}>Delete meal</Text><Text style={styles.actionSheetOptionText}>Remove this logged meal from today.</Text></View>
      <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
    </Pressable>
    <Pressable onPress={() => p.setSheet(null)} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Cancel</Text></Pressable>
  </View>;
}

function MealSheet({ p }: { p: SheetProps }) {
  return <>{p.recognizingFood ? <View style={styles.successBanner}><ActivityIndicator color={colors.primary} /><Text style={styles.successText}>Peefit is estimating this meal from your photo...</Text></View> : null}{p.mealSaved ? <View style={styles.successBanner}><MaterialIcons name="check-circle" size={22} color={colors.success} /><Text style={styles.successText}>{p.editingFood ? "Meal updated" : "Meal logged"} - nice work.</Text></View> : null}{p.nutritionBasis ? <Text style={[styles.sheetSubtitle, { marginBottom: 16 }]}>{p.nutritionBasis}</Text> : null}<Text style={styles.sheetFieldLabel}>Meal</Text><View style={styles.sheetOptionRow}>{meals.map((meal) => <Pressable key={meal} onPress={() => p.chooseMeal(meal)} style={[styles.sheetOption, p.draftMeal === meal && styles.sheetOptionActive]}><Text style={[styles.sheetOptionText, p.draftMeal === meal && styles.sheetOptionTextActive]}>{meal}</Text></Pressable>)}</View><Text style={styles.sheetFieldLabel}>Food photo</Text><View style={styles.mealPhotoRow}>{p.capturedImage ? <Image source={{ uri: p.capturedImage }} style={styles.mealPhotoPreview} /> : <View style={styles.mealPhotoPlaceholder}><MaterialIcons name="image" size={24} color={colors.primary} /></View>}<View style={styles.mealPhotoActions}><Pressable disabled={p.recognizingFood} onPress={() => void p.capturePhoto(false, true)} style={[styles.miniActionButton, p.recognizingFood && styles.sheetOptionDisabled]}><MaterialIcons name="camera-alt" size={16} color={colors.primary} /><Text style={styles.miniActionText}>{p.recognizingFood ? "Reading..." : "Camera"}</Text></Pressable><Pressable disabled={p.recognizingFood} onPress={() => void p.capturePhoto(true, true)} style={[styles.miniActionButton, p.recognizingFood && styles.sheetOptionDisabled]}><MaterialIcons name="photo-library" size={16} color={colors.primary} /><Text style={styles.miniActionText}>Gallery</Text></Pressable></View></View><Text style={styles.sheetFieldLabel}>Food name</Text><TextInput value={p.foodName} onChangeText={p.setFoodName} placeholder="e.g. Chicken salad" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Text style={styles.sheetFieldLabel}>Calories</Text><TextInput value={p.foodCalories} onChangeText={(value) => p.setFoodCalories(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="e.g. 450" placeholderTextColor={colors.muted} style={styles.sheetInput} /><View style={styles.nutritionGrid}><NutritionInput label="Protein (g)" value={p.foodProtein} onChange={p.setFoodProtein} /><NutritionInput label="Carbs (g)" value={p.foodCarbs} onChange={p.setFoodCarbs} /><NutritionInput label="Fat (g)" value={p.foodFat} onChange={p.setFoodFat} /></View><Pressable disabled={p.savingMeal || p.mealSaved || p.recognizingFood} onPress={p.saveFood} style={({ pressed }) => [styles.sheetPrimary, (p.savingMeal || p.mealSaved || p.recognizingFood) && styles.sheetPrimaryDisabled, pressed && !p.savingMeal && !p.mealSaved && !p.recognizingFood && styles.pressed]}>{p.savingMeal ? <ActivityIndicator color={colors.white} /> : <Text style={styles.sheetPrimaryText}>{p.mealSaved ? "Done" : p.editingFood ? "Save changes" : "Save meal"}</Text>}</Pressable></>;
}

function WaterSheet({ p }: { p: SheetProps }) {
  return <>{p.waterSaved ? <View style={styles.successBanner}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /><Text style={styles.successText}>Water added - keep it moving.</Text></View> : null}<Text style={styles.sheetFieldLabel}>Choose an amount</Text><View style={styles.sheetOptionRow}>{[250, 500, 750].map((amount) => <Pressable key={amount} disabled={p.savingWater} onPress={() => void p.onAddWater(amount)} style={[styles.sheetOption, p.savingWater && styles.sheetOptionDisabled]}><Text style={styles.sheetOptionText}>+{amount} ml</Text></Pressable>)}</View><Text style={styles.sheetFieldLabel}>Manual amount</Text><View style={styles.waterManualRow}><TextInput value={p.waterAmount} onChangeText={(value) => p.setWaterAmount(value.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.muted} style={[styles.sheetInput, styles.waterAmountInput]} /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.waterUnitRail}>{waterUnits.map((unit) => <Pressable key={unit} onPress={() => p.setWaterUnit(unit)} style={[styles.waterUnitChip, p.waterUnit === unit && styles.waterUnitChipActive]}><Text style={[styles.waterUnitText, p.waterUnit === unit && styles.waterUnitTextActive]}>{unit}</Text></Pressable>)}</ScrollView></View><Text style={styles.sheetSubtitle}>Current intake: {p.water.toFixed(1)} L of {p.data.water.goal.toFixed(1)} L</Text><Pressable disabled={p.savingWater} onPress={() => void p.onAddManualWater()} style={({ pressed }) => [styles.sheetPrimary, p.savingWater && styles.sheetPrimaryDisabled, pressed && !p.savingWater && styles.pressed]}>{p.savingWater ? <ActivityIndicator color={colors.white} /> : <Text style={styles.sheetPrimaryText}>Save water</Text>}</Pressable><Pressable onPress={() => p.setSheet(null)} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Done</Text></Pressable></>;
}

function NutritionInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <View style={styles.nutritionInputWrap}><Text style={styles.sheetFieldLabel}>{label}</Text><TextInput value={value} onChangeText={(text) => onChange(text.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.muted} style={styles.nutritionInput} /></View>; }
function roundOne(value: number) { return Math.round(value * 10) / 10; }
const tabs = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "HUB", icon: "groups" }, { label: "Me", icon: "person-outline" }] as const;

function BottomNav({ bottom, navigation }: { bottom: number; navigation: any }) { return <View style={[styles.nav, { bottom }]}>{tabs.map((tab) => { const active = tab.label === "Fuel"; const target = tab.label === "HUB" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Fuel" && navigation.navigate("Main", { screen: target })} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View>; }

function toMealName(mealType: MealType): MealName {
  return mealType === "Snack" ? "Snacks" : mealType;
}

function convertWaterToMl(amount: number, unit: WaterUnit) {
  if (unit === "L") return Math.round(amount * 1000);
  if (unit === "oz") return Math.round(amount * 29.5735);
  if (unit === "cup") return Math.round(amount * 236.588);
  return Math.round(amount);
}

export default FuelScreen;
