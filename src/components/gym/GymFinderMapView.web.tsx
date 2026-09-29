import { forwardRef, useImperativeHandle } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { GymWithStatus } from "../../data/gymFinder";
import type { MapCoordinate } from "../../services/GymFinderMapService";

type LatLng = {
  latitude: number;
  longitude: number;
};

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

export const GymFinderMapView = forwardRef<GymFinderMapHandle, GymFinderMapViewProps>(function GymFinderMapView(
  { gyms, routeCoordinates, selectedGym, onSelectGym, getGymName, onMapPress },
  ref
) {
  useImperativeHandle(ref, () => ({
    focusOnGym() {
      return undefined;
    },
    fitToCoordinates() {
      return undefined;
    }
  }));

  return (
    <Pressable style={styles.webMapFallback} onPress={onMapPress}>
      <View style={styles.previewCanvas}>
        {gyms.slice(0, 6).map((gym, index) => {
          const selected = selectedGym?.id === gym.id;

          return (
            <Pressable
              key={gym.id}
              accessibilityRole="button"
              onPress={() => onSelectGym(gym)}
              style={[
                styles.previewPin,
                {
                  top: `${22 + ((index * 17) % 52)}%`,
                  left: `${14 + ((index * 23) % 66)}%`
                },
                selected && styles.previewPinSelected
              ]}
            >
              {selected ? <Text numberOfLines={1} style={styles.previewLabel}>{getGymName(gym)}</Text> : null}
            </Pressable>
          );
        })}
        {routeCoordinates.length > 1 ? <View style={styles.previewRoute} /> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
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
  previewCanvas: {
    position: "relative",
    width: "100%",
    maxWidth: 360,
    height: 220,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 28,
    backgroundColor: "#F8FAFC"
  },
  previewPin: {
    position: "absolute",
    width: 24,
    height: 24,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 12,
    backgroundColor: "#0A1E3D"
  },
  previewPinSelected: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#3B82F6"
  },
  previewLabel: {
    position: "absolute",
    top: -28,
    left: -42,
    width: 120,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    color: "#0A1E3D",
    backgroundColor: "rgba(255,255,255,0.9)",
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center"
  },
  previewRoute: {
    position: "absolute",
    top: "48%",
    left: "24%",
    width: "54%",
    height: 5,
    borderRadius: 999,
    backgroundColor: "#3B82F6",
    transform: [{ rotate: "-18deg" }]
  }
});
