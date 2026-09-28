import { StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import type { SharedLocation } from "../../services/LocationSharingService";

export function LocationPreviewMap({ location }: { location: SharedLocation }) {
  return <View pointerEvents="none" style={styles.frame}><MapView liteMode style={StyleSheet.absoluteFill} initialRegion={{ ...location, latitudeDelta: 0.01, longitudeDelta: 0.01 }} scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false}><Marker coordinate={location} pinColor="#6D36E8" /></MapView></View>;
}
const styles = StyleSheet.create({ frame: { height: 104, overflow: "hidden", backgroundColor: "#E9F5ED" } });
