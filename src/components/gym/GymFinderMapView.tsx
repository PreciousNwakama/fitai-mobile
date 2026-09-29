import { forwardRef, useImperativeHandle, useMemo, useRef, type ComponentType } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { MapPin } from "lucide-react-native";
import type { LatLng, Region } from "react-native-maps";

import type { GymWithStatus } from "../../data/gymFinder";
import type { MapCoordinate } from "../../services/GymFinderMapService";

declare const require: (moduleName: string) => unknown;

export type GymFinderMapHandle = {
  focusOnGym: (gym: GymWithStatus) => void;
  fitToCoordinates: (coordinates: LatLng[], options?: { bottomPadding?: number }) => void;
};

type GymFinderMapViewProps = {
  currentLocation: MapCoordinate;
  gyms: GymWithStatus[];
  locationGranted: boolean;
  routeCoordinates: MapCoordinate[];
  selectedGym?: GymWithStatus;
  onSelectGym: (gym: GymWithStatus) => void;
  getGymName: (gym: GymWithStatus) => string;
  onMapPress?: () => void;
};

const initialRegion: Region = {
  latitude: 37.7858,
  longitude: -122.4064,
  latitudeDelta: 0.075,
  longitudeDelta: 0.075
};

type ReactNativeMapsModule = {
  default: ComponentType<any>;
  Marker: ComponentType<any>;
  Polyline: ComponentType<any>;
};

type ReactNativeMapsRequiredModule = Partial<ReactNativeMapsModule> & ComponentType<any>;

export const GymFinderMapView = forwardRef<GymFinderMapHandle, GymFinderMapViewProps>(function GymFinderMapView(
  {
    currentLocation,
    gyms,
    locationGranted,
    routeCoordinates,
    selectedGym,
    onSelectGym,
    getGymName,
    onMapPress
  },
  ref
) {
  const maps = useMemo(() => getReactNativeMaps(), []);
  const mapRef = useRef<any>(null);

  useImperativeHandle(ref, () => ({
    focusOnGym(gym) {
      mapRef.current?.animateToRegion({
        latitude: gym.coordinates.latitude,
        longitude: gym.coordinates.longitude,
        latitudeDelta: 0.025,
        longitudeDelta: 0.025
      }, 450);
    },
    fitToCoordinates(coordinates, options) {
      mapRef.current?.fitToCoordinates(coordinates, {
        animated: true,
        edgePadding: {
          top: 190,
          right: 64,
          bottom: options?.bottomPadding ?? 260,
          left: 64
        }
      });
    }
  }));

  if (!maps) {
    return (
      <FallbackGymMap
        currentLocation={currentLocation}
        gyms={gyms}
        locationGranted={locationGranted}
        selectedGym={selectedGym}
        routeCoordinates={routeCoordinates}
        onSelectGym={onSelectGym}
        getGymName={getGymName}
      />
    );
  }

  const MapView = maps.default;
  const Marker = maps.Marker;
  const Polyline = maps.Polyline;

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      showsUserLocation={locationGranted}
      showsMyLocationButton={false}
      toolbarEnabled={false}
      customMapStyle={lightMapStyle}
      onPress={onMapPress}
    >
      <Marker coordinate={currentLocation} anchor={{ x: 0.5, y: 0.5 }}>
        <View style={styles.userLocationMarker}>
          <View style={styles.userLocationPulse} />
          <View style={styles.userLocationDot} />
        </View>
      </Marker>

      {gyms.filter((gym) => routeCoordinates.length < 2 || selectedGym?.id === gym.id).map((gym) => {
        const selected = selectedGym?.id === gym.id;

        return (
          <Marker
            key={gym.id}
            coordinate={gym.coordinates}
            onPress={() => onSelectGym(gym)}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={[styles.markerWrap, !selected && styles.markerWrapMuted]}>
              {selected ? (
                <BlurView intensity={22} tint="light" style={styles.markerTooltip}>
                  <Text numberOfLines={1} style={styles.markerTooltipText}>{getGymName(gym)}</Text>
                </BlurView>
              ) : null}
              <LinearGradient colors={selected ? ["#6B38D4", "#8B5CF6"] : ["#5F5A69", "#817B88"]} style={[styles.markerPin, selected && styles.markerPinSelected]}>
                <MapPin color="#ffffff" fill="#ffffff" size={selected ? 18 : 14} strokeWidth={2.2} />
              </LinearGradient>
            </View>
          </Marker>
        );
      })}

      {routeCoordinates.length > 1 ? (
        <>
          <Polyline coordinates={routeCoordinates} strokeColor="#FFFFFF" strokeWidth={9} lineCap="round" lineJoin="round" />
          <Polyline coordinates={routeCoordinates} strokeColor="#6B38D4" strokeWidth={5} lineCap="round" lineJoin="round" />
        </>
      ) : null}
    </MapView>
  );
});

