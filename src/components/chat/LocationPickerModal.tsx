import { useTranslation } from "react-i18next";
import { chatT, chatNumber, chatLocationLabel } from "../../utils/chatLocalization";
import { ChatModal } from "./ChatModal";
import { MapPin, Navigation, Search, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { HapticService } from "../../services/HapticService";
import { locationSharingService, type SharedLocation } from "../../services/LocationSharingService";
import type { LocationSuggestion } from "../../services/GymFinderMapService";
import type { MapCoordinate } from "../../services/GymFinderMapService";
import { LocationDropMap } from "./LocationDropMap";

export function LocationPickerModal({ visible, onClose, onSend }: { visible: boolean; onClose: () => void; onSend: (location: SharedLocation) => Promise<void> | void }) {
  useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationSuggestion[]>([]);
  const [selected, setSelected] = useState<SharedLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchOrigin, setSearchOrigin] = useState<MapCoordinate | undefined>();

  useEffect(() => {
    if (!visible) return;
    void locationSharingService.current().then((location) => {
      if (location) setSearchOrigin(location);
    });
  }, [visible]);

  useEffect(() => {
    if (!visible || query.trim().length < 3) { setResults([]); return; }
    const timer = setTimeout(() => void locationSharingService.search(query, searchOrigin).then(setResults), 350);
    return () => clearTimeout(timer);
  }, [query, searchOrigin, visible]);

  async function useCurrent() {
    setLoading(true);
    const location = await locationSharingService.current();
    setLoading(false);
    if (!location) Alert.alert(chatT("locationUnavailable"), chatT("locationUnavailableBody"));
    else { setSearchOrigin(location); setSelected(location); }
  }

  function choose(result: LocationSuggestion) {
    HapticService.selection();
    setSelected({ ...result.coordinates, label: result.label, address: result.subtitle, precision: "searched" });
    setQuery(result.label);
    setResults([]);
  }

  async function submit() {
    if (!selected || sending) return;
    setSending(true);
    try { await onSend(selected); HapticService.success(); onClose(); setSelected(null); setQuery(""); }
    finally { setSending(false); }
  }

  return <ChatModal title={chatT("shareALocation")} visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.backdrop}><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.header}><View><Text style={styles.title}>{chatT("shareALocation")}</Text><Text style={styles.subtitle}>{chatT("staticPinHelp")}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={chatT("closeLocation")} onPress={onClose} style={styles.close}><X color="#667085" size={20} /></Pressable></View>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("useCurrentLocation")} accessibilityHint={chatT("currentLocationHint")} accessibilityState={{busy:loading,disabled:loading}} disabled={loading} onPress={useCurrent} style={styles.current}><View style={styles.currentIcon}><Navigation color="#FFFFFF" size={19} /></View><View style={styles.currentCopy}><Text style={styles.currentTitle}>{chatT("useCurrentLocation")}</Text><Text style={styles.currentText}>{chatT("permissionOnChoose")}</Text></View>{loading ? <ActivityIndicator color="#6D36E8" /> : null}</Pressable>
      <View style={styles.search}><Search color="#7D7488" size={19} /><TextInput accessibilityLabel={chatT("locationSearch")} returnKeyType="search" value={query} onChangeText={setQuery} placeholder={chatT("locationSearch")} placeholderTextColor="#948B9C" style={styles.input} /></View>
      {results.length ? <ScrollView keyboardShouldPersistTaps="handled" style={styles.results}>{results.map((result) => <Pressable accessibilityRole="button" accessibilityLabel={`${result.label}, ${result.subtitle??""}`} accessibilityHint={chatT("selectLocationHint")} key={result.id} onPress={() => choose(result)} style={styles.result}><MapPin color="#6D36E8" size={18} /><View style={styles.resultCopy}><Text style={styles.resultTitle}>{result.label}</Text>{result.subtitle ? <Text style={styles.resultText}>{result.subtitle}</Text> : null}</View></Pressable>)}</ScrollView> : null}
      {selected ? <View style={styles.selected}><LocationDropMap location={selected} onDrop={setSelected} /><Text accessibilityLiveRegion="polite" style={styles.selectedTitle}>{chatLocationLabel(selected)}</Text><Text style={styles.selectedText}>{selected.address || chatT("coordinates", {latitude:chatNumber(selected.latitude,{minimumFractionDigits:5,maximumFractionDigits:5}),longitude:chatNumber(selected.longitude,{minimumFractionDigits:5,maximumFractionDigits:5})})}</Text><Text style={styles.dropHint}>{chatT("movePinHelp")}</Text></View> : <View style={styles.empty}><MapPin color="#9B8FB0" size={30} /><Text style={styles.emptyText}>{chatT("chooseLocation")}</Text></View>}
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("sendLocation")} accessibilityState={{disabled:!selected||sending,busy:sending}} disabled={!selected || sending} onPress={submit} style={[styles.send, (!selected || sending) && styles.disabled]}><Text style={styles.sendText}>{sending ? "Sending..." : chatT("sendLocation")}</Text></Pressable>
    </ScrollView></View>
  </ChatModal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(13,9,22,0.42)" }, sheet: { maxHeight: "88%", padding: 20, paddingBottom: 30, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: "#FBF9FD" }, handle: { width: 46, height: 5, borderRadius: 3, backgroundColor: "#D9D2DF", alignSelf: "center", marginBottom: 18 },
  header: { flexDirection: "row", gap: 12, alignItems: "flex-start", justifyContent: "space-between" }, title: { color: "#17131D", fontSize: 22, fontWeight: "900" }, subtitle: { color: "#716979", fontSize: 12, marginTop: 4, maxWidth: 290 }, close: { width: 48, height: 48, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "#F0EBF4" },
  current: { marginTop: 18, flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderRadius: 20, backgroundColor: "#F0E9FF" }, currentIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#6D36E8" }, currentCopy: { flex: 1 }, currentTitle: { color: "#2C174E", fontWeight: "900", fontSize: 14 }, currentText: { color: "#746986", fontSize: 11, marginTop: 2 },
  search: { marginTop: 14, minHeight: 52, borderRadius: 18, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: "#DDD5E4", backgroundColor: "#FFFFFF" }, input: { minHeight: 48, flex: 1, color: "#25202A", fontSize: 14 }, results: { maxHeight: 190, marginTop: 6, borderRadius: 16, backgroundColor: "#FFFFFF" }, result: { minHeight: 48, flexDirection: "row", gap: 10, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#EAE4EE" }, resultCopy: { flex: 1 }, resultTitle: { color: "#28212E", fontWeight: "800", fontSize: 13 }, resultText: { color: "#817888", fontSize: 11, marginTop: 2 },
  selected: { marginTop: 14, padding: 14, borderRadius: 20, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E3DCE8" }, selectedTitle: { color: "#241B2C", fontWeight: "900", fontSize: 14 }, selectedText: { color: "#766D7E", fontSize: 11, marginTop: 3 }, dropHint: { color: "#6D36E8", fontSize: 10, fontWeight: "800", marginTop: 5 }, empty: { minHeight: 125, alignItems: "center", justifyContent: "center", gap: 8 }, emptyText: { color: "#817888", textAlign: "center", fontSize: 12 },
  send: { marginTop: 14, minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#6D36E8" }, disabled: { opacity: 0.42 }, sendText: { color: "#FFFFFF", fontWeight: "900", fontSize: 15 }
});
