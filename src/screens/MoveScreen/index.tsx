import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { DailyStats } from "./components/DailyStats";
import { ExerciseGrid } from "./components/ExerciseGrid";
import { SearchFilter } from "./components/SearchFilter";
import { WorkoutHero } from "./components/WorkoutHero";
import { useMoveData } from "./hooks/useMoveData";
import type { MoveExercise } from "./hooks/useMoveData";
import { colors, styles } from "./styles";

const tabs = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "Hub", icon: "groups" }, { label: "Me", icon: "person-outline" }] as const;

export function MoveScreen() {
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data, loading, refresh } = useMoveData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  const openExercise = useCallback((exercise: MoveExercise) => navigation.navigate("ExerciseDetail", { exerciseId: exercise.id }), [navigation]);
  const filtered = useMemo(() => { if (!data) return []; const query = search.trim().toLowerCase(); return data.exercises.filter((exercise) => (!query || `${exercise.name} ${exercise.type} ${exercise.equipment}`.toLowerCase().includes(query)) && (category === "All" || (category === "Home" && exercise.equipment === "Home") || (category === "Gym" && exercise.equipment === "Dumbbell") || (category === "Studio" && exercise.type === "Core"))); }, [category, data, search]);

  if (!fontsLoaded || (loading && !data)) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading your movement dashboard...</Text></View>;
  if (!data) return null;

  const hasFilters = Boolean(search.trim()) || category !== "All";
  const catalogLabel = formatExerciseCount(data.exerciseCatalogCount);

  return <SafeAreaView edges={["top"]} style={styles.safeArea}><View style={styles.screen}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}><View style={{ height: 10 }} /><DailyStats stats={data.stats} exerciseCatalogCount={data.exerciseCatalogCount} /><WorkoutHero workout={data.workout} onStart={() => openExercise({ id: "workout-of-day", name: data.workout.title, level: data.workout.level as MoveExercise["level"], type: "Full Body", equipment: "Bodyweight", duration: data.workout.duration, calories: data.stats.calories, image: data.workout.image })} /><SearchFilter search={search} onSearch={setSearch} categories={data.categories} selected={category} onSelect={setCategory} onReset={() => { setSearch(""); setCategory("All"); }} /><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recommended</Text><Text style={styles.sectionCount}>{hasFilters ? `${filtered.length} shown` : `${catalogLabel} exercises`}</Text></View>{filtered.length ? <ExerciseGrid exercises={filtered} onPress={openExercise} /> : <View style={styles.empty}><MaterialIcons name="search-off" size={28} color={colors.primary} /><Text style={styles.emptyTitle}>No exercises found</Text><Text style={styles.emptyText}>Try another search or filter.</Text><Pressable onPress={() => { setSearch(""); setCategory("All"); }} style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}><Text style={styles.heroButtonText}>Reset filters</Text></Pressable></View>}</ScrollView><View style={[styles.nav, { bottom: Math.max(insets.bottom + 16, 40) }]}>{tabs.map((tab) => { const active = tab.label === "Move"; const target = tab.label === "Hub" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Move" && navigation.navigate(target)} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View></View></SafeAreaView>;
}

function formatExerciseCount(count: number) {
  return count.toLocaleString("en-US");
}

export default MoveScreen;
