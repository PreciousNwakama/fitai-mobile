import { forwardRef, useImperativeHandle, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { MapPin } from "lucide-react-native";
import MapView, { Marker, Polyline, type LatLng, type Region } from "react-native-maps";

import type { GymWithStatus } from "../../data/gymFinder";
import type { MapCoordinate } from "../../services/GymFinderMapService";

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
};

const initialRegion: Region = {
  latitude: 37.7858,
  longitude: -122.4064,
  latitudeDelta: 0.075,
  longitudeDelta: 0.075
};

export const GymFinderMapView = forwardRef<GymFinderMapHandle, GymFinderMapViewProps>(function GymFinderMapView(
  {
    currentLocation,
    gyms,
    locationGranted,
    routeCoordinates,
    selectedGym,
    onSelectGym,
    getGymName
  },
  ref
) {
  const mapRef = useRef<MapView | null>(null);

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

  return (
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
            onPress={() => onSelectGym(gym)}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={styles.markerWrap}>
              {selected ? (
                <BlurView intensity={22} tint="light" style={styles.markerTooltip}>
                  <Text numberOfLines={1} style={styles.markerTooltipText}>{getGymName(gym)}</Text>
                </BlurView>
              ) : null}
              <LinearGradient colors={selected ? ["#3B82F6", "#8B5CF6"] : ["#0A1E3D", "#334155"]} style={styles.markerPin}>
                <MapPin color="#ffffff" fill="#ffffff" size={17} strokeWidth={2.5} />
              </LinearGradient>
            </View>
          </Marker>
        );
      })}

      {routeCoordinates.length > 1 ? (
        <Polyline
          coordinates={routeCoordinates}
          strokeColor="#3B82F6"
          strokeWidth={5}
          lineCap="round"
          lineJoin="round"
        />
      ) : null}
    </MapView>
  );
});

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
  }
});
