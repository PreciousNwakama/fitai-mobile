import { DrawerResizeButton, DrawerCloseButton } from "../components/DrawerControls";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Bell, ChevronLeft, LocateFixed, Navigation, Search, Settings, SlidersHorizontal, Star } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import Reanimated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { AppScreen } from "../components";
import { GymFinderMapView, type GymFinderMapHandle } from "../components/gym/GymFinderMapView";
import { buildDirectionsUrl, getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import type { RootStackParamList } from "../navigation";
import {
  defaultGymFinderLocation,
  gymFinderMapService,
  type MapCoordinate,
  type TravelMode
} from "../services/GymFinderMapService";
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

const travelModes: Array<{ id: TravelMode; label: string }> = [
  { id: "WALK", label: "Walk" },
  { id: "DRIVE", label: "Drive" },
  { id: "BICYCLE", label: "Bike" }
];

export function GymFinderScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const mapRef = useRef<GymFinderMapHandle | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<GymCategory>("All");
  const [selectedGymId, setSelectedGymId] = useState<string | undefined>(getGymLocationsWithStatus()[0]?.id);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [sheetVisible, setSheetVisible] = useState(true);
  const [mapsStatus, setMapsStatus] = useState<string>();
  const [currentLocation, setCurrentLocation] = useState<MapCoordinate>(defaultGymFinderLocation);
  const [locationGranted, setLocationGranted] = useState(false);
  const [gyms, setGyms] = useState<GymWithStatus[]>(() => getGymLocationsWithStatus());
  const [routeCoordinates, setRouteCoordinates] = useState<MapCoordinate[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [travelMode, setTravelMode] = useState<TravelMode>("WALK");
  const sheetAnim = useRef(new Animated.Value(1)).current;

  const selectedGym = gyms.find((gym) => gym.id === selectedGymId) ?? gyms[0];

  useEffect(() => {
    let mounted = true;

    async function initializeLocation() {
      const permission = await gymFinderMapService.requestLocationPermission();
      const location = await gymFinderMapService.getCurrentLocation();

      if (!mounted) {
        return;
      }

      setLocationGranted(permission.granted);
      setCurrentLocation(location);
      if (!permission.granted) {
        setMapsStatus(t("gymFinder.locationDenied", { defaultValue: permission.message }));
      }
    }

    initializeLocation();

    return () => {
      mounted = false;
    };
  }, [t]);

  useEffect(() => {
    let mounted = true;

    async function searchGyms() {
      setLoadingResults(true);
      const result = await gymFinderMapService.searchGymsNearLocation({
        query,
        category: selectedCategory,
        origin: currentLocation
      });

      if (!mounted) {
        return;
      }

      setGyms(result.gyms);
      setRouteCoordinates([]);
      if (result.gyms.length) {
        setSelectedGymId((current) => result.gyms.some((gym) => gym.id === current) ? current : result.gyms[0].id);
        setTimeout(() => fitMapToGyms(result.gyms, currentLocation), 120);
      } else {
        setSelectedGymId(undefined);
        setMapsStatus(t("gymFinder.noGymsSub", { defaultValue: "Try a nearby area, studio name, or training type." }));
      }

      if (result.message) {
        setMapsStatus(t("gymFinder.previewData", { defaultValue: result.message }));
      }
      setLoadingResults(false);
    }

    searchGyms();

    return () => {
      mounted = false;
    };
  }, [currentLocation, query, selectedCategory, t]);

  if (!fontsLoaded) {
    return <AppScreen scroll={false} contentStyle={styles.loading}><Text style={styles.loadingText}>{t("common.loading", { defaultValue: "Loading gyms..." })}</Text></AppScreen>;
  }

  function toggleSheet(forceExpanded?: boolean) {
    HapticService.selection();
    const nextExpanded = typeof forceExpanded === "boolean" ? forceExpanded : !sheetExpanded;
    setSheetVisible(true);
    setSheetExpanded(nextExpanded);
    Animated.spring(sheetAnim, {
      toValue: nextExpanded ? 1 : 0,
      useNativeDriver: true,
      damping: 20,
      mass: 1,
      stiffness: 90
    }).start();
  }

  function hideSheet() {
    HapticService.selection();
    setSheetVisible(false);
    Animated.spring(sheetAnim, {
      toValue: -1,
      useNativeDriver: true,
      damping: 21,
      mass: 1,
      stiffness: 90
    }).start();
  }

  async function resetSearch() {
    HapticService.selection();
    setQuery("");
    setSelectedCategory("All");
    setRouteCoordinates([]);
    const location = await gymFinderMapService.getCurrentLocation();
    setCurrentLocation(location);
    setMapsStatus(t("gymFinder.filtersReset", { defaultValue: "Showing all nearby training options." }));
  }

  function selectGym(gym: GymWithStatus, expandSheet = true) {
    HapticService.selection();
    setSelectedGymId(gym.id);
    focusMapOnGym(gym);
    if (expandSheet) {
      toggleSheet(true);
    }
  }

  async function previewDirections(gym: GymWithStatus) {
    HapticService.impactLight();
    SoundService.play("tap");
    setSelectedGymId(gym.id);
    toggleSheet(false);

    const route = await gymFinderMapService.getRoutePreview(currentLocation, gym.coordinates, travelMode);
    setRouteCoordinates(route.coordinates);
    fitMapToCoordinates([currentLocation, gym.coordinates]);

    const routeStatus = route.source === "geoapify"
      ? t("gymFinder.routeReady", { defaultValue: `Showing in-app route to ${getLocalizedGymName(t, gym)}.` })
      : t("gymFinder.routeApproximate", { defaultValue: route.message ?? "Showing approximate in-app route preview." });

    try {
      const directionsUrl = buildDirectionsUrl(gym, Platform.OS, travelMode);
      const canOpen = await Linking.canOpenURL(directionsUrl);
      if (canOpen) {
        await Linking.openURL(directionsUrl);
        setMapsStatus(t("gymFinder.openingDirections", { defaultValue: `Opening directions to ${getLocalizedGymName(t, gym)}.` }));
      } else {
        setMapsStatus(`${routeStatus} ${t("gymFinder.mapsFailed", { defaultValue: "Could not open maps from this preview runtime." })}`);
      }
    } catch {
      setMapsStatus(`${routeStatus} ${t("gymFinder.mapsFailed", { defaultValue: "Could not open maps from this preview runtime." })}`);
    }
  }

  function focusMapOnGym(gym: GymWithStatus) {
    mapRef.current?.focusOnGym(gym);
  }

  function fitMapToCoordinates(coordinates: MapCoordinate[]) {
    mapRef.current?.fitToCoordinates(coordinates, {
      bottomPadding: !sheetVisible ? 100 : sheetExpanded ? 380 : 160
    });
  }

  function fitMapToGyms(nextGyms: GymWithStatus[], origin: MapCoordinate) {
    const coordinates = [origin, ...nextGyms.slice(0, 8).map((gym) => gym.coordinates)];
    fitMapToCoordinates(coordinates);
  }

function handleTabPress(target: "Today" | "Fuel" | "Move" | "Community" | "Profile") {
    HapticService.selection();
    if (target === "Today") {
      navigation.navigate("Main", { screen: "Today" });
    } else if (target === "Fuel") {
      navigation.navigate("Main", { screen: "Fuel" });
    } else if (target === "Move") {
      navigation.navigate("Main", { screen: "Move" });
    } else if (target === "Community") {
      navigation.navigate("Main", { screen: "Community" });
    } else {
      navigation.navigate("Main", { screen: "Profile" });
    }
  }

  const sheetTransform = sheetAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [height * 0.96, height * 0.68, height * 0.24]
  });

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.mapContainer}>
        <GymFinderMapView
          ref={mapRef}
          currentLocation={currentLocation}
          gyms={gyms}
          locationGranted={locationGranted}
          routeCoordinates={routeCoordinates}
          selectedGym={selectedGym}
          onSelectGym={selectGym}
          getGymName={(gym) => getLocalizedGymName(t, gym)}
        />

        <Reanimated.View entering={FadeInDown.duration(450)} style={styles.topControls}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <ChevronLeft color="#1A1A2E" size={22} strokeWidth={2.5} />
            </Pressable>
            <BlurView intensity={22} tint="light" style={styles.headerTitlePill}>
              <Text numberOfLines={1} style={styles.headerTitleText}>{t("gymFinder.title", { defaultValue: "Find Gyms" })}</Text>
              <Text numberOfLines={1} style={styles.headerSubtitleText}>{t("gymFinder.mapSearch", { defaultValue: "Gyms, studios and fitness centers" })}</Text>
            </BlurView>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Bell color="#1A1A2E" size={19} strokeWidth={2.4} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Settings")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Settings color="#1A1A2E" size={19} strokeWidth={2.4} />
            </Pressable>
          </View>

          <Reanimated.View entering={FadeInUp.delay(90).duration(420)}>
          <BlurView intensity={24} tint="light" style={styles.searchBar}>
            <Search color="#494454" size={18} strokeWidth={2.4} />
            <TextInput
              style={styles.searchInput}
              placeholder={t("gymFinder.search", { defaultValue: "Search location, gym, studio..." })}
              placeholderTextColor="#94A3B8"
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            <Pressable accessibilityRole="button" onPress={resetSearch} style={({ pressed }) => [styles.locateButton, pressed && styles.pressed]}>
              <LocateFixed color="#6B38D4" size={18} strokeWidth={2.5} />
            </Pressable>
          </BlurView>
          </Reanimated.View>

          <Reanimated.View entering={FadeInUp.delay(160).duration(420)} style={styles.categoryRow}>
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
                <Text numberOfLines={1} style={[styles.categoryPillText, selectedCategory === category && styles.categoryPillTextActive]}>{getLocalizedGymCategory(t, category)}</Text>
              </Pressable>
            ))}
          </Reanimated.View>
        </Reanimated.View>

        <Pressable accessibilityRole="button" onPress={() => sheetVisible ? toggleSheet() : toggleSheet(true)} style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
          <BlurView intensity={22} tint="light" style={styles.filterButtonBlur}>
            <SlidersHorizontal color="#1A1A2E" size={23} strokeWidth={2.5} />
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
          <View style={styles.sheetHandle}>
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
                <Text style={styles.sheetCount}>
                  {loadingResults ? t("common.loading", { defaultValue: "Loading" }) : t("gymFinder.results", { count: gyms.length, defaultValue: `${gyms.length} results` })}
                </Text>
              </View>
              <View style={styles.sheetActions}>
                <DrawerResizeButton expanded={sheetExpanded} accessibilityLabel={sheetExpanded ? t("common.collapse", { defaultValue: "Collapse" }) : t("common.expand", { defaultValue: "Expand" })} onPress={() => toggleSheet()} style={({ pressed }) => [styles.sheetActionButton, pressed && styles.pressed]} />
                <DrawerCloseButton accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={hideSheet} style={({ pressed }) => [styles.sheetActionButton, styles.sheetCloseButton, pressed && styles.pressed]} />
              </View>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
            <View style={styles.travelModeRow}>
              <Text style={styles.travelModeLabel}>{t("gymFinder.travelMode", { defaultValue: "Route mode" })}</Text>
              <View style={styles.travelModePills}>
                {travelModes.map((mode) => {
                  const active = travelMode === mode.id;
                  return (
                    <Pressable
                      key={mode.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        HapticService.selection();
                        setTravelMode(mode.id);
                      }}
                      style={({ pressed }) => [styles.travelModePill, active && styles.travelModePillActive, pressed && styles.pressed]}
                    >
                      <Text style={[styles.travelModeText, active && styles.travelModeTextActive]}>
                        {t(`gymFinder.travelModes.${mode.id.toLowerCase()}`, { defaultValue: mode.label })}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {gyms.length ? (
              gyms.map((gym, index) => (
                <GymCard
                  key={gym.id}
                  gym={gym}
                  index={index}
                  language={i18n.language}
                  imageUrl={gymImages[index % gymImages.length]}
                  selected={selectedGym?.id === gym.id}
                  onSelect={() => selectGym(gym, false)}
                  onDirections={() => previewDirections(gym)}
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

      <View style={[styles.bottomNav, { bottom: Math.max(insets.bottom + 16, 40) }]}>
        {[
          { label: "Today", icon: "calendar-today" as const, target: "Today" as const },
          { label: "Fuel", icon: "restaurant" as const, target: "Fuel" as const },
          { label: "Move", icon: "directions-run" as const, target: "Move" as const },
          { label: "HUB", icon: "groups" as const, target: "Community" as const },
          { label: "Me", icon: "person-outline" as const, target: "Profile" as const }
        ].map((tab) => (
          <Pressable key={tab.label} accessibilityRole="tab" onPress={() => handleTabPress(tab.target)} style={({ pressed }) => [styles.bottomNavItem, tab.label === "Me" && styles.bottomNavItemActive, pressed && styles.pressed]}>
            <MaterialIcons name={tab.icon} size={22} color={tab.label === "Me" ? "#6B38D4" : "#817B88"} />
            <Text style={[styles.bottomNavLabel, tab.label === "Me" && styles.bottomNavLabelActive]}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>
    </AppScreen>
  );
}

function GymCard({
  gym,
  index,
  language,
  imageUrl,
  selected,
  onSelect,
  onDirections
}: {
  gym: GymWithStatus;
  index: number;
  language: string;
  imageUrl: string;
  selected: boolean;
  onSelect: () => void;
  onDirections: () => void;
}) {
  const { t } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Reanimated.View entering={FadeInUp.delay(220 + index * 80).duration(420)}>
    <BlurView intensity={24} tint="light" style={[styles.gymCard, selected && styles.gymCardSelected]}>
      <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [styles.gymCardContent, pressed && styles.pressed]}>
        <View style={styles.gymImageContainer}>
          {imageFailed ? (
            <LinearGradient colors={["#EEE7FF", "#E7F7F1"]} style={StyleSheet.absoluteFill} />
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
              <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gymDirectionsGradient}>
                <Text style={styles.gymDirectionsText}>{t("gymFinder.directions", { defaultValue: "Directions" })}</Text>
                <Navigation color="#ffffff" size={13} strokeWidth={2.5} />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </BlurView>
    </Reanimated.View>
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
    backgroundColor: "#F5F0EB"
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F0EB"
  },
  loadingText: {
    color: "#494454",
    fontFamily: "BeVietnamPro",
    fontSize: 15
  },
  mapContainer: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F5F0EB"
  },
  topControls: {
    position: "absolute",
    top: 16,
    right: 16,
    left: 16,
    gap: 12,
    zIndex: 10
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  roundButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.84)",
    shadowColor: "#1A1A2E",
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
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  headerTitleText: {
    color: "#1A1A2E",
    fontSize: 17,
    fontFamily: "ManropeExtraBold",
    fontWeight: "900",
    lineHeight: 21
  },
  headerSubtitleText: {
    color: "#494454",
    marginTop: 1,
    fontSize: 10,
    fontFamily: "BeVietnamPro",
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
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.84)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 5
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#1A1A2E",
    fontFamily: "BeVietnamPro",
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
    backgroundColor: "#EEE7FF"
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "stretch"
  },
  categoryPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.8)"
  },
  categoryPillActive: {
    borderColor: "#6B38D4",
    backgroundColor: "#6B38D4"
  },
  categoryPillText: {
    color: "#494454",
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    fontWeight: "900",
    letterSpacing: 0.12,
    lineHeight: 13,
    textAlign: "center",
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
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#1A1A2E",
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
    borderColor: "rgba(107,56,212,0.16)",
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
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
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
    backgroundColor: "rgba(26,26,46,0.16)"
  },
  sheetHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 20
  },
  sheetTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  travelModeRow: {
    marginBottom: 12,
    gap: 8
  },
  travelModeLabel: {
    color: "#494454",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.25,
    textTransform: "uppercase"
  },
  travelModePills: {
    flexDirection: "row",
    gap: 8
  },
  travelModePill: {
    minHeight: 34,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  travelModePillActive: {
    borderColor: "#6B38D4",
    backgroundColor: "#6B38D4"
  },
  travelModeText: {
    color: "#494454",
    fontSize: 12,
    fontWeight: "900"
  },
  travelModeTextActive: {
    color: "#FFFFFF"
  },
  sheetTitle: {
    color: "#1A1A2E",
    fontSize: 20,
    fontFamily: "ManropeExtraBold",
    fontWeight: "900",
    lineHeight: 26
  },
  sheetSubtitle: {
    color: "#494454",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  sheetCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#EEE7FF"
  },
  sheetCount: {
    color: "#6B38D4",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  sheetActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sheetActionButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.74)"
  },
  sheetCloseButton: {
    backgroundColor: "rgba(248,250,252,0.86)"
  },
  sheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 16
  },
  sheetBottomSpacer: {
    height: 112
  },
  bottomNav: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 80,
    zIndex: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.78)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.9)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8
  },
  bottomNavItem: {
    width: 60,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 18
  },
  bottomNavLabel: {
    color: "#817B88",
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    fontWeight: "700"
  },
  bottomNavItemActive: {
    backgroundColor: "#EEE7FF"
  },
  bottomNavLabelActive: {
    color: "#6B38D4"
  },
  gymCard: {
    overflow: "hidden",
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.74)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  gymCardSelected: {
    borderColor: "rgba(107,56,212,0.42)",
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
    color: "#1A1A2E",
    fontSize: 16,
    fontFamily: "ManropeBold",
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
    color: "#6B38D4",
    marginTop: 4,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    fontWeight: "900",
    lineHeight: 16
  },
  gymAddress: {
    color: "#494454",
    marginTop: 3,
    fontSize: 11,
    fontFamily: "BeVietnamPro",
    fontWeight: "700",
    lineHeight: 15
  },
  gymBestFor: {
    color: "#817B88",
    marginTop: 4,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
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
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  emptyTitle: {
    color: "#1A1A2E",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  emptyText: {
    color: "#494454",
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
