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
};

export const GymFinderMapView = forwardRef<GymFinderMapHandle, GymFinderMapViewProps>(function GymFinderMapView(
  { gyms, routeCoordinates, selectedGym, onSelectGym, getGymName },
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
    <View style={styles.webMapFallback}>
      <Text style={styles.webMapTitle}>Map preview</Text>
      <Text style={styles.webMapText}>Native map tiles are available in the phone development build.</Text>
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
    </View>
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
  previewCanvas: {
    position: "relative",
    width: "100%",
    maxWidth: 360,
    height: 220,
    overflow: "hidden",
    marginTop: 22,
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
