import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "../../navigation";
import { useAuth } from "../../data/auth";
import { exerciseService } from "../../services/ExerciseService";
import { DailyStats } from "./components/DailyStats";
import { ExerciseCard } from "./components/ExerciseGrid";
import { SearchFilter } from "./components/SearchFilter";
import { WorkoutHero } from "./components/WorkoutHero";
import { useMoveData, type MoveExercise } from "./hooks/useMoveData";
import { colors, styles } from "./styles";
import { ExerciseFilters } from "./components/ExerciseFilters";
import { filterExercises } from "./filterExercises";

const tabs = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "HUB", icon: "groups" }, { label: "Me", icon: "person-outline" }] as const;

export function MoveScreen() {
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const columns = width < 360 || fontScale > 1.3 ? 1 : width >= 760 ? 3 : 2;
  const { data, loading, error, refresh } = useMoveData();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [savingFavorites, setSavingFavorites] = useState<string[]>([]);
  const favoriteRequests = useRef(new Set<string>());
  useFocusEffect(useCallback(() => {
    let active = true;
    setFavorites([]);
    if (user) void exerciseService.getFavorites(user.id).then((ids) => { if (active) setFavorites(ids); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id]));
  const onRefresh = useCallback(async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } }, [refresh]);
  const openExercise = useCallback((exercise: MoveExercise) => navigation.navigate("ExerciseDetail", { exerciseId: exercise.id }), [navigation]);
  const filtered = useMemo(() => filterExercises(data?.exercises ?? [], search, category, level, favorites, favoritesOnly), [data, search, category, level, favorites, favoritesOnly]);
  const resetFilters = () => { setSearch(""); setCategory("All"); setLevel("All"); };
  async function toggleFavorite(exercise: MoveExercise) {
    if (!user) { Alert.alert("Sign in required", "Sign in to save your favorite exercises."); return; }
    if (favoriteRequests.current.has(exercise.id)) return;
    favoriteRequests.current.add(exercise.id);
    setSavingFavorites([...favoriteRequests.current]);
    try {
      const marks = await exerciseService.toggleFavorite(user.id, exercise.id);
      setFavorites((ids) => marks.favorited ? [...new Set([...ids, exercise.id])] : ids.filter((id) => id !== exercise.id));
    } catch { Alert.alert("Could not save favorite", "Please try again."); }
    finally { favoriteRequests.current.delete(exercise.id); setSavingFavorites([...favoriteRequests.current]); }
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.screen}>
        <FlatList key={columns} data={fontsLoaded ? filtered : []} numColumns={columns} keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { width: "100%", maxWidth: 1000, alignSelf: "center", paddingBottom: insets.bottom + 130 * fontScale }]}
          columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined} initialNumToRender={12} windowSize={7}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          renderItem={({ item }) => <View style={{ width: columns === 1 ? "100%" : columns === 2 ? "48%" : "31.8%", marginBottom: 12 }}><ExerciseCard exercise={item} onPress={() => openExercise(item)} favorite={favorites.includes(item.id)} saving={savingFavorites.includes(item.id)} onFavorite={() => void toggleFavorite(item)} /></View>}
          ListHeaderComponent={<>
            <View style={{ height: 10 }} />
            {error ? <View style={styles.empty}><Text style={styles.emptyText}>{error}</Text><Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.heroButton}><Text style={styles.heroButtonText}>Retry</Text></Pressable></View> : null}
            {data ? <><DailyStats stats={data.stats} exerciseCatalogCount={data.exerciseCatalogCount} />{data.workout ? <WorkoutHero workout={data.workout} onStart={() => openExercise(data.workout!)} /> : <View style={styles.empty}><Text style={styles.emptyTitle}>No matching recommendation</Text><Text style={styles.emptyText}>No exercises currently match your training location, level and goal.</Text><Pressable accessibilityRole="button" onPress={() => navigation.navigate("EditOnboarding")} style={styles.heroButton}><Text style={styles.heroButtonText}>Review preferences</Text></Pressable></View>}</> : null}
            <SearchFilter search={search} onSearch={setSearch} categories={data?.categories ?? ["All", "Home", "Gym", "Studio"]} selected={category} onSelect={setCategory} onOpenFilters={() => setFiltersOpen(true)} filterActive={category !== "All" || level !== "All"} />
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>{[false, true].map((saved) => <Pressable key={String(saved)} accessibilityRole="tab" accessibilityState={{ selected: favoritesOnly === saved }} onPress={() => setFavoritesOnly(saved)} style={[styles.categoryChip, favoritesOnly === saved && styles.categoryChipActive]}><MaterialIcons name={saved ? "favorite" : "grid-view"} size={16} color={favoritesOnly === saved ? "#FFFFFF" : saved ? "#EF4444" : colors.primary} /><Text style={[styles.categoryText, favoritesOnly === saved && styles.categoryTextActive]}>{saved ? `Favorites (${favorites.length})` : "All exercises"}</Text></Pressable>)}</View>
            {level !== "All" ? <Text style={[styles.sectionCount, { marginBottom: 12 }]}>Level: {level}</Text> : null}
            <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{favoritesOnly ? "Your favorites" : "Recommended"}</Text><Text style={styles.sectionCount}>{filtered.length.toLocaleString()} exercises</Text></View>
          </>}
          ListEmptyComponent={loading || !fontsLoaded ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading exercises" /> : <View style={styles.empty}><Text style={styles.emptyTitle}>No exercises found</Text><Text style={styles.emptyText}>{favoritesOnly ? "Tap a heart to save an exercise here. Your search and filters also apply to favorites." : "Try another search or filter."}</Text><Pressable accessibilityRole="button" onPress={resetFilters} style={styles.heroButton}><Text style={styles.heroButtonText}>Reset filters</Text></Pressable></View>}
        />
        <ExerciseFilters visible={filtersOpen} location={category} level={level} count={filtered.length} onLocation={setCategory} onLevel={setLevel} onClose={() => setFiltersOpen(false)} onReset={resetFilters} />
        <View style={[styles.nav, { bottom: Math.max(insets.bottom + 16, 40) }]}>{tabs.map((tab) => { const active = tab.label === "Move"; const target = tab.label === "HUB" ? "Community" : tab.label === "Me" ? "Profile" : tab.label; return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => target !== "Move" && navigation.navigate("Main", { screen: target })} style={({ pressed }) => [styles.navItem, active && styles.navActive, pressed && styles.pressed]}><MaterialIcons name={tab.icon as never} size={22} color={active ? colors.primary : colors.muted} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{tab.label}</Text></Pressable>; })}</View>
      </View>
    </SafeAreaView>
  );
}
export default MoveScreen;
