import { useTranslation } from "react-i18next";
import { chatT, chatNumber } from "../../utils/chatLocalization";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, type MapPressEvent } from "react-native-maps";

import type { SharedLocation } from "../../services/LocationSharingService";

export function LocationDropMap({ location, onDrop }: { location: SharedLocation; onDrop: (location: SharedLocation) => void }) {
  useTranslation();
  const drop = (event: MapPressEvent) => onDrop({ ...event.nativeEvent.coordinate, label: chatT("droppedPin"), precision: "dropped" });
  return <View>
    <View style={styles.frame} importantForAccessibility="no-hide-descendants"><MapView style={StyleSheet.absoluteFill} initialRegion={{ ...location, latitudeDelta: 0.012, longitudeDelta: 0.012 }} region={{ ...location, latitudeDelta: 0.012, longitudeDelta: 0.012 }} onPress={drop}><Marker coordinate={location} pinColor="#6D36E8" /></MapView></View>
    <Text accessibilityLiveRegion="polite">{chatT("pinCoordinates", {coordinates:chatT("coordinates", {latitude:chatNumber(location.latitude,{minimumFractionDigits:5,maximumFractionDigits:5}),longitude:chatNumber(location.longitude,{minimumFractionDigits:5,maximumFractionDigits:5})})})}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {([[chatT("north"), .001, 0], [chatT("south"), -.001, 0], [chatT("east"), 0, .001], [chatT("west"), 0, -.001]] as const).map(([name, latitude, longitude]) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={chatT("movePin", {direction:name})} accessibilityHint={chatT("movePinHint")} onPress={() => onDrop({ ...location, latitude: Math.max(-90, Math.min(90, location.latitude + latitude)), longitude: ((location.longitude + longitude + 540) % 360) - 180, label: chatT("droppedPin"), precision: "dropped" })} style={{ minWidth: 64, minHeight: 48, justifyContent: "center", alignItems: "center" }}><Text style={{ color: "#6D36E8" }}>{name}</Text></Pressable>)}
    </View>
  </View>;
}
const styles = StyleSheet.create({ frame: { height: 150, overflow: "hidden", borderRadius: 15, marginBottom: 10, backgroundColor: "#E2F3E8" } });
