import { DrawerCloseButton } from "../DrawerControls";
import { Check, ChevronLeft, Search, Users, Globe2, Lock } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { chatT } from "../../utils/chatLocalization";
import { audienceLabel, audienceLabels, mockFriends, type AudienceScope, type AudienceSelection } from "../../data/privacy";

const palette = { bg: "#FCFAFD", text: "#1A1A2E", muted: "#494454", primary: "#6B38D4", soft: "#EEE7FF", line: "#E7E1E8" };
const scopes: Array<{ id: AudienceScope; icon: typeof Users; description: string }> = [
  { id: "everyone", icon: Globe2, description: "Anyone signed in to Peefit" },
  { id: "friends", icon: Users, description: "Mutually accepted friends" },
  { id: "friends_except", icon: Users, description: "Friends you choose to exclude" },
  { id: "specific_friends", icon: Users, description: "Only selected friends" },
  { id: "only_me", icon: Lock, description: "Visible only to you" }
];

export function AudienceChip({ value, onPress }: { value: AudienceSelection; onPress?: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={"Audience: " + audienceLabel(value)} onPress={onPress} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 14, backgroundColor: palette.soft, paddingHorizontal: 10, paddingVertical: 7 }, pressed && { transform: [{ scale: 0.96 }] }]}><Users color={palette.primary} size={14} /><Text style={{ color: palette.primary, fontFamily: "BeVietnamProBold", fontSize: 11 }}>{audienceLabel(value)}</Text></Pressable>;
}

export function AudiencePickerSheet({ visible, value, defaultValue, onClose, onChange }: { visible: boolean; value: AudienceSelection; defaultValue?: AudienceSelection; onClose: () => void; onChange: (value: AudienceSelection) => void }) {
  const [draft, setDraft] = useState(value);
  const [advanced, setAdvanced] = useState<AudienceScope | null>(null);
  const [query, setQuery] = useState("");
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (visible) {
      setDraft(value);
      setAdvanced(null);
      setQuery("");
    }
  }, [visible, value]);
  const friends = useMemo(() => mockFriends.filter((friend) => friend.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const isSelected = (id: string) => (draft.scope === "friends_except" ? draft.excludedFriendIds : draft.allowedFriendIds)?.includes(id) ?? false;
  const toggleFriend = (id: string) => {
    const key = draft.scope === "friends_except" ? "excludedFriendIds" : "allowedFriendIds";
    const current = draft[key] ?? [];
    setDraft({ ...draft, [key]: current.includes(id) ? current.filter((item) => item !== id) : [...current, id] });
  };
  const close = () => { setAdvanced(null); setQuery(""); setDraft(value); onClose(); };
  const apply = () => {
    const changed = defaultValue && JSON.stringify(defaultValue) !== JSON.stringify(draft);
    if (changed) {
      Alert.alert("Change audience?", "This item will be visible to " + audienceLabel(draft) + ".", [{ text: "Cancel", style: "cancel" }, { text: "Use this audience", onPress: () => { onChange(draft); onClose(); } }]);
      return;
    }
    onChange(draft); onClose();
  };
  return <Modal transparent visible={visible} animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end", paddingTop: insets.top, backgroundColor: "rgba(26,26,46,0.34)" }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
      <Pressable style={{ flex: 1 }} onPress={close} />
      <View style={{ maxHeight: "85%", flexShrink: 1, backgroundColor: palette.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: Math.max(20, insets.bottom + 12), shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20, elevation: 14 }}>
        <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: "#D4CEDB", alignSelf: "center", marginBottom: 13 }} />
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 9, flexShrink: 0 }}><View style={{ flex: 1 }}>{advanced ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("back")} onPress={() => setAdvanced(null)} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}><ChevronLeft color={palette.primary} size={23} /></Pressable> : <Text style={{ color: palette.text, fontFamily: "ManropeExtraBold", fontSize: 21 }}>Who can see this?</Text>}</View><DrawerCloseButton onPress={close} accessibilityLabel="Close audience picker" style={{ width: 44, height: 44, borderRadius: 20, backgroundColor: "#F0EBF8", alignItems: "center", justifyContent: "center" }} /></View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 4 }}>
        {advanced ? <><Text style={{ color: palette.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 19, marginBottom: 10 }}>{audienceLabels[advanced]}: choose people below.</Text><View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#F2EEF7", borderRadius: 14, paddingHorizontal: 11, marginBottom: 8 }}><Search color={palette.muted} size={17} /><TextInput value={query} onChangeText={setQuery} placeholder="Search friends" placeholderTextColor="#948D9D" style={{ flex: 1, paddingVertical: 11, color: palette.text, fontFamily: "BeVietnamPro" }} /></View><View>{friends.map((friend) => <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityState={{ checked: isSelected(friend.id) }} onPress={() => toggleFriend(friend.id)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: palette.line }}><Image source={{ uri: friend.avatar }} style={{ width: 36, height: 36, borderRadius: 18 }} /><Text style={{ flex: 1, color: palette.text, fontFamily: "BeVietnamProBold", fontSize: 13 }}>{friend.name}</Text><View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: isSelected(friend.id) ? palette.primary : "#CFC8D8", backgroundColor: isSelected(friend.id) ? palette.primary : "transparent", alignItems: "center", justifyContent: "center" }}>{isSelected(friend.id) ? <Check color="#fff" size={15} /> : null}</View></Pressable>)}</View></> : <View>{scopes.map(({ id, icon: Icon, description }) => <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: draft.scope === id }} onPress={() => { setDraft({ scope: id }); if (id === "friends_except" || id === "specific_friends") setAdvanced(id); }} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.line, gap: 11 }}><View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: draft.scope === id ? palette.soft : "#F4F1F7", alignItems: "center", justifyContent: "center" }}><Icon color={draft.scope === id ? palette.primary : palette.muted} size={19} /></View><View style={{ flex: 1 }}><Text style={{ color: palette.text, fontFamily: "BeVietnamProBold", fontSize: 14 }}>{audienceLabels[id]}</Text><Text style={{ color: palette.muted, fontFamily: "BeVietnamPro", fontSize: 11, marginTop: 2 }}>{description}</Text></View>{draft.scope === id ? <Check color={palette.primary} size={20} /> : null}</Pressable>)}</View>}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={apply} style={({ pressed }) => [{ flexShrink: 0, marginTop: 15, borderRadius: 16, paddingVertical: 14, alignItems: "center", backgroundColor: palette.primary }, pressed && { transform: [{ scale: 0.97 }] }]}><Text style={{ color: "#fff", fontFamily: "BeVietnamProBold", fontSize: 14 }}>{defaultValue && defaultValue.scope !== draft.scope ? "Confirm audience" : "Done"}</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
