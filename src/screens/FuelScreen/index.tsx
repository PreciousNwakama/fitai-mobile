import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { AICoachMotivation } from "./components/AICoachMotivation";
import { BottomSheet } from "./components/BottomSheet";
import { CalorieSummary } from "./components/CalorieSummary";
import { DateSelector } from "./components/DateSelector";
import { GlassCard } from "./components/GlassCard";
import { Header } from "./components/Header";
import { QuickActions } from "./components/QuickActions";
import { SearchToolbar } from "./components/SearchToolbar";
import { useFuelData, type FuelData, type MealName } from "./hooks/useFuelData";
import { colors, styles } from "./styles";

const tabs = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "Hub", icon: "groups" }, { label: "Me", icon: "person-outline" }] as const;
const meals: MealName[] = ["Breakfast", "Lunch", "Dinner", "Snacks"];
const mealIcons: Record<MealName, string> = { Breakfast: "☀️", Lunch: "🥗", Dinner: "🍽️", Snacks: "🍎" };
type SheetName = "meal" | "water" | "barcode" | "camera" | "guidance" | null;
type LoggedFood = { meal: MealName; name: string; calories: number; protein: number; carbs: number; fat: number; image?: string };

export function FuelScreen() {
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data, loading, selectedDate, dateLabel, setDate, refresh } = useFuelData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMeal, setSelectedMeal] = useState<MealName>("Breakfast");
  const [draftMeal, setDraftMeal] = useState<MealName>("Breakfast");
  const [water, setWater] = useState(0.3);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [foodProtein, setFoodProtein] = useState("");
  const [foodCarbs, setFoodCarbs] = useState("");
  const [foodFat, setFoodFat] = useState("");
  const [barcode, setBarcode] = useState("");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [loggedFoods, setLoggedFoods] = useState<LoggedFood[]>([]);
  const ambient = useSharedValue(1);

  useEffect(() => { ambient.value = withRepeat(withSequence(withTiming(1.06, { duration: 2200 }), withTiming(1, { duration: 2200 })), -1, false); }, [ambient]);
  const ambientStyle = useAnimatedStyle(() => ({ transform: [{ scale: ambient.value }], opacity: 0.65 }));
  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  const shiftDate = useCallback((amount: number) => { const date = new Date(selectedDate); date.setDate(date.getDate() + amount); setDate(date); }, [selectedDate, setDate]);
  const openMealSheet = useCallback(() => { setDraftMeal(selectedMeal); setSheet("meal"); }, [selectedMeal]);
  const chooseMeal = useCallback((meal: MealName) => { if (meal === draftMeal) return; Alert.alert("Confirm meal", `Use ${meal} for this food entry?`, [{ text: "Cancel", style: "cancel" }, { text: `Yes, ${meal}`, onPress: () => { setDraftMeal(meal); setSelectedMeal(meal); } }]); }, [draftMeal]);
  const addFood = useCallback(() => { const calories = Number(foodCalories); if (!foodName.trim() || !Number.isFinite(calories) || calories <= 0) { Alert.alert("Complete your entry", "Add a food name and calories before saving."); return; } setLoggedFoods((items) => [...items, { meal: draftMeal, name: foodName.trim(), calories: Math.round(calories), protein: Number(foodProtein) || 0, carbs: Number(foodCarbs) || 0, fat: Number(foodFat) || 0, image: capturedImage ?? undefined }]); setSelectedMeal(draftMeal); setSheet(null); setFoodName(""); setFoodCalories(""); setFoodProtein(""); setFoodCarbs(""); setFoodFat(""); setCapturedImage(null); }, [capturedImage, draftMeal, foodCalories, foodCarbs, foodFat, foodName, foodProtein]);
  const capturePhoto = useCallback(async (library = false) => { const result = library ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 }) : await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 }); if (!result.canceled) setCapturedImage(result.assets[0]?.uri ?? null); }, []);

  if (!fontsLoaded || (loading && !data)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading your fuel dashboard...</Text></View>;
  if (!data) return null;

  const totalLoggedCalories = loggedFoods.reduce((sum, item) => sum + item.calories, 0);
  const calories = { ...data.calories, consumed: data.calories.consumed + totalLoggedCalories, left: Math.max(data.calories.goal - data.calories.consumed - totalLoggedCalories, 0) };
  const macros = { protein: { ...data.macros.protein, current: data.macros.protein.current + loggedFoods.reduce((sum, item) => sum + item.protein, 0) }, carbs: { ...data.macros.carbs, current: data.macros.carbs.current + loggedFoods.reduce((sum, item) => sum + item.carbs, 0) }, fat: { ...data.macros.fat, current: data.macros.fat.current + loggedFoods.reduce((sum, item) => sum + item.fat, 0) } };
  const currentMealFoods = loggedFoods.filter((item) => item.meal === selectedMeal);

  return <SafeAreaView edges={["top"]} style={styles.safeArea}><View style={styles.screen}><Animated.View pointerEvents="none" style={[styles.ambientGlow, ambientStyle]} /><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
    <Header onNotifications={() => navigation.navigate("Notifications")} />
    <DateSelector date={dateLabel} onPrevious={() => shiftDate(-1)} onToday={() => setDate(new Date(2026, 7, 23))} onNext={() => shiftDate(1)} />
    <CalorieSummary calories={calories} macros={macros} />
    <QuickActions onLogMeal={openMealSheet} onScanFood={() => setSheet("barcode")} onAddWater={() => setSheet("water")} />
    <SearchToolbar value={search} onChangeText={setSearch} onCamera={() => setSheet("camera")} onBarcode={() => setSheet("barcode")} />
    <MealSection selectedMeal={selectedMeal} onSelectMeal={setSelectedMeal} foods={currentMealFoods} onLog={openMealSheet} dateLabel={dateLabel} />
    <WaterCard water={water} goal={data.water.goal} onDecrease={() => setWater((value) => Math.max(0, Number((value - 0.25).toFixed(2))))} onIncrease={() => setWater((value) => Math.min(data.water.goal, Number((value + 0.25).toFixed(2))))} onOpen={() => setSheet("water")} />
    <AICoachMotivation message={data.aiMessage} onPress={() => setSheet("guidance")} />
    <Animated.View entering={FadeInUp.delay(800).duration(450)}><LinearGradient colors={[colors.primary, "#4F8DDF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.motivationCard}><Text style={styles.motivationTitle}>Fuel your next win</Text><Text style={styles.motivationText}>Small, nourishing choices create momentum.</Text></LinearGradient></Animated.View>
  </ScrollView><BottomNav bottom={Math.max(insets.bottom + 16, 40)} navigation={navigation} /><FuelSheets sheet={sheet} setSheet={setSheet} data={data} draftMeal={draftMeal} chooseMeal={chooseMeal} foodName={foodName} setFoodName={setFoodName} foodCalories={foodCalories} setFoodCalories={setFoodCalories} foodProtein={foodProtein} setFoodProtein={setFoodProtein} foodCarbs={foodCarbs} setFoodCarbs={setFoodCarbs} foodFat={foodFat} setFoodFat={setFoodFat} barcode={barcode} setBarcode={setBarcode} capturedImage={capturedImage} capturePhoto={capturePhoto} addFood={addFood} water={water} setWater={setWater} /></View></SafeAreaView>;
}

function MealSection({ selectedMeal, onSelectMeal, foods, onLog, dateLabel }: { selectedMeal: MealName; onSelectMeal: (meal: MealName) => void; foods: LoggedFood[]; onLog: () => void; dateLabel: string }) {
  return <Animated.View entering={FadeInUp.delay(430).duration(450)} style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Meals</Text><Text style={styles.sectionLink}>{dateLabel.startsWith("Today") ? "Today" : dateLabel}</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealRail}>{meals.map((meal) => <Pressable key={meal} onPress={() => onSelectMeal(meal)} style={({ pressed }) => [styles.mealChip, selectedMeal === meal && styles.mealChipActive, pressed && styles.pressed]}><Text>{mealIcons[meal]}</Text><Text style={[styles.mealChipText, selectedMeal === meal && styles.mealChipTextActive]}>{meal}</Text></Pressable>)}</ScrollView><GlassCard style={styles.mealCard}>{foods.length ? foods.map((food, index) => <View key={`${food.name}-${index}`} style={styles.loggedFoodRow}>{food.image ? <Image source={{ uri: food.image }} style={styles.loggedFoodImage} /> : <View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={18} color={colors.secondary} /></View>}<View style={styles.loggedFoodCopy}><Text style={styles.mealEmptyTitle}>{food.name}</Text><Text style={styles.mealEmptyText}>{food.calories} kcal · {food.protein}g protein · {food.carbs}g carbs · {food.fat}g fat</Text></View></View>) : <><View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={22} color={colors.secondary} /></View><Text style={styles.mealEmptyTitle}>No {selectedMeal.toLowerCase()} foods logged yet</Text><Text style={styles.mealEmptyText}>Build your plate and keep your fuel visible.</Text></>}<Pressable onPress={onLog} style={({ pressed }) => [styles.addMealButton, pressed && styles.pressed]}><Text style={styles.addMealText}>+ Log food</Text></Pressable></GlassCard></Animated.View>;
}

function WaterCard({ water, goal, onDecrease, onIncrease, onOpen }: { water: number; goal: number; onDecrease: () => void; onIncrease: () => void; onOpen: () => void }) {
  return <Animated.View entering={FadeInUp.delay(540).duration(450)}><GlassCard style={styles.waterCard}><Pressable onPress={onOpen} style={styles.waterInfo}><View style={styles.waterIcon}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /></View><View><Text style={styles.waterLabel}>Hydration</Text><Text style={styles.waterValue}>{water.toFixed(1)} <Text style={styles.waterGoal}>/ {goal.toFixed(1)} L</Text></Text></View></Pressable><View style={styles.waterControls}><Pressable accessibilityRole="button" accessibilityLabel="Decrease water" onPress={onDecrease} style={({ pressed }) => [styles.waterButton, pressed && styles.pressed]}><MaterialIcons name="remove" size={18} color={colors.muted} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Add water" onPress={onIncrease} style={({ pressed }) => [styles.waterButton, styles.waterButtonPrimary, pressed && styles.pressed]}><MaterialIcons name="add" size={20} color={colors.white} /></Pressable></View><View style={styles.waterProgress}><View style={[styles.waterFill, { width: `${Math.min(water / goal, 1) * 100}%` }]} /></View></GlassCard></Animated.View>;
}

type SheetProps = { sheet: SheetName; setSheet: (sheet: SheetName) => void; data: FuelData; draftMeal: MealName; chooseMeal: (meal: MealName) => void; foodName: string; setFoodName: (value: string) => void; foodCalories: string; setFoodCalories: (value: string) => void; foodProtein: string; setFoodProtein: (value: string) => void; foodCarbs: string; setFoodCarbs: (value: string) => void; foodFat: string; setFoodFat: (value: string) => void; barcode: string; setBarcode: (value: string) => void; capturedImage: string | null; capturePhoto: (library?: boolean) => Promise<void>; addFood: () => void; water: number; setWater: Dispatch<SetStateAction<number>> };

function FuelSheets(p: SheetProps) {
  return <>
    <BottomSheet visible={p.sheet === "meal"} title="Log a meal" subtitle="Add nutrition to your selected meal" icon="restaurant" collapsible onClose={() => p.setSheet(null)}><Text style={styles.sheetFieldLabel}>Meal</Text><View style={styles.sheetOptionRow}>{meals.map((meal) => <Pressable key={meal} onPress={() => p.chooseMeal(meal)} style={[styles.sheetOption, p.draftMeal === meal && styles.sheetOptionActive]}><Text style={[styles.sheetOptionText, p.draftMeal === meal && styles.sheetOptionTextActive]}>{meal}</Text></Pressable>)}</View><Text style={styles.sheetFieldLabel}>Food name</Text><TextInput value={p.foodName} onChangeText={p.setFoodName} placeholder="e.g. Chicken salad" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Text style={styles.sheetFieldLabel}>Calories</Text><TextInput value={p.foodCalories} onChangeText={(value) => p.setFoodCalories(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="e.g. 450" placeholderTextColor={colors.muted} style={styles.sheetInput} /><View style={styles.nutritionGrid}><NutritionInput label="Protein (g)" value={p.foodProtein} onChange={p.setFoodProtein} /><NutritionInput label="Carbs (g)" value={p.foodCarbs} onChange={p.setFoodCarbs} /><NutritionInput label="Fat (g)" value={p.foodFat} onChange={p.setFoodFat} /></View><Pressable onPress={p.addFood} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Save meal</Text></Pressable></BottomSheet>
    <BottomSheet visible={p.sheet === "water"} title="Add water" subtitle="Keep your hydration moving" icon="water-drop" onClose={() => p.setSheet(null)}><Text style={styles.sheetFieldLabel}>Choose an amount</Text><View style={styles.sheetOptionRow}>{[250, 500, 750].map((amount) => <Pressable key={amount} onPress={() => { p.setWater((value) => Math.min(p.data.water.goal, Number((value + amount / 1000).toFixed(2)))); p.setSheet(null); }} style={styles.sheetOption}><Text style={styles.sheetOptionText}>+{amount} ml</Text></Pressable>)}</View><Text style={styles.sheetSubtitle}>Current intake: {p.water.toFixed(1)} L of {p.data.water.goal.toFixed(1)} L</Text><Pressable onPress={() => p.setSheet(null)} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Done</Text></Pressable></BottomSheet>
    <BottomSheet visible={p.sheet === "barcode"} title="Scan food" subtitle="Capture a barcode or enter it manually" icon="qr-code-scanner" onClose={() => p.setSheet(null)}><View style={styles.scannerPreview}><View style={styles.scanFrame}><View style={styles.scanCorner} /><View style={[styles.scanCorner, styles.scanCornerTopRight]} /><View style={[styles.scanCorner, styles.scanCornerBottomLeft]} /><View style={[styles.scanCorner, styles.scanCornerBottomRight]} /><MaterialIcons name="qr-code-scanner" size={34} color={colors.secondary} /></View><Text style={styles.scannerText}>Aim at a food barcode to identify it</Text></View><Text style={styles.sheetFieldLabel}>Barcode number</Text><TextInput value={p.barcode} onChangeText={(value) => p.setBarcode(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="Enter barcode manually" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Pressable onPress={() => { p.setFoodName("Scanned food"); p.setFoodCalories("320"); p.setSheet("meal"); }} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Look up food</Text></Pressable><Pressable onPress={() => p.setSheet("camera")} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Use camera instead</Text></Pressable></BottomSheet>
    <BottomSheet visible={p.sheet === "camera"} title="Photo log" subtitle="Capture a meal and add an estimate" icon="photo-camera" onClose={() => p.setSheet(null)}><View style={styles.cameraPreview}>{p.capturedImage ? <Image source={{ uri: p.capturedImage }} style={styles.capturedImage} /> : <><MaterialIcons name="photo-camera" size={36} color={colors.primary} /><Text style={styles.scannerText}>Capture a meal photo here</Text></>}</View><View style={styles.sheetOptionRow}><Pressable onPress={() => void p.capturePhoto(false)} style={styles.sheetOption}><MaterialIcons name="camera-alt" size={18} color={colors.primary} /><Text style={styles.sheetOptionText}>Take photo</Text></Pressable><Pressable onPress={() => void p.capturePhoto(true)} style={styles.sheetOption}><MaterialIcons name="photo-library" size={18} color={colors.primary} /><Text style={styles.sheetOptionText}>Gallery</Text></Pressable></View><Pressable onPress={() => { p.setFoodName("Photo meal estimate"); p.setFoodCalories("320"); p.setSheet("meal"); }} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Continue with photo</Text></Pressable></BottomSheet>
    <BottomSheet visible={p.sheet === "guidance"} title="Fuel guidance" subtitle="A small plan for the rest of today" icon="auto-awesome" onClose={() => p.setSheet(null)}><View style={styles.guidanceRow}><MaterialIcons name="restaurant" size={22} color={colors.orange} /><Text style={styles.guidanceText}>Pair your next meal with a lean protein and colourful produce.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /><Text style={styles.guidanceText}>Add one glass of water before your next snack.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="check-circle" size={22} color={colors.success} /><Text style={styles.guidanceText}>Your logged protein is a great start—keep the streak going.</Text></View><Pressable onPress={() => p.setSheet(null)} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Got it</Text></Pressable></BottomSheet>
  </>;
}

function NutritionInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <View style={styles.nutritionInputWrap}><Text style={styles.sheetFieldLabel}>{label}</Text><TextInput value={value} onChangeText={(text) => onChange(text.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.muted} style={styles.nutritionInput} /></View>; }
function BottomNav({ bottom, navigation }: { bottom: number; navigation: any }) { return <View style={[styles.nav, { bottom }]}>{tabs.map((tab) => { const active = tab.label === "Fuel"; const target = tab.label === "Hub" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Fuel" && navigation.navigate(target)} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View>; }

export default FuelScreen;