function FallbackGymMap({
  gyms,
  selectedGym,
  routeCoordinates,
  onSelectGym,
  getGymName
}: GymFinderMapViewProps) {
  const visibleGyms = gyms.slice(0, 8);

  return (
    <LinearGradient colors={["#F5F0EB", "#FBF8F4", "#EEE7DF"]} style={StyleSheet.absoluteFill}>
      <View style={styles.fallbackRoadPrimary} />
      <View style={styles.fallbackRoadSecondary} />
      <View style={styles.fallbackRoadTertiary} />
      {routeCoordinates.length > 1 ? <View style={styles.fallbackRoute} /> : null}

      <View style={styles.fallbackUserMarker}>
        <View style={styles.userLocationPulse} />
        <View style={styles.userLocationDot} />
      </View>

      {visibleGyms.map((gym, index) => {
        const selected = selectedGym?.id === gym.id;
        const position = fallbackPositions[index % fallbackPositions.length];

        return (
          <Pressable
            key={gym.id}
            accessibilityRole="button"
            onPress={() => onSelectGym(gym)}
            style={[styles.fallbackPinWrap, { top: position.top, left: position.left }]}
          >
            {selected ? (
              <BlurView intensity={20} tint="light" style={styles.markerTooltip}>
                <Text numberOfLines={1} style={styles.markerTooltipText}>{getGymName(gym)}</Text>
              </BlurView>
            ) : null}
            <LinearGradient colors={selected ? ["#6B38D4", "#A855F7"] : ["#1A1A2E", "#494454"]} style={styles.markerPin}>
              <MapPin color="#ffffff" fill="#ffffff" size={17} strokeWidth={2.5} />
            </LinearGradient>
          </Pressable>
        );
      })}
    </LinearGradient>
  );
}

function getReactNativeMaps(): ReactNativeMapsModule | undefined {
  try {
    const maps = require("react-native-maps") as ReactNativeMapsRequiredModule;
    const MapComponent = maps.default ?? maps;

    if (!MapComponent || !maps.Marker || !maps.Polyline) {
      return undefined;
    }

    return {
      default: MapComponent,
      Marker: maps.Marker,
      Polyline: maps.Polyline
    };
  } catch {
    return undefined;
  }
}

const fallbackPositions: Array<{ top: `${number}%`; left: `${number}%` }> = [
  { top: "31%", left: "24%" },
  { top: "42%", left: "66%" },
  { top: "58%", left: "40%" },
  { top: "22%", left: "74%" },
  { top: "68%", left: "20%" },
  { top: "74%", left: "70%" },
  { top: "48%", left: "18%" },
  { top: "30%", left: "52%" }
];

const lightMapStyle = [
  {
    elementType: "labels.text.fill",
    stylers: [{ color: "#6B6772" }]
  },
  {
    elementType: "labels.text.stroke",
    stylers: [{ color: "#FAF8F5" }, { weight: 2 }]
  },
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
    stylers: [{ color: "#E8DED2" }]
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#FFFFFF" }, { lightness: 12 }]
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#77727E" }]
  },
  {
    featureType: "landscape",
    stylers: [{ color: "#F5F0EB" }]
  }
];

const styles = StyleSheet.create({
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
    borderColor: "rgba(107,56,212,0.2)",
    borderRadius: 24,
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  userLocationDot: {
    width: 18,
    height: 18,
    borderWidth: 3,
    borderColor: "#ffffff",
    borderRadius: 9,
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 14,
    elevation: 6
  },
  markerWrap: {
    alignItems: "center"
  },
  markerWrapMuted: { transform: [{ scale: 0.78 }], opacity: 0.72 },
  markerTooltip: {
    maxWidth: 136,
    overflow: "hidden",
    marginBottom: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.9)"
  },
  markerTooltipText: {
    color: "#1A1A2E",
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
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5
  },
  markerPinSelected: { width: 42, height: 42, borderRadius: 21 },
  fallbackRoadPrimary: {
    position: "absolute",
    top: "42%",
    left: "-10%",
    width: "125%",
    height: 54,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.86)",
    transform: [{ rotate: "-16deg" }]
  },
  fallbackRoadSecondary: {
    position: "absolute",
    top: "18%",
    left: "45%",
    width: 58,
    height: "90%",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.7)",
    transform: [{ rotate: "18deg" }]
  },
  fallbackRoadTertiary: {
    position: "absolute",
    bottom: "8%",
    left: "-8%",
    width: "92%",
    height: 38,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.54)",
    transform: [{ rotate: "11deg" }]
  },
  fallbackRoute: {
    position: "absolute",
    top: "48%",
    left: "35%",
    width: "42%",
    height: 5,
    borderRadius: 999,
    backgroundColor: "#6B38D4",
    transform: [{ rotate: "-18deg" }],
    opacity: 0.9
  },
  fallbackUserMarker: {
    position: "absolute",
    top: "50%",
    left: "47%",
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center"
  },
  fallbackPinWrap: {
    position: "absolute",
    alignItems: "center"
  }
});
