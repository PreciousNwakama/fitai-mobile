import { DrawerResizeButton, DrawerCloseButton } from "../components/DrawerControls";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Bell, ChevronLeft, LocateFixed, Navigation, Search, Settings, Share2, SlidersHorizontal } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Dimensions, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { MaterialIcons } from "@expo/vector-icons";
import Reanimated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { AppScreen } from "../components";
import { GymFinderMapView, type GymFinderMapHandle } from "../components/gym/GymFinderMapView";
import { useAuth } from "../data/auth";
import { createChannelPost, loadChannels, type Channel } from "../data/channels";
import { createCommunityPost } from "../data/community";
import { buildDirectionsUrl, getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import type { RootStackParamList } from "../navigation";
import {
  defaultGymFinderLocation,
  gymFinderMapService,
  type LocationSuggestion,
  type MapCoordinate,
  type RoutePreviewResult,
  type TravelMode
} from "../services/GymFinderMapService";
import { HapticService } from "../services/HapticService";
import { loadDirectThreads, sendDirectMessage, type DirectThread } from "../services/MessagingService";
import { SoundService } from "../services/SoundService";
import { formatLocalizedNumber } from "../utils/localeFormat";

const { height } = Dimensions.get("window");

const travelModes: Array<{ id: TravelMode; label: string }> = [
  { id: "WALK", label: "Walk" },
  { id: "DRIVE", label: "Drive" },
  { id: "BICYCLE", label: "Bike" },
  { id: "TRANSIT", label: "Transit" }
];

export function GymFinderScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "GymFinder">>();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const mapRef = useRef<GymFinderMapHandle | null>(null);
  const [query, setQuery] = useState("");
  const [committedQuery, setCommittedQuery] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<GymCategory>("All");
  const [selectedGymId, setSelectedGymId] = useState<string | undefined>(getGymLocationsWithStatus()[0]?.id);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(true);
  const [mapsStatus, setMapsStatus] = useState<string>();
  const [currentLocation, setCurrentLocation] = useState<MapCoordinate>(defaultGymFinderLocation);
  const [searchCenter, setSearchCenter] = useState<MapCoordinate>(defaultGymFinderLocation);
  const [locationReady, setLocationReady] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [gyms, setGyms] = useState<GymWithStatus[]>(() => getGymLocationsWithStatus());
  const [routeCoordinates, setRouteCoordinates] = useState<MapCoordinate[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [travelMode, setTravelMode] = useState<TravelMode>("WALK");
  const [routePreview, setRoutePreview] = useState<RoutePreviewResult>();
  const [routeSummaries, setRouteSummaries] = useState<Record<string, RoutePreviewResult>>({});
  const [routeLoading, setRouteLoading] = useState(false);
  const [navigationChooserVisible, setNavigationChooserVisible] = useState(false);
  const [exactSearchCenter, setExactSearchCenter] = useState(false);
  const [searchAreaLabel, setSearchAreaLabel] = useState("");
  const [shareVisible, setShareVisible] = useState(false);
  const [shareThreads, setShareThreads] = useState<DirectThread[]>([]);
  const [shareChannels, setShareChannels] = useState<Channel[]>([]);
  const [sharingTarget, setSharingTarget] = useState<string>();
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const routeRequestId = useRef(0);

  const selectedGym = gyms.find((gym) => gym.id === selectedGymId) ?? gyms[0];

  useEffect(() => {
    const shared = route.params?.location;
    if (!shared) return;
    const center = { latitude: shared.latitude, longitude: shared.longitude };
    setQuery(shared.label ?? shared.address ?? "Shared location");
    setSearchAreaLabel(shared.label ?? "Shared location");
    setCommittedQuery("");
    setExactSearchCenter(true);
    setSearchCenter(center);
    setLocationReady(true);
    mapRef.current?.fitToCoordinates([center], { bottomPadding: 220 });
    navigation.setParams({ location: undefined });
  }, [navigation, route.params?.location]);

  useEffect(() => {
    if (!shareVisible || !user?.id) return;
    let active = true;
    Promise.all([loadDirectThreads(user.id), loadChannels(user.id)]).then(([threads, channels]) => {
      if (!active) return;
      setShareThreads(threads.filter((thread) => thread.threadType === "group" || (thread.threadType === "private" && Boolean(thread.otherUserId))));
      setShareChannels(channels.filter((channel) => channel.isJoined || channel.isOwner));
    }).catch(() => { if (active) { setShareThreads([]); setShareChannels([]); } });
    return () => { active = false; };
  }, [shareVisible, user?.id]);

  useEffect(() => {
    let mounted = true;

    async function initializeLocation() {
      const permission = await gymFinderMapService.requestLocationPermission();
      const location = permission.granted ? await gymFinderMapService.getCurrentLocation(true) : null;

      if (!mounted) {
        return;
      }

      setLocationGranted(permission.granted);
      if (location) {
        setCurrentLocation(location);
        setSearchCenter(location);
      }
      setLocationReady(true);
      if (!permission.granted) {
        setGyms([]);
        setSelectedGymId(undefined);
        setMapsStatus(t("gymFinder.locationDenied", { defaultValue: permission.message }));
      }
    }

    initializeLocation();

    return () => {
      mounted = false;
    };
  }, [t]);

  useEffect(() => {
    if (query.trim().length < 3 || query.trim() === committedQuery.trim() || (exactSearchCenter && query.trim() === searchAreaLabel.trim())) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const next = await gymFinderMapService.getLocationSuggestions(query);
      if (!cancelled) {
        setSuggestions(next);
        setShowSuggestions(true);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, committedQuery, exactSearchCenter, searchAreaLabel]);

  useEffect(() => {
    let mounted = true;

    async function searchGyms() {
      if (!locationReady || (!locationGranted && !committedQuery)) return;
      setLoadingResults(true);
      const result = await gymFinderMapService.searchGymsNearLocation({
        query: committedQuery,
        category: selectedCategory,
        origin: searchCenter,
        exactCenter: exactSearchCenter
      });

      if (!mounted) {
        return;
      }

      if (result.gyms.length) setGyms(result.gyms);
      setRouteCoordinates([]);
      setRoutePreview(undefined);
      setSearchCenter(result.searchCenter);
      if (result.gyms.length) {
        setSelectedGymId((current) => result.gyms.some((gym) => gym.id === current) ? current : result.gyms[0].id);
        setTimeout(() => fitMapToGyms(result.gyms, result.searchCenter), 120);
      } else {
        setSelectedGymId(undefined);
        setMapsStatus(t("gymFinder.noGymsSub", { defaultValue: "Try a nearby area, studio name, or training type." }));
      }

      if (result.message) {
        setMapsStatus(t("gymFinder.previewData", { defaultValue: result.message }));
      } else if (result.gyms.length) {
        setMapsStatus(undefined);
      }
      setLoadingResults(false);
    }

    searchGyms();

    return () => {
      mounted = false;
    };
  }, [committedQuery, exactSearchCenter, locationGranted, locationReady, searchCenter.latitude, searchCenter.longitude, selectedCategory, t]);

  useEffect(() => {
    if (!gyms.length) { setRouteSummaries({}); return; }
    let active = true;
    const origin = locationGranted ? currentLocation : searchCenter;
    void Promise.all(gyms.map(async (gym) => [gym.id, await gymFinderMapService.getRoutePreview(origin, gym.coordinates, travelMode)] as const)).then((entries) => {
      if (active) setRouteSummaries(Object.fromEntries(entries));
    });
    return () => { active = false; };
  }, [currentLocation.latitude, currentLocation.longitude, gyms, locationGranted, searchCenter.latitude, searchCenter.longitude, travelMode]);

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
    setCommittedQuery("");
    setExactSearchCenter(false);
    setSearchAreaLabel("");
    setSuggestions([]);
    setSelectedCategory("All");
    setRouteCoordinates([]);
    const location = await gymFinderMapService.getCurrentLocation();
    if (location) {
      setCurrentLocation(location);
      setSearchCenter(location);
      setLocationGranted(true);
      setMapsStatus(t("gymFinder.filtersReset", { defaultValue: "Showing all nearby training options." }));
    } else {
      setMapsStatus("Location is unavailable. Search for a city, postcode, or address.");
    }
  }

  function chooseSuggestion(suggestion: LocationSuggestion) {
    HapticService.selection();
    setQuery(suggestion.label);
    setCommittedQuery("");
    setSearchAreaLabel(suggestion.label);
    setExactSearchCenter(true);
    setSearchCenter(suggestion.coordinates);
    setSuggestions([]);
    setShowSuggestions(false);
    mapRef.current?.fitToCoordinates([suggestion.coordinates], { bottomPadding: 220 });
  }

  function submitSearch() {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setMapsStatus("Enter at least 3 characters to search a city, postcode, address, or gym.");
      return;
    }
    const firstSuggestion = suggestions[0];
    if (firstSuggestion) {
      chooseSuggestion(firstSuggestion);
      return;
    }
    setCommittedQuery(trimmed);
    setSearchAreaLabel(trimmed);
    setExactSearchCenter(false);
    setShowSuggestions(false);
  }

  function selectGym(gym: GymWithStatus, expandSheet = true) {
    HapticService.selection();
    setSelectedGymId(gym.id);
    focusMapOnGym(gym);
    if (expandSheet) {
      toggleSheet(true);
    }
  }

  async function loadRoute(gym: GymWithStatus, mode: TravelMode) {
    const requestId = ++routeRequestId.current;
    setRouteLoading(true);
    const freshLocation = locationGranted ? await gymFinderMapService.getCurrentLocation(true) : null;
    if (requestId !== routeRequestId.current) return;
    const origin = freshLocation ?? (locationGranted ? currentLocation : searchCenter);
    if (freshLocation) setCurrentLocation(freshLocation);
    const route = await gymFinderMapService.getRoutePreview(origin, gym.coordinates, mode);
    if (requestId !== routeRequestId.current) return;
    setRouteCoordinates(route.coordinates);
    setRoutePreview(route);
    setRouteLoading(false);
    fitMapToCoordinates([origin, ...route.coordinates, gym.coordinates]);
    const routeStatus = route.source === "geoapify"
      ? t("gymFinder.routeReady", { defaultValue: `Showing ${getTravelModeLabel(mode).toLowerCase()} route to ${getLocalizedGymName(t, gym)}.` })
      : t("gymFinder.routeApproximate", { defaultValue: route.message ?? "Showing approximate in-app route preview." });
    setMapsStatus(routeStatus);
  }

  async function previewDirections(gym: GymWithStatus) {
    HapticService.impactLight();
    SoundService.play("tap");
    setSelectedGymId(gym.id);
    toggleSheet(false);

    await loadRoute(gym, travelMode);
  }

  function selectTravelMode(mode: TravelMode) {
    HapticService.selection();
    setTravelMode(mode);
    if (selectedGym && routePreview) void loadRoute(selectedGym, mode);
  }

  function getShareContent() {
    if (!selectedGym) return null;
    const destination = `${selectedGym.coordinates.latitude},${selectedGym.coordinates.longitude}`;
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${destination}`;
    return { mapUrl, message: `${selectedGym.name}\n${selectedGym.address}\n${mapUrl}`, location: { ...selectedGym.coordinates, label: selectedGym.name, address: selectedGym.address, precision: "searched" as const } };
  }

  function shareSelectedLocation() {
    if (!selectedGym) return;
    setShareVisible(true);
  }

  async function shareToTargets(targets: string[], note: string) {
    const content = getShareContent();
    if (!content || !user?.id || !targets.length) return;
    setSharingTarget("selected");
    try {
      await Promise.all(targets.map(async (target) => {
        const [kind, id] = target.split(":");
        if (kind === "thread") {
          const thread = shareThreads.find((item) => item.id === id);
          if (thread) await sendDirectMessage({ threadId: thread.id, senderId: user.id, receiverId: thread.otherUserId || undefined, content: note, location: content.location });
        } else if (kind === "channel") {
          const channel = shareChannels.find((item) => item.id === id);
          if (channel) await createChannelPost({ channelId: channel.id, authorId: user.id, authorName: String(user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Peefit member"), type: "text", content: `${note ? `${note}\n\n` : ""}${content.message}` });
        } else if (kind === "hub") {
          await createCommunityPost({ authorName: String(user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Peefit member"), categories: ["Motivation"], body: note || `Meetup at ${selectedGym?.name ?? "this location"}`, location: content.location, audience: { scope: "friends" } });
        }
      }));
      setShareVisible(false);
      Alert.alert("Location shared", `Sent to ${targets.length} ${targets.length === 1 ? "destination" : "destinations"}.`);
    } catch { Alert.alert("Location not shared", "Please check your connection and try again."); }
    finally { setSharingTarget(undefined); }
  }
  async function openNavigation(kind: "apple" | "google" | "waze" | "system") {
    if (!selectedGym) return;
    const destination = `${selectedGym.coordinates.latitude},${selectedGym.coordinates.longitude}`;
    const label = encodeURIComponent(selectedGym.name);
    const googleMode = travelMode === "DRIVE" ? "driving" : travelMode === "BICYCLE" ? "bicycling" : travelMode === "TRANSIT" ? "transit" : "walking";
    const appleMode = travelMode === "DRIVE" ? "d" : travelMode === "BICYCLE" ? "b" : travelMode === "TRANSIT" ? "r" : "w";
    const url = kind === "apple"
      ? `http://maps.apple.com/?daddr=${destination}&q=${label}&dirflg=${appleMode}`
      : kind === "google"
        ? Platform.OS === "ios"
          ? `comgooglemaps://?daddr=${destination}&directionsmode=${googleMode}`
          : travelMode === "TRANSIT"
            ? `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=transit`
            : `google.navigation:q=${destination}&mode=${travelMode === "DRIVE" ? "d" : travelMode === "BICYCLE" ? "b" : "w"}`
        : kind === "waze"
          ? `waze://?ll=${destination}&navigate=yes`
          : Platform.OS === "android" ? `geo:0,0?q=${destination}(${label})` : buildDirectionsUrl(selectedGym, Platform.OS, travelMode);
    try {
      await Linking.openURL(url);
      setNavigationChooserVisible(false);
    } catch {
      setMapsStatus("That navigation app could not be opened. Choose another option.");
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
          onMapPress={() => { if (sheetVisible) hideSheet(); }}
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
              onSubmitEditing={submitSearch}
              onFocus={() => setShowSuggestions(true)}
            />
            <Pressable accessibilityRole="button" onPress={resetSearch} style={({ pressed }) => [styles.locateButton, pressed && styles.pressed]}>
              <LocateFixed color="#6B38D4" size={18} strokeWidth={2.5} />
            </Pressable>
          </BlurView>
          {showSuggestions && suggestions.length ? (
            <BlurView intensity={32} tint="light" style={styles.suggestionsCard}>
              {suggestions.map((suggestion) => (
                <Pressable key={suggestion.id} onPress={() => chooseSuggestion(suggestion)} style={({ pressed }) => [styles.suggestionRow, pressed && styles.pressed]}>
                  <View style={styles.suggestionIcon}><MaterialIcons name="place" size={18} color="#6B38D4" /></View>
                  <View style={styles.suggestionTextWrap}>
                    <Text numberOfLines={1} style={styles.suggestionTitle}>{suggestion.label}</Text>
                    {suggestion.subtitle ? <Text numberOfLines={1} style={styles.suggestionSubtitle}>{suggestion.subtitle}</Text> : null}
                  </View>
                </Pressable>
              ))}
            </BlurView>
          ) : null}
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
        <View pointerEvents="none" style={styles.mapAttribution}><Text style={styles.mapAttributionText}>Powered by Geoapify / OpenStreetMap contributors</Text></View>
      </View>

      <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: sheetTransform }] }]}>
        <BlurView intensity={32} tint="light" style={styles.bottomSheetBlur}>
          <View style={styles.sheetHandle}>
            <View style={styles.sheetHandleBar} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitle}>{t("gymFinder.nearby", { defaultValue: "Nearby options" })}</Text>
                <Text style={styles.sheetSubtitle}>
                  {searchAreaLabel.trim()
                    ? t("gymFinder.searchingNear", { query: searchAreaLabel, defaultValue: `Searching near ${searchAreaLabel}` })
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
                      onPress={() => selectTravelMode(mode.id)}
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
            {routePreview && selectedGym ? (
              <View style={styles.routeSummary}>
                <View style={styles.routeSummaryText}>
                  <Text style={styles.routeSummaryTitle}>{getLocalizedGymName(t, selectedGym)}</Text>
                  <Text style={styles.routeSummaryMeta}>{routeLoading ? `Updating ${getTravelModeLabel(travelMode).toLowerCase()} route...` : formatRouteMeta(routePreview)}</Text>
                  {routePreview.source === "local" ? <Text style={styles.routeWarning}>{routePreview.message}</Text> : null}
                </View>
                <View style={styles.routeActions}>
                  <Pressable disabled={routeLoading} accessibilityRole="button" onPress={() => Platform.OS === "android" ? void openNavigation("system") : setNavigationChooserVisible(true)} style={({ pressed }) => [styles.startNavigationButton, routeLoading && styles.buttonDisabled, pressed && styles.pressed]}>
                    <Navigation color="#FFFFFF" size={16} strokeWidth={2.5} />
                    <Text style={styles.startNavigationText}>Start</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={shareSelectedLocation} style={({ pressed }) => [styles.shareLocationButton, pressed && styles.pressed]}>
                    <Share2 color="#6B38D4" size={16} strokeWidth={2.5} />
                    <Text style={styles.shareLocationText}>Share</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
            {gyms.length ? (
              gyms.map((gym, index) => (
                <GymCard
                  key={gym.id}
                  gym={gym}
                  index={index}
                  language={i18n.language}
                  selected={selectedGym?.id === gym.id}
                  routeSummary={routeSummaries[gym.id]}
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

      <NavigationChooser
        visible={navigationChooserVisible}
        travelMode={travelMode}
        onClose={() => setNavigationChooserVisible(false)}
        onChoose={openNavigation}
      />
      <LocationShareSheet visible={shareVisible} gym={selectedGym} threads={shareThreads} channels={shareChannels} busy={Boolean(sharingTarget)} onClose={() => setShareVisible(false)} onSend={shareToTargets} onExternal={() => { const content = getShareContent(); if (content && selectedGym) void Share.share({ title: selectedGym.name, message: content.message, url: content.mapUrl }); }} />
    </AppScreen>
  );
}

function GymCard({
  gym,
  index,
  language,
  selected,
  routeSummary,
  onSelect,
  onDirections
}: {
  gym: GymWithStatus;
  index: number;
  language: string;
  selected: boolean;
  routeSummary?: RoutePreviewResult;
  onSelect: () => void;
  onDirections: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Reanimated.View entering={FadeInUp.delay(220 + index * 80).duration(420)}>
    <BlurView intensity={24} tint="light" style={[styles.gymCard, selected && styles.gymCardSelected]}>
      <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [styles.gymCardContent, pressed && styles.pressed]}>
        <View style={styles.gymImageContainer}>
          <LinearGradient colors={getCategoryColors(gym.category)} style={StyleSheet.absoluteFill} />
          <MaterialIcons name={getCategoryIcon(gym.category)} size={34} color="#FFFFFF" />
          <Text style={styles.categoryArtworkLabel}>{gym.category}</Text>
        </View>

        <View style={styles.gymInfo}>
          <View style={styles.gymHeader}>
            <Text numberOfLines={2} style={styles.gymName}>{getLocalizedGymName(t, gym)}</Text>
            {typeof gym.rating === "number" ? <View style={styles.gymRating}><MaterialIcons name="star" size={13} color="#F59E0B" /><Text style={styles.gymRatingNumber}>{formatLocalizedNumber(gym.rating, language, { maximumFractionDigits: 1 })}</Text></View> : null}
          </View>
          <Text style={styles.gymDistance}>
            {t("gymFinder.distanceAway", { distance: `${formatLocalizedNumber(gym.distanceMiles, language, { maximumFractionDigits: 1 })} mi`, defaultValue: `${gym.distanceMiles.toFixed(1)} mi away` })} - {getLocalizedGymNeighborhood(t, gym)}
          </Text>
          <Text numberOfLines={1} style={styles.gymAddress}>{gym.address}</Text>
          <Text numberOfLines={2} style={styles.gymBestFor}>{getLocalizedGymBestFor(t, gym)}</Text>

          <View style={styles.gymFooter}>
            <Text style={styles.detailsUnavailable}>{routeSummary ? formatRouteMeta(routeSummary) : "Calculating route..."}</Text>
            <Pressable accessibilityRole="button" onPress={onDirections} style={({ pressed }) => [styles.gymDirectionsButton, pressed && styles.pressed]}>
              <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gymDirectionsGradient}>
                <Text style={styles.gymDirectionsText}>{t("gymFinder.directions", { defaultValue: "Directions" })}</Text>
                <Navigation color="#ffffff" size={13} strokeWidth={2.5} />
              </LinearGradient>
            </Pressable>
          </View>
          {gym.isPreview ? <Text style={styles.previewLabel}>Preview location</Text> : null}
        </View>
      </Pressable>
    </BlurView>
    </Reanimated.View>
  );
}

function NavigationChooser({ visible, travelMode, onClose, onChoose }: { visible: boolean; travelMode: TravelMode; onClose: () => void; onChoose: (kind: "apple" | "google" | "waze" | "system") => void }) {
  const allOptions: Array<{ id: "apple" | "google" | "waze" | "system"; label: string; icon: keyof typeof MaterialIcons.glyphMap; probe?: string }> = Platform.OS === "ios"
    ? [{ id: "apple", label: "Apple Maps", icon: "map" }, { id: "google", label: "Google Maps", icon: "map", probe: "comgooglemaps://" }, ...(travelMode === "DRIVE" ? [{ id: "waze" as const, label: "Waze", icon: "directions-car" as const, probe: "waze://" }] : [])]
    : [{ id: "google", label: "Google Maps", icon: "map", probe: "google.navigation:q=0,0" }, ...(travelMode === "DRIVE" ? [{ id: "waze" as const, label: "Waze", icon: "directions-car" as const, probe: "waze://" }] : []), { id: "system", label: "Choose another map", icon: "open-in-new" }];
  const [options, setOptions] = useState(allOptions.filter((option) => !option.probe));
  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.all(allOptions.map(async (option) => !option.probe || await Linking.canOpenURL(option.probe))).then((supported) => {
      if (active) setOptions(allOptions.filter((_, index) => supported[index]));
    }).catch(() => { if (active) setOptions(allOptions.filter((option) => !option.probe)); });
    return () => { active = false; };
  }, [visible, travelMode]);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <Pressable style={styles.modalBackdrop} onPress={onClose}>
      <Pressable style={styles.mapChooser} onPress={(event) => event.stopPropagation()}>
        <View style={styles.chooserHandle} />
        <Text style={styles.chooserTitle}>Open navigation with</Text>
        <Text style={styles.chooserSubtitle}>Your destination and route mode will be added automatically.</Text>
        {options.map((option) => <Pressable key={option.id} onPress={() => onChoose(option.id)} style={({ pressed }) => [styles.mapOption, pressed && styles.pressed]}>
          <View style={styles.mapOptionIcon}><MaterialIcons name={option.icon} size={22} color="#6B38D4" /></View>
          <Text style={styles.mapOptionText}>{option.label}</Text><MaterialIcons name="chevron-right" size={22} color="#817B88" />
        </Pressable>)}
        <Pressable onPress={onClose} style={styles.cancelChooser}><Text style={styles.cancelChooserText}>Cancel</Text></Pressable>
      </Pressable>
    </Pressable>
  </Modal>;
}

function LocationShareSheet({ visible, gym, threads, channels, busy, onClose, onSend, onExternal }: { visible: boolean; gym?: GymWithStatus; threads: DirectThread[]; channels: Channel[]; busy: boolean; onClose: () => void; onSend: (targets: string[], note: string) => void; onExternal: () => void }) {
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => { if (!visible) { setQuery(""); setNote(""); setSelected([]); } }, [visible]);
  const needle = query.trim().toLowerCase();
  const candidates = [
    { id: "hub", name: "Post to HUB", meta: "Share with your Peefit community", icon: "groups" as const },
    ...threads.map((thread) => ({ id: `thread:${thread.id}`, name: thread.title || "Peefit friend", meta: thread.threadType === "group" ? "Group chat" : thread.handle || "Private chat", icon: thread.threadType === "group" ? "group" as const : "person" as const })),
    ...channels.map((channel) => ({ id: `channel:${channel.id}`, name: channel.title, meta: `${channel.handle} | Channel`, icon: "campaign" as const }))
  ].filter((item) => !needle || `${item.name} ${item.meta}`.toLowerCase().includes(needle));
  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 20}>
    <Pressable style={styles.modalBackdrop} onPress={onClose}>
      <Pressable style={styles.locationShareSheet} onPress={(event) => event.stopPropagation()}>
        <View style={styles.chooserHandle} />
        <Text style={styles.chooserTitle}>Send location</Text>
        <Text style={styles.chooserSubtitle}>{gym?.name} | Choose one or more friends, groups, or channels.</Text>
        <View style={styles.shareSearch}><Search color="#817B88" size={18} /><TextInput value={query} onChangeText={setQuery} placeholder="Search people, groups, channels" placeholderTextColor="#948D9D" style={styles.shareSearchInput} /></View>
        <ScrollView showsVerticalScrollIndicator={false} style={styles.shareTargetList} keyboardShouldPersistTaps="handled">
          {candidates.map((item) => { const checked = selected.includes(item.id); return <Pressable key={item.id} disabled={busy} onPress={() => toggle(item.id)} style={({ pressed }) => [styles.mapOption, checked && styles.shareTargetSelected, pressed && styles.pressed]}><View style={styles.mapOptionIcon}><MaterialIcons name={item.icon} size={21} color="#6B38D4" /></View><View style={styles.shareTargetCopy}><Text numberOfLines={1} style={styles.mapOptionText}>{item.name}</Text><Text numberOfLines={1} style={styles.shareTargetMeta}>{item.meta}</Text></View><MaterialIcons name={checked ? "check-circle" : "radio-button-unchecked"} size={22} color={checked ? "#6B38D4" : "#A39CAA"} /></Pressable>; })}
          {!candidates.length ? <Text style={styles.shareEmpty}>No matching Peefit destinations.</Text> : null}
        </ScrollView>
        {selected.length ? <><TextInput value={note} onChangeText={setNote} multiline placeholder="Add a message (optional)" placeholderTextColor="#948D9D" style={styles.shareNoteInput} /><Pressable disabled={busy} onPress={() => onSend(selected, note.trim())} style={[styles.shareSendButton, busy && styles.buttonDisabled]}><Text style={styles.shareSendText}>{busy ? "Sending..." : `Send to ${selected.length}`}</Text></Pressable></> : null}
        <Pressable disabled={busy} onPress={onExternal} style={styles.externalShareButton}><Share2 color="#6B38D4" size={18} /><Text style={styles.externalShareText}>Other apps</Text></Pressable>
        <Pressable onPress={onClose} style={styles.cancelChooser}><Text style={styles.cancelChooserText}>Cancel</Text></Pressable>
      </Pressable>
    </Pressable>
    </KeyboardAvoidingView>
  </Modal>;
}
function formatRouteMeta(route: RoutePreviewResult) {
  if (!route.distanceMeters && !route.durationSeconds) return route.message ?? "Route preview";
  const distance = route.distanceMeters ? route.distanceMeters >= 1000 ? `${(route.distanceMeters / 1000).toFixed(1)} km` : `${Math.round(route.distanceMeters)} m` : undefined;
  const totalMinutes = route.durationSeconds ? Math.max(1, Math.round(route.durationSeconds / 60)) : undefined;
  const duration = totalMinutes ? totalMinutes >= 60 ? `${Math.floor(totalMinutes / 60)} hr${Math.floor(totalMinutes / 60) === 1 ? "" : "s"} ${totalMinutes % 60 ? `${totalMinutes % 60} min` : ""}`.trim() : `${totalMinutes} min` : undefined;
  return [duration, distance].filter(Boolean).join(" | ");
}

