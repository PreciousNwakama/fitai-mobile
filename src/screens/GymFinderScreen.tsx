import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, LocateFixed, MapPin, Navigation, Search, Settings, SlidersHorizontal, Star } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Dimensions, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import {
  buildDirectionsUrl,
  filterGymLocations,
  getGymLocationsWithStatus,
  gymCategories,
  type GymCategory,
  type GymWithStatus
} from "../data/gymFinder";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { formatLocalizedNumber, formatLocalizedTime } from "../utils/localeFormat";

const { height } = Dimensions.get("window");

const gymImages = [
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1593079831268-3381b0db4a77?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1556817411-31ae72fa3ea0?auto=format&fit=crop&w=900&q=80"
];

export function GymFinderScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gyms = useMemo(() => getGymLocationsWithStatus(), []);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<GymCategory>("All");
  const [selectedGymId, setSelectedGymId] = useState(gyms[0]?.id);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [mapsStatus, setMapsStatus] = useState<string>();
  const sheetAnim = useRef(new Animated.Value(1)).current;

  const filteredGyms = useMemo(
    () => filterGymLocations(gyms, { query, category: selectedCategory }),
    [gyms, query, selectedCategory]
  );
  const selectedGym = filteredGyms.find((gym) => gym.id === selectedGymId) ?? filteredGyms[0] ?? gyms[0];

  useEffect(() => {
    if (filteredGyms.length && !filteredGyms.some((gym) => gym.id === selectedGymId)) {
      setSelectedGymId(filteredGyms[0].id);
    }
  }, [filteredGyms, selectedGymId]);

  function toggleSheet() {
    HapticService.selection();
    const nextExpanded = !sheetExpanded;
    setSheetExpanded(nextExpanded);
    Animated.spring(sheetAnim, {
      toValue: nextExpanded ? 1 : 0,
      useNativeDriver: true,
      damping: 20,
      mass: 1,
      stiffness: 90
    }).start();
  }

  function resetSearch() {
    HapticService.selection();
    setQuery("");
    setSelectedCategory("All");
    setMapsStatus(t("gymFinder.filtersReset", { defaultValue: "Showing all nearby training options." }));
  }

  async function openDirections(gym: GymWithStatus) {
    const url = buildDirectionsUrl(gym, Platform.OS);

    try {
      HapticService.impactLight();
      SoundService.play("tap");
      await Linking.openURL(url);
      setMapsStatus(t("gymFinder.openingDirections", { name: getLocalizedGymName(t, gym), defaultValue: `Opening directions to ${gym.name}.` }));
    } catch {
      setMapsStatus(t("gymFinder.mapsFailed", { defaultValue: "Could not open maps from this preview runtime." }));
    }
  }

  const sheetTransform = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [height * 0.68, height * 0.24]
  });

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.mapContainer}>
        <LinearGradient colors={["#E8EEF6", "#F8FAFC"]} style={StyleSheet.absoluteFill} />
        <View style={styles.mapBlockOne} />
        <View style={styles.mapBlockTwo} />
        <View style={styles.mapBlockThree} />
        <View style={[styles.mapRoad, styles.mapRoadPrimary]} />
        <View style={[styles.mapRoad, styles.mapRoadSecondary]} />
        <View style={[styles.mapRoad, styles.mapRoadTertiary]} />
        <View style={styles.mapRiver} />

        <View style={styles.userLocation}>
          <View style={styles.userLocationPulse} />
          <View style={styles.userLocationDot} />
        </View>

        {filteredGyms.map((gym, index) => {
          const selected = selectedGym?.id === gym.id;

          return (
            <Pressable
              key={gym.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                HapticService.selection();
                setSelectedGymId(gym.id);
                if (!sheetExpanded) {
                  toggleSheet();
                }
              }}
              style={[
                styles.gymPin,
                {
                  top: `${21 + ((index * 17) % 54)}%`,
                  left: `${13 + ((index * 23) % 68)}%`
                },
                selected && styles.gymPinSelected
              ]}
            >
              {selected ? (
                <BlurView intensity={20} tint="light" style={styles.gymPinTooltip}>
                  <Text numberOfLines={1} style={styles.gymPinTooltipText}>{getLocalizedGymName(t, gym)}</Text>
                </BlurView>
              ) : null}
              <LinearGradient colors={selected ? ["#3B82F6", "#8B5CF6"] : ["#0A1E3D", "#334155"]} style={styles.gymPinIcon}>
                <MapPin color="#ffffff" fill="#ffffff" size={17} strokeWidth={2.5} />
              </LinearGradient>
            </Pressable>
          );
        })}

        <View style={styles.topControls}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <ChevronLeft color="#0A1E3D" size={22} strokeWidth={2.5} />
            </Pressable>
            <BlurView intensity={22} tint="light" style={styles.headerTitlePill}>
              <Text numberOfLines={1} style={styles.headerTitleText}>{t("gymFinder.title", { defaultValue: "Find Gyms" })}</Text>
              <Text numberOfLines={1} style={styles.headerSubtitleText}>{t("gymFinder.mapSearch", { defaultValue: "Gyms, studios and fitness centers" })}</Text>
            </BlurView>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Bell color="#0A1E3D" size={19} strokeWidth={2.4} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Settings")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Settings color="#0A1E3D" size={19} strokeWidth={2.4} />
            </Pressable>
          </View>

          <BlurView intensity={24} tint="light" style={styles.searchBar}>
            <Search color="#64748B" size={18} strokeWidth={2.4} />
            <TextInput
              style={styles.searchInput}
              placeholder={t("gymFinder.search", { defaultValue: "Search location, gym, studio..." })}
              placeholderTextColor="#94A3B8"
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            <Pressable accessibilityRole="button" onPress={resetSearch} style={({ pressed }) => [styles.locateButton, pressed && styles.pressed]}>
              <LocateFixed color="#3B82F6" size={18} strokeWidth={2.5} />
            </Pressable>
          </BlurView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            {gymCategories.map((category) => (
              <Pressable
                key={category}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedCategory === category }}
                onPress={() => {
                  HapticService.selection();
                  setSelectedCategory(category);
                }}
                style={({ pressed }) => [styles.categoryPill, selectedCategory === category && styles.categoryPillActive, pressed && styles.pressed]}
              >
                <Text style={[styles.categoryPillText, selectedCategory === category && styles.categoryPillTextActive]}>{getLocalizedGymCategory(t, category)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Pressable accessibilityRole="button" onPress={toggleSheet} style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
          <BlurView intensity={22} tint="light" style={styles.filterButtonBlur}>
            <SlidersHorizontal color="#0A1E3D" size={23} strokeWidth={2.5} />
          </BlurView>
        </Pressable>

        {mapsStatus ? (
          <BlurView intensity={22} tint="light" style={styles.statusToast}>
            <Text style={styles.statusToastText}>{mapsStatus}</Text>
          </BlurView>
        ) : null}
      </View>

      <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: sheetTransform }] }]}>
        <BlurView intensity={32} tint="light" style={styles.bottomSheetBlur}>
          <Pressable accessibilityRole="button" onPress={toggleSheet} style={styles.sheetHandle}>
            <View style={styles.sheetHandleBar} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitle}>{t("gymFinder.nearby", { defaultValue: "Nearby options" })}</Text>
                <Text style={styles.sheetSubtitle}>
                  {query.trim()
                    ? t("gymFinder.searchingNear", { query, defaultValue: `Searching near ${query}` })
                    : selectedCategory === "All"
                      ? t("gymFinder.allTrainingOptions", { defaultValue: "All training options" })
                      : getLocalizedGymCategory(t, selectedCategory)}
                </Text>
              </View>
              <View style={styles.sheetCountPill}>
                <Text style={styles.sheetCount}>{t("gymFinder.results", { count: filteredGyms.length, defaultValue: `${filteredGyms.length} results` })}</Text>
              </View>
            </View>
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
            {filteredGyms.length ? (
              filteredGyms.map((gym, index) => (
                <GymCard
                  key={gym.id}
                  gym={gym}
                  language={i18n.language}
                  imageUrl={gymImages[index % gymImages.length]}
                  selected={selectedGym?.id === gym.id}
                  onSelect={() => {
                    HapticService.selection();
                    setSelectedGymId(gym.id);
                  }}
                  onDirections={() => openDirections(gym)}
                />
              ))
            ) : (
              <BlurView intensity={24} tint="light" style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{t("gymFinder.noGyms", { defaultValue: "No gyms found" })}</Text>
                <Text style={styles.emptyText}>{t("gymFinder.noGymsSub", { defaultValue: "Try a nearby area, studio name, or training type." })}</Text>
              </BlurView>
            )}
            <View style={styles.sheetBottomSpacer} />
          </ScrollView>
        </BlurView>
      </Animated.View>
    </AppScreen>
  );
}

