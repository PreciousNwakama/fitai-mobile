import { StyleSheet, View } from "react-native";
import MapView, { Marker, type MapPressEvent } from "react-native-maps";

import type { SharedLocation } from "../../services/LocationSharingService";

export function LocationDropMap({ location, onDrop }: { location: SharedLocation; onDrop: (location: SharedLocation) => void }) {
  const drop = (event: MapPressEvent) => onDrop({ ...event.nativeEvent.coordinate, label: "Dropped pin", precision: "dropped" });
  return <View style={styles.frame}><MapView style={StyleSheet.absoluteFill} initialRegion={{ ...location, latitudeDelta: 0.012, longitudeDelta: 0.012 }} region={{ ...location, latitudeDelta: 0.012, longitudeDelta: 0.012 }} onPress={drop}><Marker coordinate={location} pinColor="#6D36E8" /></MapView></View>;
}
const styles = StyleSheet.create({ frame: { height: 150, overflow: "hidden", borderRadius: 15, marginBottom: 10, backgroundColor: "#E2F3E8" } });
