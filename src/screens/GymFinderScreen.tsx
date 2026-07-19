import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  ChevronLeft,
  Clock3,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  SlidersHorizontal,
  Star,
  Users
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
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
  const [mapsStatus, setMapsStatus] = useState<string>();
  const entranceAnim = useRef(new Animated.Value(0)).current;

  const filteredGyms = useMemo(
    () => filterGymLocations(gyms, { query, category: selectedCategory }),
    [gyms, query, selectedCategory]
  );
  const selectedGym = filteredGyms.find((gym) => gym.id === selectedGymId) ?? filteredGyms[0] ?? gyms[0];

  useEffect(() => {
    Animated.spring(entranceAnim, {
      toValue: 1,
      useNativeDriver: true,
      damping: 18,
      mass: 1,
      stiffness: 80
    }).start();
  }, [entranceAnim]);

  useEffect(() => {
    if (filteredGyms.length && !filteredGyms.some((gym) => gym.id === selectedGymId)) {
      setSelectedGymId(filteredGyms[0].id);
    }
  }, [filteredGyms, selectedGymId]);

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

  function resetFilters() {
    HapticService.selection();
    setQuery("");
    setSelectedCategory("All");
    setMapsStatus(t("gymFinder.filtersReset", { defaultValue: "Showing all nearby training options." }));
  }

  const contentStyle = {
    opacity: entranceAnim,
    transform: [
      {
        translateY: entranceAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0]
        })
      }
    ]
  };

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.backgroundGlowTop} />
      <View style={styles.backgroundGlowBottom} />

      <Animated.View style={[styles.screenContent, contentStyle]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color="#0A1E3D" size={23} strokeWidth={2.4} />
          </Pressable>

          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>{t("gymFinder.title", { defaultValue: "Find Gyms" })}</Text>
            <Text style={styles.headerSubtitle}>
              {t("gymFinder.nearby", { defaultValue: "Nearby training spaces" })}
            </Text>
          </View>

          <Pressable accessibilityRole="button" onPress={resetFilters} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <SlidersHorizontal color="#0A1E3D" size={21} strokeWidth={2.3} />
          </Pressable>
        </View>

        <BlurView intensity={26} tint="light" style={styles.searchCard}>
          <View style={styles.searchIconWrap}>
            <Search color="#64748B" size={21} strokeWidth={2.2} />
          </View>
          <TextInput
            style={styles.searchInput}
            placeholder={t("gymFinder.search", { defaultValue: "Search for gyms or studios..." })}
            placeholderTextColor="#94A3B8"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          <Pressable accessibilityRole="button" onPress={resetFilters} style={({ pressed }) => [styles.locationButton, pressed && styles.pressed]}>
            <LocateFixed color="#3B82F6" size={20} strokeWidth={2.4} />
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
              <Text style={[styles.categoryPillText, selectedCategory === category && styles.categoryPillTextActive]}>
                {getLocalizedGymCategory(t, category)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <GymMapPreview
          gyms={filteredGyms}
          selectedGym={selectedGym}
          onSelectGym={setSelectedGymId}
          onDirections={openDirections}
        />

        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryTitle}>
              {t("gymFinder.results", { count: filteredGyms.length, defaultValue: `${filteredGyms.length} results` })}
            </Text>
            <Text style={styles.summarySubtitle}>
              {selectedCategory === "All" ? t("gymFinder.allTrainingOptions", { defaultValue: "All training options" }) : getLocalizedGymCategory(t, selectedCategory)}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>{t("gymFinder.live", { defaultValue: "Live" })}</Text>
          </View>
        </View>

        {mapsStatus ? (
          <BlurView intensity={18} tint="light" style={styles.statusToast}>
            <Text style={styles.statusToastText}>{mapsStatus}</Text>
          </BlurView>
        ) : null}

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
          {filteredGyms.length ? (
            filteredGyms.map((gym, index) => (
              <GymCard
                key={gym.id}
                gym={gym}
                language={i18n.language}
                imageUrl={gymImages[index % gymImages.length]}
                selected={selectedGym?.id === gym.id}
                onSelect={() => setSelectedGymId(gym.id)}
                onDirections={() => openDirections(gym)}
              />
            ))
          ) : (
            <BlurView intensity={22} tint="light" style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>{t("gymFinder.noGyms", { defaultValue: "No gyms found" })}</Text>
              <Text style={styles.emptyText}>
                {t("gymFinder.noGymsSub", { defaultValue: "Try another search or reset your filters." })}
              </Text>
            </BlurView>
          )}
        </ScrollView>
      </Animated.View>
    </AppScreen>
  );
}

