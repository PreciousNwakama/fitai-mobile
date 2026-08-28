import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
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
import { useFuelData, type MealName } from "./hooks/useFuelData";
import { colors, styles } from "./styles";

const tabs = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "Hub", icon: "groups" }, { label: "Me", icon: "person-outline" }] as const;
const mealIcons: Record<MealName, string> = { Breakfast: "☀️", Lunch: "🥗", Dinner: "🍽️", Snacks: "🍎" };

export function FuelScreen() {
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data, loading, selectedDate, dateLabel, setDate, refresh } = useFuelData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMeal, setSelectedMeal] = useState<MealName>("Breakfast");
  const [water, setWater] = useState(0.3);
  const [sheet, setSheet] = useState<"meal" | "water" | "barcode" | "camera" | "guidance" | null>(null);
  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [barcode, setBarcode] = useState("");
  const [loggedFoods, setLoggedFoods] = useState<Array<{ meal: MealName; name: string; calories: number }>>([]);
  const ambient = useSharedValue(1);

  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  const shiftDate = useCallback((amount: number) => { const date = new Date(selectedDate); date.setDate(date.getDate() + amount); setDate(date); }, [selectedDate, setDate]);
  const addFood = useCallback((name: string, calories: string) => { const parsed = Number(calories); if (!name.trim() || !Number.isFinite(parsed) || parsed <= 0) return; setLoggedFoods((items) => [...items, { meal: selectedMeal, name: name.trim(), calories: Math.round(parsed) }]); setSheet(null); setFoodName(""); setFoodCalories(""); }, [selectedMeal]);
  useEffect(() => { ambient.value = withRepeat(withSequence(withTiming(1.06, { duration: 2200 }), withTiming(1, { duration: 2200 })), -1, false); }, [ambient]);
  const ambientStyle = useAnimatedStyle(() => ({ transform: [{ scale: ambient.value }], opacity: 0.65 }));

  if (!fontsLoaded || (loading && !data)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading your fuel dashboard...</Text></View>;
  if (!data) return null;

  const currentMealFoods = loggedFoods.filter((item) => item.meal === selectedMeal);
  const consumed = data.calories.consumed + loggedFoods.reduce((sum, item) => sum + item.calories, 0);
  const calories = { ...data.calories, consumed, left: Math.max(data.calories.goal - consumed, 0) };

  return <SafeAreaView edges={["top"]} style={styles.safeArea}><View style={styles.screen}><Animated.View pointerEvents="none" style={[styles.ambientGlow, ambientStyle]} /><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
    <Header onNotifications={() => navigation.navigate("Notifications")} />
    <DateSelector date={dateLabel} onPrevious={() => shiftDate(-1)} onToday={() => setDate(new Date(2026, 7, 23))} onNext={() => shiftDate(1)} />
    <CalorieSummary calories={calories} macros={data.macros} />
    <QuickActions onLogMeal={() => setSheet("meal")} onScanFood={() => setSheet("barcode")} onAddWater={() => setSheet("water")} />
    <SearchToolbar value={search} onChangeText={setSearch} onCamera={() => setSheet("camera")} onBarcode={() => setSheet("barcode")} />
    <Animated.View entering={FadeInUp.delay(430).duration(450)} style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Meals</Text><Text style={styles.sectionLink}>{selectedDate.getTime() === new Date(2026, 7, 23).getTime() ? "Today" : dateLabel}</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealRail}>{(Object.keys(data.meals) as MealName[]).map((meal) => <Pressable key={meal} onPress={() => setSelectedMeal(meal)} style={({ pressed }) => [styles.mealChip, selectedMeal === meal && styles.mealChipActive, pressed && styles.pressed]}><Text>{mealIcons[meal]}</Text><Text style={[styles.mealChipText, selectedMeal === meal && styles.mealChipTextActive]}>{meal}</Text></Pressable>)}</ScrollView><GlassCard style={styles.mealCard}>{currentMealFoods.length ? currentMealFoods.map((food, index) => <View key={`${food.name}-${index}`} style={styles.loggedFoodRow}><View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={18} color={colors.secondary} /></View><View style={styles.loggedFoodCopy}><Text style={styles.mealEmptyTitle}>{food.name}</Text><Text style={styles.mealEmptyText}>{food.calories} kcal · logged just now</Text></View></View>) : <><View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={22} color={colors.secondary} /></View><Text style={styles.mealEmptyTitle}>No {selectedMeal.toLowerCase()} foods logged yet</Text><Text style={styles.mealEmptyText}>Build your plate and keep your fuel visible.</Text></>}<Pressable onPress={() => setSheet("meal")} style={({ pressed }) => [styles.addMealButton, pressed && styles.pressed]}><Text style={styles.addMealText}>+ Log food</Text></Pressable></GlassCard></Animated.View>
    <Animated.View entering={FadeInUp.delay(540).duration(450)}><GlassCard style={styles.waterCard}><View style={styles.waterInfo}><View style={styles.waterIcon}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /></View><View><Text style={styles.waterLabel}>Hydration</Text><Text style={styles.waterValue}>{water.toFixed(1)} <Text style={styles.waterGoal}>/ {data.water.goal.toFixed(1)} L</Text></Text></View></View><View style={styles.waterControls}><Pressable onPress={() => setWater((value) => Math.max(0, Number((value - 0.25).toFixed(2))))} style={({ pressed }) => [styles.waterButton, pressed && styles.pressed]}><MaterialIcons name="remove" size={18} color={colors.muted} /></Pressable><Pressable onPress={() => setWater((value) => Math.min(data.water.goal, Number((value + 0.25).toFixed(2))))} style={({ pressed }) => [styles.waterButton, styles.waterButtonPrimary, pressed && styles.pressed]}><MaterialIcons name="add" size={20} color={colors.white} /></Pressable></View><View style={styles.waterProgress}><View style={[styles.waterFill, { width: `${Math.min(water / data.water.goal, 1) * 100}%` }]} /></View></GlassCard></Animated.View>
    <AICoachMotivation message={data.aiMessage} onPress={() => setSheet("guidance")} />
    <Animated.View entering={FadeInUp.delay(800).duration(450)}><LinearGradient colors={[colors.primary, "#4F8DDF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.motivationCard}><Text style={styles.motivationTitle}>Fuel your next win</Text><Text style={styles.motivationText}>Small, nourishing choices create momentum.</Text></LinearGradient></Animated.View>
  </ScrollView><View style={[styles.nav, { bottom: Math.max(insets.bottom + 16, 40) }]}>{tabs.map((tab) => { const active = tab.label === "Fuel"; const target = tab.label === "Hub" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Fuel" && navigation.navigate(target)} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View>
  <BottomSheet visible={sheet === "meal"} title="Log a meal" subtitle="Add a quick entry to your selected meal" icon="restaurant" onClose={() => setSheet(null)}><Text style={styles.sheetFieldLabel}>Meal</Text><View style={styles.sheetOptionRow}>{(Object.keys(data.meals) as MealName[]).map((meal) => <Pressable key={meal} onPress={() => setSelectedMeal(meal)} style={[styles.sheetOption, selectedMeal === meal && styles.sheetOptionActive]}><Text style={[styles.sheetOptionText, selectedMeal === meal && styles.sheetOptionTextActive]}>{meal}</Text></Pressable>)}</View><Text style={styles.sheetFieldLabel}>Food name</Text><TextInput value={foodName} onChangeText={setFoodName} placeholder="e.g. Chicken salad" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Text style={styles.sheetFieldLabel}>Calories</Text><TextInput value={foodCalories} onChangeText={(value) => setFoodCalories(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="e.g. 450" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Pressable onPress={() => addFood(foodName, foodCalories)} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Save meal</Text></Pressable></BottomSheet>
  <BottomSheet visible={sheet === "water"} title="Add water" subtitle="Keep your hydration moving" icon="water-drop" onClose={() => setSheet(null)}><Text style={styles.sheetFieldLabel}>Choose an amount</Text><View style={styles.sheetOptionRow}>{[250, 500, 750].map((amount) => <Pressable key={amount} onPress={() => { setWater((value) => Math.min(data.water.goal, Number((value + amount / 1000).toFixed(2)))); setSheet(null); }} style={styles.sheetOption}><Text style={styles.sheetOptionText}>+{amount} ml</Text></Pressable>)}</View><Text style={styles.sheetSubtitle}>Current intake: {water.toFixed(1)} L of {data.water.goal.toFixed(1)} L</Text><Pressable onPress={() => setSheet(null)} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Done</Text></Pressable></BottomSheet>
  <BottomSheet visible={sheet === "barcode"} title="Scan food" subtitle="Search a barcode or enter it manually" icon="qr-code-scanner" onClose={() => setSheet(null)}><View style={styles.scannerPreview}><MaterialIcons name="qr-code-scanner" size={42} color={colors.secondary} /><Text style={styles.scannerText}>Point your camera at a food barcode</Text></View><Text style={styles.sheetFieldLabel}>Barcode number</Text><TextInput value={barcode} onChangeText={(value) => setBarcode(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="Enter barcode manually" placeholderTextColor={colors.muted} style={styles.sheetInput} /><Pressable onPress={() => { setFoodName("Scanned food"); setFoodCalories("320"); setSheet("meal"); }} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Look up food</Text></Pressable><Pressable onPress={() => setSheet("camera")} style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}><Text style={styles.sheetSecondaryText}>Use camera instead</Text></Pressable></BottomSheet>
  <BottomSheet visible={sheet === "camera"} title="Photo log" subtitle="Capture a meal and add an estimate" icon="photo-camera" onClose={() => setSheet(null)}><View style={styles.cameraPreview}><MaterialIcons name="photo-camera" size={36} color={colors.primary} /><Text style={styles.scannerText}>Your camera preview will appear here</Text></View><Text style={styles.sheetSubtitle}>For this UI preview, use a sample estimate to continue.</Text><Pressable onPress={() => { setFoodName("Photo meal estimate"); setFoodCalories("320"); setSheet("meal"); }} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Use sample estimate</Text></Pressable></BottomSheet>
  <BottomSheet visible={sheet === "guidance"} title="Fuel guidance" subtitle="A small plan for the rest of today" icon="auto-awesome" onClose={() => setSheet(null)}><View style={styles.guidanceRow}><MaterialIcons name="restaurant" size={22} color={colors.orange} /><Text style={styles.guidanceText}>Pair your next meal with a lean protein and colourful produce.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /><Text style={styles.guidanceText}>Add one glass of water before your next snack.</Text></View><View style={styles.guidanceRow}><MaterialIcons name="check-circle" size={22} color={colors.success} /><Text style={styles.guidanceText}>Your logged protein is a great start—keep the streak going.</Text></View><Pressable onPress={() => setSheet(null)} style={({ pressed }) => [styles.sheetPrimary, pressed && styles.pressed]}><Text style={styles.sheetPrimaryText}>Got it</Text></Pressable></BottomSheet>
  </View></SafeAreaView>;
}

export default FuelScreen;
