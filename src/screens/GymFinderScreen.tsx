import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, MapPin, Mic, Navigation, Search, Settings, SlidersHorizontal, Sparkles, Star } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { Animated, Dimensions, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { filterGymLocations, getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { formatLocalizedNumber, formatLocalizedTime } from "../utils/localeFormat";

const { height } = Dimensions.get("window");

const gymImages = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAphF1sgrKqh06VTyTuFE7xJwQ1YSx5RiNJrCI6rhKsm45xFi-pqhFmgeUgzBPkKuWc7BTQ1HqIb9LHKoh-B6x63y76UcdpWsM_yHFjgy2Cbx_-cgiYIhGi5OOKJozkdfjv1HNiusMggDlygDDZjfLEeV-Lc8StmDns22ZUkGJs48ZrGEDQFW5csU5Vs4WQqAOET-IOm00qcxGsbq3eObdrIDQVZj_1mWtCAjnMuGGHRDZDUrWzfy36K8IF6KBhgBUWZIJDBHkQB4w",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBEEUVcWllYua66A2bSYYx3Vsg3rK_LwPIuXHvcsiny6VnBMTbQ44t35ytRQKVJ8kJOKYH0bapNaB0Y9sHnOA9iuyyTqyBoDU5xPrZCD7JGyseC8Oada9WkpY8rHUeLqL0zHbYEMPMZBTTNNga_1-bUPBiq91zfQgqRAIKtOwl1ZH4nEi-VNjw8nlQHUltzp9t4g20WYQyzYfY5_RP9AO-hzr6Wt3U3Ck1v8OKMgpEvLIkCWxCgYC3JeFxG1iKY4Iiyf8erYK-I3AY",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCJYngbDDrBXorRoy6revtDBV25CMJBvGa4-P3BCmil_hZBPFoMxRmV-vOVTct5cLKyFHwY9aV4YCcIGOary8DyfCkcyw3PNtcv9DkMvxe9Y8EUYr5AKl_nz2_0M1gV8DQtl8ske2ilKOUBZeQvr9v4UDp5Lya9EeDLbcGs_4Z8Q-gHSytJVz4-dig7sX_llcgv18DofK4GTYNaYtzFBceExaEpfq3m-0NQ0S1yQ-nEe_DsoFF3VYL-gjL1OmEWFm5LZ3uQPIGXxVE",
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1593079831268-3381b0db4a77?auto=format&fit=crop&w=900&q=80"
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

  async function openDirections(gym: GymWithStatus) {
    const url = buildGoogleMapsDirectionsUrl(gym);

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
    outputRange: [height * 0.68, height * 0.2]
  });

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.mapContainer}>
        <View style={styles.mapBackground}>
          <View style={styles.mapGridHorizontal} />
          <View style={styles.mapGridVertical} />
          <View style={[styles.mapRoad, styles.mapRoadPrimary]} />
          <View style={[styles.mapRoad, styles.mapRoadSecondary]} />

          <View style={styles.userLocation}>
            <View style={styles.userLocationPulse} />
            <View style={styles.userLocationDot} />
          </View>

          {gyms.map((gym, index) => (
            <Pressable
              key={gym.id}
              accessibilityRole="button"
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
                  top: `${22 + ((index * 17) % 52)}%`,
                  left: `${14 + ((index * 23) % 66)}%`
                },
                selectedGym?.id === gym.id && styles.gymPinSelected
              ]}
            >
              <View style={styles.gymPinTooltip}>
                <Text numberOfLines={1} style={styles.gymPinTooltipText}>{getLocalizedGymName(t, gym)}</Text>
              </View>
              <View style={styles.gymPinIcon}>
                <MapPin color="#ffffff" fill={selectedGym?.id === gym.id ? "#cebdff" : "#6c3ce1"} size={27} />
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.topControls}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <ChevronLeft color="#cebdff" size={22} />
            </Pressable>
            <BlurView intensity={22} tint="dark" style={styles.headerTitlePill}>
              <Text numberOfLines={1} style={styles.headerTitleText}>{t("gymFinder.title")}</Text>
            </BlurView>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Bell color="#cebdff" size={20} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Settings")} style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}>
              <Settings color="#cebdff" size={20} />
            </Pressable>
          </View>

          <BlurView intensity={22} tint="dark" style={styles.searchBar}>
            <Search color="rgba(255,255,255,0.48)" size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder={t("gymFinder.search")}
              placeholderTextColor="rgba(255,255,255,0.42)"
              value={query}
              onChangeText={setQuery}
            />
            <Mic color="#cebdff" size={18} />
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
          <BlurView intensity={20} tint="dark" style={styles.filterButtonBlur}>
            <SlidersHorizontal color="#ffffff" size={24} />
          </BlurView>
        </Pressable>

        {mapsStatus ? (
          <BlurView intensity={18} tint="dark" style={styles.statusToast}>
            <Text style={styles.statusToastText}>{mapsStatus}</Text>
          </BlurView>
        ) : null}
      </View>

      <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: sheetTransform }] }]}>
        <BlurView intensity={30} tint="dark" style={styles.bottomSheetBlur}>
          <Pressable accessibilityRole="button" onPress={toggleSheet} style={styles.sheetHandle}>
            <View style={styles.sheetHandleBar} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>{t("gymFinder.nearby")}</Text>
                <Text style={styles.sheetSubtitle}>{selectedCategory === "All" ? t("gymFinder.allTrainingOptions") : getLocalizedGymCategory(t, selectedCategory)}</Text>
              </View>
              <Text style={styles.sheetCount}>{t("gymFinder.results", { count: filteredGyms.length })}</Text>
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
              <BlurView intensity={18} tint="dark" style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{t("gymFinder.noGyms")}</Text>
                <Text style={styles.emptyText}>{t("gymFinder.noGymsSub")}</Text>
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
    <BlurView intensity={20} tint="dark" style={[styles.gymCard, selected && styles.gymCardSelected]}>
      <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [styles.gymCardContent, pressed && styles.pressed]}>
        <View style={styles.gymImageContainer}>
          {imageFailed ? (
            <LinearGradient colors={["rgba(108,60,225,0.72)", "rgba(71,214,255,0.32)"]} style={StyleSheet.absoluteFill} />
          ) : (
            <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.gymImage} />
          )}
          <LinearGradient colors={["rgba(10,10,26,0)", "rgba(10,10,26,0.42)"]} style={StyleSheet.absoluteFill} />
        </View>

        <View style={styles.gymInfo}>
          <View style={styles.gymHeader}>
            <Text numberOfLines={2} style={styles.gymName}>{getLocalizedGymName(t, gym)}</Text>
            <View style={styles.gymRating}>
              <Star color="#ffb3b0" fill="#ffb3b0" size={12} />
              <Text style={styles.gymRatingNumber}>{formatLocalizedNumber(gym.rating, language, { maximumFractionDigits: 1 })}</Text>
            </View>
          </View>
          <Text style={styles.gymDistance}>{t("gymFinder.distanceAway", { distance: `${formatLocalizedNumber(gym.distanceMiles, language, { maximumFractionDigits: 1 })} mi`, defaultValue: `${gym.distanceMiles.toFixed(1)} mi away` })} - {getLocalizedGymNeighborhood(t, gym)}</Text>
          <Text numberOfLines={2} style={styles.gymAddress}>{gym.address}</Text>
          <Text numberOfLines={2} style={styles.gymBestFor}>{getLocalizedGymBestFor(t, gym)}</Text>

          <View style={styles.gymFooter}>
            <View style={[styles.gymHours, gym.openNow ? styles.gymHoursOpen : styles.gymHoursClosed]}>
              <Text style={styles.gymHoursText}>{gym.openNow ? getLocalizedGymStatus(t, gym, language) : t("gymFinder.closed", { defaultValue: "Closed" })}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onDirections} style={({ pressed }) => [styles.gymDirectionsButton, pressed && styles.pressed]}>
              <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gymDirectionsGradient}>
                <Text style={styles.gymDirectionsText}>{t("gymFinder.directions")}</Text>
                <Navigation color="#ffffff" size={13} />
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

