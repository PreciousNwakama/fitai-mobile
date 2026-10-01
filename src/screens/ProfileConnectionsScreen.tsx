import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BadgeCheck, ChevronLeft, Crown, MessageCircle, Search, Sparkles } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../data/auth";
import { HapticService } from "../services/HapticService";
import { loadSocialConnections, type SocialConnection } from "../services/SocialService";
import { getFruitEmoji } from "../utils/avatar";

type ConnectionTab = "followers" | "following" | "subscribers";
const tabs: Array<{ id: ConnectionTab; key: string; label: string }> = [
  { id: "followers", key: "newFeatures.directMessages.followers", label: "Followers" },
  { id: "following", key: "newFeatures.profileConnections.following", label: "Following" },
  { id: "subscribers", key: "newFeatures.profileConnections.subscribers", label: "Subscribers" }
];
const colors = { background: "#F0F4F8", card: "#FFF", primary: "#0A1E3D", accent: "#3B82F6", purple: "#8B5CF6", text: "#64748B", muted: "#94A3B8" };

export function ProfileConnectionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ProfileConnections">>();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ConnectionTab>(route.params?.initialTab ?? "followers");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{ followers: SocialConnection[]; following: SocialConnection[]; subscribers: SocialConnection[] }>({ followers: [], following: [], subscribers: [] });

  useFocusEffect(useCallback(() => {
    let mounted = true;
    setLoading(true);
    if (!user?.id) { setLoading(false); return undefined; }
    void loadSocialConnections(user.id).then((next) => { if (mounted) setData(next); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [user?.id]));

  const accounts = useMemo(() => { const normalized = query.trim().toLowerCase(); return data[activeTab].filter((account) => !normalized || `${account.name} ${account.handle ?? ""}`.toLowerCase().includes(normalized)); }, [activeTab, data, query]);
  const openProfile = (account: SocialConnection) => { if (account.isCreator) navigation.navigate("CreatorProfile", { creatorId: account.id }); else navigation.navigate("UserProfile", { userId: account.id }); };

  return <SafeAreaView style={styles.safeArea}>
    <View style={styles.header}><Pressable onPress={() => navigation.goBack()} style={styles.iconButton}><ChevronLeft color={colors.primary} size={24} /></Pressable><Text style={styles.headerTitle}>Peefit connections</Text><View style={styles.iconButton} /></View>
    <View style={styles.tabs}>{tabs.map((tab) => <Pressable key={tab.id} onPress={() => { HapticService.selection(); setActiveTab(tab.id); }} style={styles.tab}><Text style={[styles.count, activeTab === tab.id && styles.active]}>{data[tab.id].length}</Text><Text numberOfLines={1} style={[styles.tabText, activeTab === tab.id && styles.active]}>{t(tab.key, { defaultValue: tab.label })}</Text><View style={[styles.indicator, activeTab === tab.id && styles.indicatorActive]} /></Pressable>)}</View>
    <ScrollView contentContainerStyle={styles.content}><View style={styles.search}><Search color={colors.text} size={18} /><TextInput value={query} onChangeText={setQuery} placeholder={t("common.search")} placeholderTextColor={colors.muted} style={styles.input} /></View>
      {loading ? <ActivityIndicator color={colors.purple} style={{ marginTop: 48 }} /> : accounts.length ? accounts.map((account) => <Pressable key={account.id} onPress={() => openProfile(account)} style={styles.row}>{account.avatarUrl ? <Image source={{ uri: account.avatarUrl }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.emoji}>{getFruitEmoji(account.name)}</Text></View>}<View style={styles.copy}><View style={styles.nameRow}><Text style={styles.name}>{account.name}</Text>{account.isCreator ? <Crown color={colors.purple} size={15} /> : null}{account.isVerified ? <BadgeCheck color={colors.accent} size={16} /> : null}</View><Text style={styles.handle}>{account.handle ? `@${account.handle.replace(/^@/, "")}` : "Peefit member"}</Text></View><Pressable onPress={() => navigation.navigate("ChatDetail", { threadId: account.id, recipientUserId: account.id, recipientName: account.name })} style={styles.message}><MessageCircle color={colors.primary} size={18} /><Text style={styles.messageText}>Message</Text></Pressable></Pressable>) : <View style={styles.empty}><Sparkles color={colors.muted} size={28} /><Text style={styles.emptyTitle}>No {tabs.find((tab) => tab.id === activeTab)?.label.toLowerCase()} yet</Text><Text style={styles.emptyText}>Real Peefit connections will appear here.</Text></View>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({ safeArea: { flex: 1, backgroundColor: colors.background }, header: { minHeight: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, backgroundColor: colors.card }, iconButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" }, headerTitle: { flex: 1, textAlign: "center", color: colors.primary, fontSize: 18, fontWeight: "900" }, tabs: { flexDirection: "row", backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: "rgba(10,30,61,.07)" }, tab: { flex: 1, minHeight: 62, alignItems: "center", justifyContent: "center" }, count: { color: colors.muted, fontSize: 16, fontWeight: "900" }, tabText: { color: colors.text, fontSize: 11, fontWeight: "800", marginTop: 2 }, active: { color: colors.primary }, indicator: { position: "absolute", left: 14, right: 14, bottom: 0, height: 3, borderRadius: 2 }, indicatorActive: { backgroundColor: colors.primary }, content: { padding: 14, paddingBottom: 40 }, search: { height: 46, flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 13, borderRadius: 14, backgroundColor: "#E4EAF2" }, input: { flex: 1, color: colors.primary, fontSize: 14 }, row: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 11 }, avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#E2E8F0" }, avatarFallback: { alignItems: "center", justifyContent: "center" }, emoji: { fontSize: 28 }, copy: { flex: 1, minWidth: 0 }, nameRow: { flexDirection: "row", alignItems: "center", gap: 5 }, name: { flexShrink: 1, color: colors.primary, fontSize: 14, fontWeight: "900" }, handle: { color: colors.text, fontSize: 12, marginTop: 3 }, message: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, borderRadius: 11, backgroundColor: "#E4EAF2" }, messageText: { color: colors.primary, fontSize: 11, fontWeight: "900" }, empty: { alignItems: "center", paddingTop: 70 }, emptyTitle: { color: colors.primary, fontSize: 17, fontWeight: "900", marginTop: 12 }, emptyText: { color: colors.text, fontSize: 12, marginTop: 5 } });