function GymMapPreview({
  gyms,
  selectedGym,
  onSelectGym,
  onDirections
}: {
  gyms: GymWithStatus[];
  selectedGym?: GymWithStatus;
  onSelectGym: (gymId: string) => void;
  onDirections: (gym: GymWithStatus) => void;
}) {
  const { t, i18n } = useTranslation();
  const visibleGyms = gyms.slice(0, 6);

  return (
    <BlurView intensity={26} tint="light" style={styles.mapCard}>
      <View style={styles.mapHeader}>
        <View>
          <Text style={styles.mapTitle}>{t("gymFinder.mapView", { defaultValue: "Map view" })}</Text>
          <Text style={styles.mapSubtitle}>{t("gymFinder.tapPin", { defaultValue: "Tap a pin to preview a location" })}</Text>
        </View>
        <View style={styles.mapCountBadge}>
          <MapPin color="#3B82F6" size={13} strokeWidth={2.5} />
          <Text style={styles.mapCountText}>{visibleGyms.length}</Text>
        </View>
      </View>

      <View style={styles.mapCanvas}>
        <LinearGradient colors={["#E6EEF7", "#F8FAFC"]} style={StyleSheet.absoluteFill} />
        <View style={styles.mapBlockOne} />
        <View style={styles.mapBlockTwo} />
        <View style={styles.mapBlockThree} />
        <View style={[styles.mapRoad, styles.mapRoadPrimary]} />
        <View style={[styles.mapRoad, styles.mapRoadSecondary]} />
        <View style={[styles.mapRoad, styles.mapRoadTertiary]} />

        <View style={styles.userLocation}>
          <View style={styles.userLocationPulse} />
          <View style={styles.userLocationDot} />
        </View>

        {visibleGyms.map((gym, index) => {
          const selected = selectedGym?.id === gym.id;
          const top = 22 + ((index * 19) % 52);
          const left = 13 + ((index * 25) % 68);

          return (
            <Pressable
              key={gym.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                HapticService.selection();
                onSelectGym(gym.id);
              }}
              style={[
                styles.mapPin,
                { top: `${top}%`, left: `${left}%` },
                selected && styles.mapPinSelected
              ]}
            >
              {selected ? (
                <View style={styles.mapPinTooltip}>
                  <Text numberOfLines={1} style={styles.mapPinTooltipText}>{getLocalizedGymName(t, gym)}</Text>
                </View>
              ) : null}
              <LinearGradient colors={selected ? ["#3B82F6", "#8B5CF6"] : ["#0A1E3D", "#334155"]} style={styles.mapPinIcon}>
                <MapPin color="#ffffff" fill="#ffffff" size={15} strokeWidth={2.4} />
              </LinearGradient>
            </Pressable>
          );
        })}
      </View>

      {selectedGym ? (
        <View style={styles.mapSelectedRow}>
          <View style={styles.mapSelectedCopy}>
            <Text numberOfLines={1} style={styles.mapSelectedName}>{getLocalizedGymName(t, selectedGym)}</Text>
            <Text numberOfLines={1} style={styles.mapSelectedMeta}>
              {formatLocalizedNumber(selectedGym.distanceMiles, i18n.language, { maximumFractionDigits: 1 })} mi - {selectedGym.address}
            </Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => onDirections(selectedGym)} style={({ pressed }) => [styles.mapDirectionsButton, pressed && styles.pressed]}>
            <Navigation color="#ffffff" size={14} strokeWidth={2.5} />
          </Pressable>
        </View>
      ) : null}
    </BlurView>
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
      <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [pressed && styles.pressed]}>
      <View style={styles.cardTopRow}>
        <View style={[styles.statusPill, gym.openNow ? styles.statusPillOpen : styles.statusPillClosed]}>
          <View style={[styles.statusDot, gym.openNow ? styles.statusDotOpen : styles.statusDotClosed]} />
          <Text style={[styles.statusText, gym.openNow ? styles.statusTextOpen : styles.statusTextClosed]}>
            {gym.openNow ? t("gymFinder.open", { defaultValue: "Open" }) : t("gymFinder.closed", { defaultValue: "Closed" })}
          </Text>
        </View>
        <Text style={styles.distanceText}>
          {t("gymFinder.distanceAway", {
            distance: `${formatLocalizedNumber(gym.distanceMiles, language, { maximumFractionDigits: 1 })} mi`,
            defaultValue: `${gym.distanceMiles.toFixed(1)} mi away`
          })}
        </Text>
      </View>

      <View style={styles.gymMainRow}>
        <View style={styles.gymCopy}>
          <Text numberOfLines={2} style={styles.gymName}>{getLocalizedGymName(t, gym)}</Text>
          <View style={styles.addressRow}>
            <MapPin color="#64748B" size={14} strokeWidth={2.4} />
            <Text numberOfLines={1} style={styles.gymAddress}>{gym.address}</Text>
          </View>
          <Text numberOfLines={2} style={styles.gymBestFor}>{getLocalizedGymBestFor(t, gym)}</Text>
        </View>

        <View style={styles.gymImageContainer}>
          {imageFailed ? (
            <LinearGradient colors={["#E0F2FE", "#EDE9FE"]} style={StyleSheet.absoluteFill} />
          ) : (
            <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.gymImage} />
          )}
        </View>
      </View>

      <View style={styles.gymFooter}>
        <View style={styles.footerMeta}>
          <View style={styles.avatarStack}>
            <View style={[styles.memberAvatar, styles.memberAvatarOne]}>
              <Users color="#ffffff" size={11} strokeWidth={2.4} />
            </View>
            <View style={[styles.memberAvatar, styles.memberAvatarTwo]}>
              <Star color="#ffffff" fill="#ffffff" size={10} strokeWidth={2.2} />
            </View>
          </View>

          <View style={styles.footerTextGroup}>
            <Text style={styles.ratingText}>
              {formatLocalizedNumber(gym.rating, language, { maximumFractionDigits: 1 })} ({formatLocalizedNumber(gym.reviewCount, language)})
            </Text>
            <View style={styles.hoursRow}>
              <Clock3 color="#64748B" size={12} strokeWidth={2.4} />
              <Text numberOfLines={1} style={styles.hoursText}>
                {gym.openNow ? getLocalizedGymStatus(t, gym, language) : t("gymFinder.opensAt", { time: getLocalizedGymOpenTime(gym, language), defaultValue: `Opens at ${getLocalizedGymOpenTime(gym, language)}` })}
              </Text>
            </View>
          </View>
        </View>

        <Pressable accessibilityRole="button" onPress={onDirections} style={({ pressed }) => [styles.directionsButton, pressed && styles.pressed]}>
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.directionsGradient}>
            <Navigation color="#ffffff" size={14} strokeWidth={2.5} />
            <Text style={styles.directionsText}>{t("gymFinder.directions", { defaultValue: "Directions" })}</Text>
          </LinearGradient>
        </Pressable>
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

