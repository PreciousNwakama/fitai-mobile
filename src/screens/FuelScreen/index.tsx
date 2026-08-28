import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInUp } from "react-native-reanimated";
import { AICoachMotivation } from "./components/AICoachMotivation";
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

  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  const shiftDate = useCallback((amount: number) => { const date = new Date(selectedDate); date.setDate(date.getDate() + amount); setDate(date); }, [selectedDate, setDate]);

  if (!fontsLoaded || (loading && !data)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading your fuel dashboard...</Text></View>;
  if (!data) return null;

  return <SafeAreaView edges={["top"]} style={styles.safeArea}><View style={styles.screen}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
    <Header onNotifications={() => navigation.navigate("Notifications")} />
    <DateSelector date={dateLabel} onPrevious={() => shiftDate(-1)} onToday={() => setDate(new Date(2026, 7, 23))} onNext={() => shiftDate(1)} />
    <CalorieSummary calories={data.calories} macros={data.macros} />
    <QuickActions onLogMeal={() => undefined} onScanFood={() => navigation.navigate("FoodScanner")} onAddWater={() => setWater((value) => Math.min(data.water.goal, Number((value + 0.25).toFixed(2))))} />
    <SearchToolbar value={search} onChangeText={setSearch} onCamera={() => undefined} onBarcode={() => navigation.navigate("FoodScanner")} />
    <Animated.View entering={FadeInUp.delay(430).duration(450)} style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Meals</Text><Text style={styles.sectionLink}>Today</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mealRail}>{(Object.keys(data.meals) as MealName[]).map((meal) => <Pressable key={meal} onPress={() => setSelectedMeal(meal)} style={({ pressed }) => [styles.mealChip, selectedMeal === meal && styles.mealChipActive, pressed && styles.pressed]}><Text>{mealIcons[meal]}</Text><Text style={[styles.mealChipText, selectedMeal === meal && styles.mealChipTextActive]}>{meal}</Text></Pressable>)}</ScrollView><GlassCard style={styles.mealCard}><View style={styles.mealEmptyIcon}><MaterialIcons name="restaurant" size={22} color={colors.secondary} /></View><Text style={styles.mealEmptyTitle}>No {selectedMeal.toLowerCase()} foods logged yet</Text><Text style={styles.mealEmptyText}>Build your plate and keep your fuel visible.</Text><Pressable onPress={() => undefined} style={({ pressed }) => [styles.addMealButton, pressed && styles.pressed]}><Text style={styles.addMealText}>+ Log food</Text></Pressable></GlassCard></Animated.View>
    <Animated.View entering={FadeInUp.delay(540).duration(450)}><GlassCard style={styles.waterCard}><View style={styles.waterInfo}><View style={styles.waterIcon}><MaterialIcons name="water-drop" size={22} color={colors.secondary} /></View><View><Text style={styles.waterLabel}>Hydration</Text><Text style={styles.waterValue}>{water.toFixed(1)} <Text style={styles.waterGoal}>/ {data.water.goal.toFixed(1)} L</Text></Text></View></View><View style={styles.waterControls}><Pressable onPress={() => setWater((value) => Math.max(0, Number((value - 0.25).toFixed(2))))} style={({ pressed }) => [styles.waterButton, pressed && styles.pressed]}><MaterialIcons name="remove" size={18} color={colors.muted} /></Pressable><Pressable onPress={() => setWater((value) => Math.min(data.water.goal, Number((value + 0.25).toFixed(2))))} style={({ pressed }) => [styles.waterButton, styles.waterButtonPrimary, pressed && styles.pressed]}><MaterialIcons name="add" size={20} color={colors.white} /></Pressable></View><View style={styles.waterProgress}><View style={[styles.waterFill, { width: `${Math.min(water / data.water.goal, 1) * 100}%` }]} /></View></GlassCard></Animated.View>
    <AICoachMotivation message={data.aiMessage} onPress={() => undefined} />
    <Animated.View entering={FadeInUp.delay(800).duration(450)}><LinearGradient colors={[colors.primary, "#4F8DDF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.motivationCard}><Text style={styles.motivationTitle}>Fuel your next win</Text><Text style={styles.motivationText}>Small, nourishing choices create momentum.</Text></LinearGradient></Animated.View>
  </ScrollView><View style={[styles.nav, { bottom: Math.max(insets.bottom + 16, 40) }]}>{tabs.map((tab) => { const active = tab.label === "Fuel"; const target = tab.label === "Hub" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Fuel" && navigation.navigate(target)} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View></View></SafeAreaView>;
}

export default FuelScreen;