function buildGoogleMapsDirectionsUrl(gym: GymWithStatus) {
  const destination = encodeURIComponent(`${gym.name}, ${gym.address}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=walking`;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0
  },
  mapContainer: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#0a0a1a"
  },
  mapBackground: {
    flex: 1,
    position: "relative",
    backgroundColor: "#161221"
  },
  mapGridHorizontal: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.28,
    backgroundColor: "rgba(255,255,255,0.025)"
  },
  mapGridVertical: {
    position: "absolute",
    top: "-20%",
    left: "48%",
    width: 90,
    height: "140%",
    transform: [{ rotate: "18deg" }],
    backgroundColor: "rgba(255,255,255,0.045)"
  },
  mapRoad: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  mapRoadPrimary: {
    top: "24%",
    left: "-10%",
    width: "130%",
    height: 26,
    transform: [{ rotate: "-18deg" }]
  },
  mapRoadSecondary: {
    top: "56%",
    left: "-10%",
    width: "130%",
    height: 20,
    transform: [{ rotate: "14deg" }]
  },
  userLocation: {
    position: "absolute",
    top: "50%",
    left: "50%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -8,
    marginLeft: -8
  },
  userLocationPulse: {
    position: "absolute",
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: "rgba(108,60,225,0.32)",
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.22)"
  },
  userLocationDot: {
    width: 17,
    height: 17,
    borderWidth: 2,
    borderColor: "#ffffff",
    borderRadius: 999,
    backgroundColor: "#6c3ce1",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.62,
    shadowRadius: 20,
    elevation: 10
  },
  gymPin: {
    position: "absolute",
    alignItems: "center"
  },
  gymPinSelected: {
    transform: [{ scale: 1.06 }]
  },
  gymPinTooltip: {
    maxWidth: 130,
    marginBottom: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    backgroundColor: "rgba(33,30,40,0.82)"
  },
  gymPinTooltipText: {
    color: "#ffffff",
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 12
  },
  gymPinIcon: {
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4
  },
  topControls: {
    position: "absolute",
    top: 18,
    right: 16,
    left: 16,
    gap: 10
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
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(33,27,49,0.72)"
  },
  headerTitlePill: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(33,27,49,0.72)"
  },
  headerTitleText: {
    color: "#e7e0ee",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  searchBar: {
    alignSelf: "stretch",
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    overflow: "hidden",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(33,27,49,0.72)"
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 22,
    padding: 0
  },
  categoryRow: {
    gap: 8,
    paddingRight: 4
  },
  categoryPill: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    backgroundColor: "rgba(33,27,49,0.64)"
  },
  categoryPillActive: {
    borderColor: "#6c3ce1",
    backgroundColor: "#6c3ce1"
  },
  categoryPillText: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  categoryPillTextActive: {
    color: "#ffffff"
  },
  filterButton: {
    position: "absolute",
    right: 24,
    bottom: 120,
    zIndex: 10
  },
  filterButtonBlur: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(33,27,49,0.72)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6
  },
  statusToast: {
    position: "absolute",
    right: 20,
    bottom: 190,
    left: 20,
    overflow: "hidden",
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    backgroundColor: "rgba(33,27,49,0.76)"
  },
  statusToastText: {
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "700",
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
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(33,27,49,0.76)"
  },
  sheetHandle: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 16
  },
  sheetHandleBar: {
    width: 48,
    height: 4,
    marginBottom: 16,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.22)"
  },
  sheetHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20
  },
  sheetTitle: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  sheetSubtitle: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  sheetCount: {
    color: "#cebdff",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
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
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  gymCardSelected: {
    borderColor: "rgba(206,189,255,0.42)"
  },
  gymCardContent: {
    flexDirection: "row",
    gap: 14
  },
  gymImageContainer: {
    width: 84,
    height: 92,
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)"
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
    color: "#ffffff",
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
    color: "#ffb3b0",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  gymDistance: {
    color: "#cebdff",
    marginTop: 4,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  gymAddress: {
    color: "rgba(255,255,255,0.54)",
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15
  },
  gymBestFor: {
    color: "rgba(255,255,255,0.66)",
    marginTop: 4,
    fontSize: 12,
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
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: 999,
    backgroundColor: "rgba(43,40,50,0.8)"
  },
  gymHoursOpen: {
    borderColor: "rgba(0,245,160,0.18)"
  },
  gymHoursClosed: {
    borderColor: "rgba(255,179,176,0.2)"
  },
  gymHoursText: {
    color: "#e7e0ee",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 14
  },
  gymDirectionsButton: {
    overflow: "hidden",
    borderRadius: 12
  },
  gymDirectionsGradient: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6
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
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  emptyTitle: {
    color: "#e7e0ee",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  emptyText: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
