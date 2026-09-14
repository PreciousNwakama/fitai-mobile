import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { AIInsightCard } from "./components/AIInsightCard";
import { DateStrip } from "./components/DateStrip";
import { Header } from "./components/Header";
import { MotivationalCard } from "./components/MotivationalCard";
import { WorkoutSync } from "./components/WorkoutSync";
import { NetEnergyCard } from "./components/NetEnergyCard";
import { QuickMetrics } from "./components/QuickMetrics";
import { RecentActivity } from "./components/RecentActivity";
import { StepRing } from "./components/StepRing";
import { WeightCard } from "./components/WeightCard";
import { useTodayData } from "./hooks/useTodayData";
import { colors, styles } from "./styles";
import { useAuth } from "../../data/auth";
import { useProfile } from "../../data/profile";
import { updateProfileWeight } from "../../services/ProfileService";


export function TodayScreen() {
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { updateCachedProfile } = useProfile();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const { data, loading, refresh, error } = useTodayData(selectedDate);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  // Keep every hook above the loading/empty returns. The font/data loading
  // phases render more than once, so conditional hooks here would change the
  // hook order and crash with "Rendered more hooks than during the previous
  // render" on the preview APK.
  const dayData = data;
  const insightSlides = useMemo(() => [
    { icon: "directions-walk" as const, title: "Step target", message: `${Math.max((dayData?.steps.goal ?? 0) - (dayData?.steps.current ?? 0), 0).toLocaleString()} steps to go. A short walk after lunch will keep you on track.`, accent: colors.primary },
    { icon: "restaurant" as const, title: "Food reminder", message: "Your next food window is coming up soon. A balanced meal will help you keep your energy steady.", accent: colors.orange },
    { icon: "fitness-center" as const, title: "Move with intention", message: "You have time for a focused workout today. Even 20 minutes counts toward your bigger goal.", accent: colors.secondary },
    { icon: "groups" as const, title: "Reflect and inspire", message: "Review your progress, check your chats, and leave an encouraging note for someone in the community.", accent: "#A855F7" }
  ], [dayData?.steps.current, dayData?.steps.goal]);

  if (!fontsLoaded || (loading && !data)) {
    return <View style={styles.loading}><ActivityIndicator color={colors.primary} size="small" /><Text style={styles.loadingText}>Loading your dashboard...</Text></View>;
  }

  if (!data || !dayData) return <View style={styles.loading}><Text style={styles.loadingText}>{error ?? "Could not load your dashboard."}</Text></View>;

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.screen}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
          <Header name={data.user.name} avatar={data.user.avatar} onNotifications={() => navigation.navigate("Notifications")} />
          <DateStrip selectedDate={selectedDate} onSelect={setSelectedDate} onToday={() => setSelectedDate(new Date())} />
          <WeightCard
            weight={dayData.weight}
            onSave={async (weightKg) => {
              if (!user) {
                return;
              }
              await updateProfileWeight(user.id, weightKg);
              updateCachedProfile({ weightKg });
            }}
          />
          <StepRing current={dayData.steps.current} goal={dayData.steps.goal} percentage={dayData.steps.percentage} />
          <QuickMetrics metrics={dayData.metrics} />
          <NetEnergyCard netEnergy={dayData.netEnergy} />
          <RecentActivity activities={dayData.activities} />
          <WorkoutSync />
          <AIInsightCard slides={insightSlides} />
          <MotivationalCard />
        </ScrollView>
        <BottomNav bottomOffset={Math.max(insets.bottom + 16, 40)} />
      </View>
    </SafeAreaView>
  );
}

const tabs = [
  { label: "Today", icon: "today" },
  { label: "Fuel", icon: "restaurant" },
  { label: "Move", icon: "directions-run" },
  { label: "HUB", icon: "groups" },
  { label: "Me", icon: "person-outline" }
] as const;

function BottomNav({ bottomOffset }: { bottomOffset: number }) {
  const navigation = useNavigation<any>();
  return (
    <View style={[styles.nav, { bottom: bottomOffset }]}>
      {tabs.map((tab) => {
        const isActive = tab.label === "Today";
        const target = tab.label === "HUB" ? "Community" : tab.label === "Me" ? "Profile" : tab.label;
        return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: isActive }} onPress={() => target !== "Today" && navigation.navigate("Main", { screen: target })} style={({ pressed }) => [styles.navItem, isActive && styles.navActive, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name={tab.icon as never} size={22} color={isActive ? colors.primary : colors.muted} /><Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{tab.label}</Text></Pressable>;
      })}
    </View>
  );
}

export default TodayScreen;
