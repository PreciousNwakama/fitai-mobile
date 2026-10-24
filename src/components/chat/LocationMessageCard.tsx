import { useTranslation } from "react-i18next";
import { chatT, chatNumber, chatLocationLabel } from "../../utils/chatLocalization";
import { Navigation } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { HapticService } from "../../services/HapticService";
import { locationSharingService, type SharedLocation } from "../../services/LocationSharingService";
import { LocationPreviewMap } from "./LocationPreviewMap";

export function LocationMessageCard({ location, mine = false,onLongPress }: { location: SharedLocation; mine?: boolean;onLongPress?:()=>void }) {
  useTranslation();
  const open = async () => {
    HapticService.selection();
    await locationSharingService.chooseNavigation(location).catch(() => undefined);
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={chatT("directionsTo", {place:chatLocationLabel(location)})} onLongPress={onLongPress} delayLongPress={350} onPress={open} style={({ pressed }) => [styles.card, mine && styles.cardMine, pressed && styles.pressed]}>
      <LocationPreviewMap location={location} />
      <View style={styles.copy}>
        <View style={styles.textWrap}>
          <Text numberOfLines={1} style={[styles.title, mine && styles.titleMine]}>{chatLocationLabel(location)}</Text>
          <Text numberOfLines={2} style={[styles.address, mine && styles.addressMine]}>{location.address || chatT("coordinates", {latitude:chatNumber(location.latitude,{minimumFractionDigits:5,maximumFractionDigits:5}),longitude:chatNumber(location.longitude,{minimumFractionDigits:5,maximumFractionDigits:5})})}</Text>
        </View>
        <Navigation color={mine ? "#FFFFFF" : "#6D36E8"} size={20} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 250, maxWidth: "100%", overflow: "hidden", borderRadius: 18, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "rgba(109,54,232,0.16)", marginBottom: 5 },
  cardMine: { backgroundColor: "rgba(255,255,255,0.14)", borderColor: "rgba(255,255,255,0.25)" },
  copy: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 13, paddingVertical: 10 },
  textWrap: { flex: 1 },
  title: { color: "#171C1F", fontSize: 14, fontWeight: "900" },
  titleMine: { color: "#FFFFFF" },
  address: { color: "#667085", fontSize: 11, lineHeight: 15, marginTop: 2, fontWeight: "600" },
  addressMine: { color: "rgba(255,255,255,0.82)" },
  pressed: { opacity: 0.78 }
});