function getLocalizedGymStatus(t: ReturnType<typeof useTranslation>["t"], gym: GymWithStatus, language: string) {
  const time = new Date();
  time.setHours(gym.openNow ? gym.closeHour : gym.openHour, 0, 0, 0);

  return gym.openNow
    ? t("gymFinder.openUntil", { time: formatLocalizedTime(time, language, { hour: "numeric", minute: "2-digit" }) })
    : t("gymFinder.opensAt", { time: formatLocalizedTime(time, language, { hour: "numeric", minute: "2-digit" }) });
}

function getLocalizedGymOpenTime(gym: GymWithStatus, language: string) {
  const time = new Date();
  time.setHours(gym.openHour, 0, 0, 0);
  return formatLocalizedTime(time, language, { hour: "numeric", minute: "2-digit" });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 0,
    backgroundColor: "#F0F4F8"
  },
  backgroundGlowTop: {
    position: "absolute",
    top: -92,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(139,92,246,0.12)"
  },
  backgroundGlowBottom: {
    position: "absolute",
    bottom: -120,
    left: -86,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(59,130,246,0.12)"
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 18
  },
  iconButton: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.76)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  headerTitleWrap: {
    flex: 1
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  headerSubtitle: {
    color: "#64748B",
    marginTop: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  searchCard: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    gap: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 5
  },
  searchIconWrap: {
    width: 30,
    alignItems: "center"
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#0A1E3D",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22,
    padding: 0
  },
  locationButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#E0F2FE"
  },
  categoryRow: {
    gap: 10,
    paddingTop: 18,
    paddingBottom: 8,
    paddingRight: 6
  },
  categoryPill: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2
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
  mapCard: {
    overflow: "hidden",
    marginTop: 8,
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  mapHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12
  },
  mapTitle: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  mapSubtitle: {
    color: "#64748B",
    marginTop: 1,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  mapCountBadge: {
    minWidth: 44,
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#E0F2FE"
  },
  mapCountText: {
    color: "#0F4E7A",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  mapCanvas: {
    height: 166,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 24,
    backgroundColor: "#E6EEF7"
  },
  mapBlockOne: {
    position: "absolute",
    top: 16,
    left: 18,
    width: 96,
    height: 54,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.48)"
  },
  mapBlockTwo: {
    position: "absolute",
    right: 18,
    bottom: 18,
    width: 118,
    height: 62,
    borderRadius: 20,
    backgroundColor: "rgba(139,92,246,0.1)"
  },
  mapBlockThree: {
    position: "absolute",
    top: 22,
    right: 78,
    width: 74,
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  mapRoad: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  mapRoadPrimary: {
    top: 74,
    left: -24,
    width: "122%",
    height: 18,
    transform: [{ rotate: "-12deg" }]
  },
  mapRoadSecondary: {
    top: 30,
    left: "46%",
    width: 18,
    height: "118%",
    transform: [{ rotate: "15deg" }]
  },
  mapRoadTertiary: {
    bottom: 28,
    left: -18,
    width: "112%",
    height: 13,
    transform: [{ rotate: "11deg" }]
  },
  userLocation: {
    position: "absolute",
    top: "52%",
    left: "50%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -9,
    marginLeft: -9
  },
  userLocationPulse: {
    position: "absolute",
    width: 46,
    height: 46,
    borderWidth: 2,
    borderColor: "rgba(59,130,246,0.18)",
    borderRadius: 23,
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
  mapPin: {
    position: "absolute",
    alignItems: "center",
    zIndex: 3
  },
  mapPinSelected: {
    zIndex: 5,
    transform: [{ scale: 1.05 }]
  },
  mapPinTooltip: {
    maxWidth: 134,
    marginBottom: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.92)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4
  },
  mapPinTooltipText: {
    color: "#0A1E3D",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  mapPinIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#ffffff",
    borderRadius: 17,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5
  },
  mapSelectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    paddingHorizontal: 3
  },
  mapSelectedCopy: {
    flex: 1,
    minWidth: 0
  },
  mapSelectedName: {
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  mapSelectedMeta: {
    color: "#64748B",
    marginTop: 1,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  mapDirectionsButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "#0A1E3D"
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    paddingBottom: 12
  },
  summaryTitle: {
    color: "#0A1E3D",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  summarySubtitle: {
    color: "#64748B",
    marginTop: 1,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(16,185,129,0.12)"
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10B981"
  },
  liveText: {
    color: "#047857",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statusToast: {
    overflow: "hidden",
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  statusToastText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
    textAlign: "center"
  },
  listContent: {
    paddingBottom: 36
  },
  gymCard: {
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.84)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 6
  },
  gymCardSelected: {
    borderColor: "rgba(59,130,246,0.42)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999
  },
  statusPillOpen: {
    backgroundColor: "rgba(16,185,129,0.12)"
  },
  statusPillClosed: {
    backgroundColor: "rgba(239,68,68,0.1)"
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  statusDotOpen: {
    backgroundColor: "#10B981"
  },
  statusDotClosed: {
    backgroundColor: "#EF4444"
  },
  statusText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statusTextOpen: {
    color: "#047857"
  },
  statusTextClosed: {
    color: "#DC2626"
  },
  distanceText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  gymMainRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 14
  },
  gymCopy: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 2
  },
  gymName: {
    color: "#0A1E3D",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7
  },
  gymAddress: {
    flex: 1,
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  gymBestFor: {
    color: "#334155",
    marginTop: 9,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  gymImageContainer: {
    width: 104,
    height: 104,
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: "#E2E8F0"
  },
  gymImage: {
    width: "100%",
    height: "100%"
  },
  gymFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 16
  },
  footerMeta: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  avatarStack: {
    width: 46,
    height: 30
  },
  memberAvatar: {
    position: "absolute",
    top: 0,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#ffffff",
    borderRadius: 15
  },
  memberAvatarOne: {
    left: 0,
    backgroundColor: "#3B82F6"
  },
  memberAvatarTwo: {
    left: 16,
    backgroundColor: "#8B5CF6"
  },
  footerTextGroup: {
    flex: 1,
    minWidth: 0
  },
  ratingText: {
    color: "#0A1E3D",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2
  },
  hoursText: {
    flex: 1,
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  directionsButton: {
    overflow: "hidden",
    borderRadius: 18
  },
  directionsGradient: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  directionsText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.2,
    lineHeight: 16
  },
  emptyCard: {
    alignItems: "center",
    overflow: "hidden",
    padding: 28,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.84)"
  },
  emptyTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  emptyText: {
    color: "#64748B",
    marginTop: 6,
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
