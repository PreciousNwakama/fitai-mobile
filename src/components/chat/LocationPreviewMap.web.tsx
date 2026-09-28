import { MapPin } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import type { SharedLocation } from "../../services/LocationSharingService";

export function LocationPreviewMap({ location: _location }: { location: SharedLocation }) {
  return <View style={styles.preview}><View style={styles.roadOne} /><View style={styles.roadTwo} /><View style={styles.pin}><MapPin color="#FFFFFF" size={20} fill="#6D36E8" /></View></View>;
}
const styles = StyleSheet.create({ preview: { height: 104, backgroundColor: "#E9F5ED", overflow: "hidden", alignItems: "center", justifyContent: "center" }, roadOne: { position: "absolute", width: 340, height: 18, backgroundColor: "#FFFFFF", transform: [{ rotate: "-18deg" }] }, roadTwo: { position: "absolute", width: 260, height: 12, backgroundColor: "#D7E8DD", transform: [{ rotate: "42deg" }] }, pin: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#6D36E8" } });