function GymCard({
  gym,
  language,
  imageUrl,
  selected,
  onSelect,
  onDirections
}: {
  gym: GymWithStatus;
  language: string;
  imageUrl: string;
  selected: boolean;
  onSelect: () => void;
  onDirections: () => void;
}) {
  const { t } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <BlurView intensity={24} tint="light" style={[styles.gymCard, selected && styles.gymCardSelected]}>
      <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [styles.gymCardContent, pressed && styles.pressed]}>
        <View style={styles.gymImageContainer}>
          {imageFailed ? (
            <LinearGradient colors={["#E0F2FE", "#EDE9FE"]} style={StyleSheet.absoluteFill} />
          ) : (
            <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.gymImage} />
          )}
        </View>

        <View style={styles.gymInfo}>
          <View style={styles.gymHeader}>
            <Text numberOfLines={2} style={styles.gymName}>{getLocalizedGymName(t, gym)}</Text>
            <View style={styles.gymRating}>
              <Star color="#F59E0B" fill="#F59E0B" size={12} strokeWidth={2.3} />
              <Text style={styles.gymRatingNumber}>{formatLocalizedNumber(gym.rating, language, { maximumFractionDigits: 1 })}</Text>
            </View>
          </View>
          <Text style={styles.gymDistance}>
            {t("gymFinder.distanceAway", { distance: `${formatLocalizedNumber(gym.distanceMiles, language, { maximumFractionDigits: 1 })} mi`, defaultValue: `${gym.distanceMiles.toFixed(1)} mi away` })} - {getLocalizedGymNeighborhood(t, gym)}
          </Text>
          <Text numberOfLines={1} style={styles.gymAddress}>{gym.address}</Text>
          <Text numberOfLines={2} style={styles.gymBestFor}>{getLocalizedGymBestFor(t, gym)}</Text>

          <View style={styles.gymFooter}>
            <View style={[styles.gymHours, gym.openNow ? styles.gymHoursOpen : styles.gymHoursClosed]}>
              <Text style={[styles.gymHoursText, gym.openNow ? styles.gymHoursTextOpen : styles.gymHoursTextClosed]}>
                {gym.openNow ? getLocalizedGymStatus(t, gym, language) : t("gymFinder.closed", { defaultValue: "Closed" })}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onDirections} style={({ pressed }) => [styles.gymDirectionsButton, pressed && styles.pressed]}>
              <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gymDirectionsGradient}>
                <Text style={styles.gymDirectionsText}>{t("gymFinder.directions", { defaultValue: "Directions" })}</Text>
                <Navigation color="#ffffff" size={13} strokeWidth={2.5} />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </BlurView>
  );
}