function getTravelModeLabel(mode: TravelMode) {
  return mode === "BICYCLE" ? "Bike" : mode.charAt(0) + mode.slice(1).toLowerCase();
}

function getCategoryColors(category: GymWithStatus["category"]): readonly [string, string] {
  if (category === "Studio") return ["#A855F7", "#6B38D4"];
  if (category === "Outdoor") return ["#34D399", "#047857"];
  if (category === "Recovery") return ["#38BDF8", "#2563EB"];
  return ["#FF8A34", "#E85D04"];
}
function getCategoryIcon(category: GymWithStatus["category"]): keyof typeof MaterialIcons.glyphMap {
  if (category === "Studio") return "self-improvement";
  if (category === "Outdoor") return "park";
  if (category === "Recovery") return "spa";
  return "fitness-center";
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
  suggestionsCard: {
    overflow: "hidden",
    marginTop: -6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.82)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8
  },
  suggestionRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14, paddingVertical: 8 },
  suggestionIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: "#EEE7FF" },
  suggestionTextWrap: { flex: 1, minWidth: 0 },
  suggestionTitle: { color: "#1A1A2E", fontSize: 14, fontWeight: "900" },
  suggestionSubtitle: { color: "#817B88", marginTop: 2, fontSize: 11, fontWeight: "700" },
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
    left: 22,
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
  mapAttribution: { position: "absolute", right: 8, bottom: 92, zIndex: 7, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.88)" },
  mapAttributionText: { color: "#494454", fontSize: 8, fontWeight: "700" },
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
  routeSummary: { marginBottom: 12, padding: 14, gap: 12, borderWidth: 1, borderColor: "rgba(107,56,212,0.2)", borderRadius: 18, backgroundColor: "#F7F3FF" },
  routeSummaryText: { gap: 2 },
  routeSummaryTitle: { color: "#1A1A2E", fontSize: 15, fontWeight: "900" },
  routeSummaryMeta: { color: "#6B38D4", fontSize: 13, fontWeight: "900" },
  routeWarning: { color: "#92400E", fontSize: 11, fontWeight: "700" },
  routeActions: { flexDirection: "row", gap: 10 },
  startNavigationButton: { minHeight: 44, flex: 1.3, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, backgroundColor: "#6B38D4" },
  startNavigationText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  shareLocationButton: { minHeight: 44, flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderWidth: 1, borderColor: "rgba(107,56,212,0.22)", borderRadius: 14, backgroundColor: "#FFFFFF" },
  shareLocationText: { color: "#6B38D4", fontSize: 13, fontWeight: "900" },
  buttonDisabled: { opacity: 0.55 },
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
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#E2E8F0"
  },
  categoryArtworkLabel: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", textTransform: "uppercase" },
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
  detailsUnavailable: { flexShrink: 1, color: "#817B88", fontSize: 10, fontWeight: "800" },
  previewLabel: { color: "#92400E", marginTop: 7, fontSize: 9, fontWeight: "900", textTransform: "uppercase" },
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
  modalBackdrop: { flex: 1, justifyContent: "flex-end", padding: 16, backgroundColor: "rgba(26,26,46,0.45)" },
  mapChooser: { padding: 18, paddingBottom: 24, borderRadius: 28, backgroundColor: "#FFFCFA", shadowColor: "#000", shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.16, shadowRadius: 24, elevation: 14 },
  locationShareSheet: { maxHeight: "82%", padding: 18, paddingBottom: 20, borderRadius: 28, backgroundColor: "#FFFCFA", shadowColor: "#000", shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.16, shadowRadius: 24, elevation: 14 },
  shareTargetList: { marginTop: 12 },
  shareSearch: { minHeight: 48, marginTop: 14, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: "#DED7E7", borderRadius: 16, backgroundColor: "#FFFFFF" },
  shareSearchInput: { flex: 1, color: "#1A1A2E", fontSize: 14, fontFamily: "BeVietnamPro", paddingVertical: 8 },
  shareTargetSelected: { borderColor: "#A98BEA", backgroundColor: "#F4EEFF" },
  shareEmpty: { paddingVertical: 24, textAlign: "center", color: "#817B88", fontFamily: "BeVietnamPro" },
  shareNoteInput: { minHeight: 64, maxHeight: 110, marginTop: 12, padding: 13, color: "#1A1A2E", fontFamily: "BeVietnamPro", textAlignVertical: "top", borderWidth: 1, borderColor: "#DED7E7", borderRadius: 16, backgroundColor: "#FFFFFF" },
  shareSendButton: { minHeight: 50, marginTop: 10, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: "#6B38D4" },
  shareSendText: { color: "#FFFFFF", fontSize: 15, fontFamily: "ManropeExtraBold" },
  externalShareButton: { minHeight: 44, marginTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  externalShareText: { color: "#6B38D4", fontSize: 13, fontFamily: "BeVietnamProBold" },
  shareSectionLabel: { marginTop: 10, marginBottom: 7, color: "#817B88", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  shareTargetCopy: { flex: 1, minWidth: 0 },
  shareTargetMeta: { marginTop: 2, color: "#817B88", fontSize: 10, fontWeight: "700" },
  chooserHandle: { width: 48, height: 5, alignSelf: "center", marginBottom: 16, borderRadius: 3, backgroundColor: "#D7D0DD" },
  chooserTitle: { color: "#1A1A2E", fontSize: 21, fontWeight: "900" },
  chooserSubtitle: { color: "#817B88", marginTop: 3, marginBottom: 14, fontSize: 12, fontWeight: "700", lineHeight: 17 },
  mapOption: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: "#EEE7FF", borderRadius: 17, backgroundColor: "#FFFFFF" },
  mapOptionIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: "#EEE7FF" },
  mapOptionText: { flex: 1, color: "#1A1A2E", fontSize: 15, fontWeight: "900" },
  cancelChooser: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4, borderRadius: 15, backgroundColor: "#F3EEF8" },
  cancelChooserText: { color: "#6B38D4", fontSize: 14, fontWeight: "900" },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
