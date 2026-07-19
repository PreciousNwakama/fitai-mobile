import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, LocateFixed, MapPin, Navigation, Search, Settings, SlidersHorizontal, Star } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import MapView, { Marker, Polyline, type LatLng, type Region } from "react-native-maps";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import type { RootStackParamList } from "../navigation";
import {
  defaultGymFinderLocation,
  gymFinderMapService,
  type MapCoordinate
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

const initialRegion: Region = {
  ...defaultGymFinderLocation,
  latitudeDelta: 0.075,
  longitudeDelta: 0.075
};

export function GymFinderScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const mapRef = useRef<MapView | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<GymCategory>("All");
  const [selectedGymId, setSelectedGymId] = useState<string | undefined>(getGymLocationsWithStatus()[0]?.id);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [mapsStatus, setMapsStatus] = useState<string>();
  const [currentLocation, setCurrentLocation] = useState<MapCoordinate>(defaultGymFinderLocation);
  const [locationGranted, setLocationGranted] = useState(false);
  const [gyms, setGyms] = useState<GymWithStatus[]>(() => getGymLocationsWithStatus());
  const [routeCoordinates, setRouteCoordinates] = useState<MapCoordinate[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const sheetAnim = useRef(new Animated.Value(1)).current;

  const selectedGym = gyms.find((gym) => gym.id === selectedGymId) ?? gyms[0];
  const hasRoute = routeCoordinates.length > 1;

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

  function toggleSheet(forceExpanded?: boolean) {
    HapticService.selection();
    const nextExpanded = typeof forceExpanded === "boolean" ? forceExpanded : !sheetExpanded;
    setSheetExpanded(nextExpanded);
    Animated.spring(sheetAnim, {
      toValue: nextExpanded ? 1 : 0,
      useNativeDriver: true,
      damping: 20,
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

    const route = await gymFinderMapService.getRoutePreview(currentLocation, gym.coordinates);
    setRouteCoordinates(route.coordinates);
    fitMapToCoordinates([currentLocation, gym.coordinates]);
    setMapsStatus(
      route.source === "google"
        ? t("gymFinder.routeReady", { defaultValue: `Showing in-app route to ${getLocalizedGymName(t, gym)}.` })
        : t("gymFinder.routeApproximate", { defaultValue: route.message ?? "Showing approximate in-app route preview." })
    );
  }

  function focusMapOnGym(gym: GymWithStatus) {
    mapRef.current?.animateToRegion({
      latitude: gym.coordinates.latitude,
      longitude: gym.coordinates.longitude,
      latitudeDelta: 0.025,
      longitudeDelta: 0.025
    }, 450);
  }

  function fitMapToCoordinates(coordinates: LatLng[]) {
    mapRef.current?.fitToCoordinates(coordinates, {
      animated: true,
      edgePadding: {
        top: 190,
        right: 64,
        bottom: sheetExpanded ? 380 : 160,
        left: 64
      }
    });
  }

  function fitMapToGyms(nextGyms: GymWithStatus[], origin: MapCoordinate) {
    const coordinates = [origin, ...nextGyms.slice(0, 8).map((gym) => gym.coordinates)];
    fitMapToCoordinates(coordinates);
  }

  const sheetTransform = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [height * 0.68, height * 0.24]
  });

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.mapContainer}>
        {Platform.OS === "web" ? (
          <View style={styles.webMapFallback}>
            <Text style={styles.webMapTitle}>{t("gymFinder.mapView", { defaultValue: "Map view" })}</Text>
            <Text style={styles.webMapText}>{t("gymFinder.phoneMapOnly", { defaultValue: "Native map preview is available in the phone development build." })}</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            showsUserLocation={locationGranted}
            showsMyLocationButton={false}
            toolbarEnabled={false}
            customMapStyle={lightMapStyle}
          >
            <Marker coordinate={currentLocation} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.userLocationMarker}>
                <View style={styles.userLocationPulse} />
                <View style={styles.userLocationDot} />
              </View>
            </Marker>

            {gyms.map((gym) => {
              const selected = selectedGym?.id === gym.id;

              return (
                <Marker
                  key={gym.id}
                  coordinate={gym.coordinates}
                  onPress={() => selectGym(gym)}
                  anchor={{ x: 0.5, y: 1 }}
                >
                  <View style={styles.markerWrap}>
                    {selected ? (
                      <BlurView intensity={22} tint="light" style={styles.markerTooltip}>
                        <Text numberOfLines={1} style={styles.markerTooltipText}>{getLocalizedGymName(t, gym)}</Text>
                      </BlurView>
                    ) : null}
                    <LinearGradient colors={selected ? ["#3B82F6", "#8B5CF6"] : ["#0A1E3D", "#334155"]} style={styles.markerPin}>
                      <MapPin color="#ffffff" fill="#ffffff" size={17} strokeWidth={2.5} />
                    </LinearGradient>
                  </View>
                </Marker>
              );
            })}

            {hasRoute ? (
              <Polyline
                coordinates={routeCoordinates}
                strokeColor="#3B82F6"
                strokeWidth={5}
                lineCap="round"
                lineJoin="round"
              />
            ) : null}
          </MapView>
        )}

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

        <Pressable accessibilityRole="button" onPress={() => toggleSheet()} style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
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
          <Pressable accessibilityRole="button" onPress={() => toggleSheet()} style={styles.sheetHandle}>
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
            </View>
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
            {gyms.length ? (
              gyms.map((gym, index) => (
                <GymCard
                  key={gym.id}
                  gym={gym}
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

const lightMapStyle = [
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }]
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }]
  },
  {
    featureType: "water",
    stylers: [{ color: "#D7E8F7" }]
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#FFFFFF" }]
  },
  {
    featureType: "landscape",
    stylers: [{ color: "#EEF4FA" }]
  }
];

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
  webMapFallback: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: "#E8EEF6"
  },
  webMapTitle: {
    color: "#0A1E3D",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  webMapText: {
    color: "#64748B",
    marginTop: 8,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center"
  },
  userLocationMarker: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center"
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
  markerWrap: {
    alignItems: "center"
  },
  markerTooltip: {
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
  markerTooltipText: {
    color: "#0A1E3D",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  markerPin: {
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