function getLocalizedGymCategory(t: ReturnType<typeof useTranslation>["t"], category: GymCategory) {
  return t(`gymFinder.categories.${category.toLowerCase()}`, { defaultValue: category });
}

function getLocalizedGymName(t: ReturnType<typeof useTranslation>["t"], gym: GymWithStatus) {
  return t(`gymFinder.locations.${gym.id}.name`, { defaultValue: gym.name });
}

function getLocalizedGymBestFor(t: ReturnType<typeof useTranslation>["t"], gym: GymWithStatus) {
  return t(`gymFinder.locations.${gym.id}.bestFor`, { defaultValue: gym.bestFor });
}

function getLocalizedGymNeighborhood(t: ReturnType<typeof useTranslation>["t"], gym: GymWithStatus) {
  return t(`gymFinder.locations.${gym.id}.neighborhood`, { defaultValue: gym.neighborhood });
}

function getLocalizedGymStatus(t: ReturnType<typeof useTranslation>["t"], gym: GymWithStatus, language: string) {
  const time = new Date();
  time.setHours(gym.openNow ? gym.closeHour : gym.openHour, 0, 0, 0);

  return gym.openNow
    ? t("gymFinder.openUntil", { time: formatLocalizedTime(time, language, { hour: "numeric", minute: "2-digit" }) })
    : t("gymFinder.opensAt", { time: formatLocalizedTime(time, language, { hour: "numeric", minute: "2-digit" }) });
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0,
    backgroundColor: "#E8EEF6"
  },
  mapContainer: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#E8EEF6"
  },
  mapBlockOne: {
    position: "absolute",
    top: 130,
    left: 22,
    width: 120,
    height: 78,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.52)"
  },
  mapBlockTwo: {
    position: "absolute",
    top: 280,
    right: 34,
    width: 148,
    height: 92,
    borderRadius: 28,
    backgroundColor: "rgba(139,92,246,0.1)"
  },
  mapBlockThree: {
    position: "absolute",
    bottom: 230,
    left: 42,
    width: 154,
    height: 104,
    borderRadius: 30,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  mapRoad: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.9)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1
  },
  mapRoadPrimary: {
    top: "29%",
    left: "-12%",
    width: "134%",
    height: 24,
    transform: [{ rotate: "-17deg" }]
  },
  mapRoadSecondary: {
    top: "-8%",
    left: "52%",
    width: 24,
    height: "122%",
    transform: [{ rotate: "17deg" }]
  },
  mapRoadTertiary: {
    top: "58%",
    left: "-12%",
    width: "130%",
    height: 18,
    transform: [{ rotate: "12deg" }]
  },
  mapRiver: {
    position: "absolute",
    right: -44,
    bottom: 120,
    width: 128,
    height: "70%",
    borderRadius: 80,
    backgroundColor: "rgba(59,130,246,0.08)",
    transform: [{ rotate: "18deg" }]
  },
  userLocation: {
    position: "absolute",
    top: "50%",
    left: "50%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -9,
    marginLeft: -9
  },
  userLocationPulse: {
    position: "absolute",
    width: 48,
    height: 48,
    borderWidth: 2,
    borderColor: "rgba(59,130,246,0.2)",
    borderRadius: 24,
    backgroundColor: "rgba(59,130,246,0.12)"
  },
  userLocationDot: {
    width: 18,
    height: 18,
    borderWidth: 3,
    borderColor: "#ffffff",
    borderRadius: 9,
    backgroundColor: "#3B82F6",
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 14,
    elevation: 6
  },
  gymPin: {
    position: "absolute",
    alignItems: "center",
    zIndex: 4
  },
  gymPinSelected: {
    zIndex: 6,
    transform: [{ scale: 1.06 }]
  },
  gymPinTooltip: {
    maxWidth: 136,
    overflow: "hidden",
    marginBottom: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.9)"
  },
  gymPinTooltipText: {
    color: "#0A1E3D",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  gymPinIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#ffffff",
    borderRadius: 18,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5
  },
  topControls: {
    position: "absolute",
    top: 18,
    right: 16,
    left: 16,
    gap: 10,
    zIndex: 10
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  roundButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  headerTitlePill: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  headerTitleText: {
    color: "#0A1E3D",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 21
  },
  headerSubtitleText: {
    color: "#64748B",
    marginTop: 1,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  searchBar: {
    alignSelf: "stretch",
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    overflow: "hidden",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.84)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 5
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
    padding: 0
  },
  locateButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "#E0F2FE"
  },
  categoryRow: {
    gap: 8,
    paddingRight: 4
  },
  categoryPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.8)"
  },
  categoryPillActive: {
    borderColor: "#0A1E3D",
    backgroundColor: "#0A1E3D"
  },
  categoryPillText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.35,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  categoryPillTextActive: {
    color: "#ffffff"
  },
  filterButton: {
    position: "absolute",
    right: 22,
    bottom: 118,
    zIndex: 10
  },
  filterButtonBlur: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6
  },
  statusToast: {
    position: "absolute",
    right: 20,
    bottom: 190,
    left: 20,
    zIndex: 8,
    overflow: "hidden",
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.82)"
  },
  statusToastText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
    textAlign: "center"
  },
  bottomSheet: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
    height: "100%"
  },
  bottomSheetBlur: {
    flex: 1,
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: -18 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 10
  },
  sheetHandle: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 16
  },
  sheetHandleBar: {
    width: 54,
    height: 5,
    marginBottom: 15,
    borderRadius: 999,
    backgroundColor: "rgba(10,30,61,0.16)"
  },
  sheetHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20
  },
  sheetTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  sheetTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  sheetSubtitle: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  sheetCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#E0F2FE"
  },
  sheetCount: {
    color: "#0F4E7A",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  sheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 16
  },
  sheetBottomSpacer: {
    height: 80
  },
  gymCard: {
    overflow: "hidden",
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  gymCardSelected: {
    borderColor: "rgba(59,130,246,0.42)",
    backgroundColor: "rgba(255,255,255,0.94)"
  },
  gymCardContent: {
    flexDirection: "row",
    gap: 14
  },
  gymImageContainer: {
    width: 88,
    height: 98,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#E2E8F0"
  },
  gymImage: {
    width: "100%",
    height: "100%"
  },
  gymInfo: {
    flex: 1,
    minWidth: 0
  },
  gymHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8
  },
  gymName: {
    flex: 1,
    color: "#0A1E3D",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  gymRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3
  },
  gymRatingNumber: {
    color: "#B45309",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  gymDistance: {
    color: "#3B82F6",
    marginTop: 4,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  gymAddress: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  gymBestFor: {
    color: "#334155",
    marginTop: 4,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  gymFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 9
  },
  gymHours: {
    flexShrink: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 999
  },
  gymHoursOpen: {
    borderColor: "rgba(16,185,129,0.18)",
    backgroundColor: "rgba(16,185,129,0.1)"
  },
  gymHoursClosed: {
    borderColor: "rgba(239,68,68,0.18)",
    backgroundColor: "rgba(239,68,68,0.1)"
  },
  gymHoursText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  gymHoursTextOpen: {
    color: "#047857"
  },
  gymHoursTextClosed: {
    color: "#DC2626"
  },
  gymDirectionsButton: {
    overflow: "hidden",
    borderRadius: 14
  },
  gymDirectionsGradient: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  gymDirectionsText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  emptyCard: {
    alignItems: "center",
    gap: 5,
    overflow: "hidden",
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  emptyTitle: {
    color: "#0A1E3D",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  emptyText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
