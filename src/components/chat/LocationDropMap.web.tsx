import { useTranslation } from "react-i18next";
import { chatT } from "../../utils/chatLocalization";
import { MapPin } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";

import type { SharedLocation } from "../../services/LocationSharingService";

export function LocationDropMap({ location, onDrop }: { location: SharedLocation; onDrop: (location: SharedLocation) => void }) {
  useTranslation();
  return <Pressable onPress={() => onDrop({ ...location, label: chatT("droppedPin"), precision: "dropped" })} style={styles.frame}><MapPin color="#FFFFFF" size={24} fill="#6D36E8" /><Text style={styles.text}>{chatT("confirmPin")}</Text></Pressable>;
}
const styles = StyleSheet.create({ frame: { height: 130, alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 15, marginBottom: 10, backgroundColor: "#E2F3E8" }, text: { color: "#51465B", fontWeight: "800", fontSize: 12 } });
