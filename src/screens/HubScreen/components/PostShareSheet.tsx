import * as Clipboard from "expo-clipboard";
import { Check, Copy, MessageCircle, PlusCircle, Search, Share2 } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Image, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { addPostToStory, loadShareRecipients, sharePostWithRecipients, type ShareRecipient } from "../../../services/PostSharingService";
import type { HubPost } from "../hooks/useHubData";

type Props = { post: HubPost | null; userId?: string; defaultStoryScope: string; onClose: () => void; onStoryAdded: () => void; onMessages: () => void };

export function PostShareSheet({ post, userId, defaultStoryScope, onClose, onStoryAdded, onMessages }: Props) {
  const insets = useSafeAreaInsets();
  const [recipients, setRecipients] = useState<ShareRecipient[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const link = post ? `https://peefit.com/post/${post.id}` : "";
  useEffect(() => {
    if (!post || !userId) return;
    let active = true; setLoading(true); setSelected([]); setQuery("");
    void loadShareRecipients(userId).then((items) => active && setRecipients(items)).catch(() => active && setRecipients([])).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [post?.id, userId]);
  const visible = useMemo(() => { const value = query.trim().toLowerCase(); return value ? recipients.filter((item) => `${item.name} ${item.handle ?? ""}`.toLowerCase().includes(value)) : recipients; }, [query, recipients]);
  if (!post) return null;
  const message = `${post.author}: ${post.body || "Peefit post"}\n\n${link}`;
  const send = async () => {
    if (!userId || !selected.length || sendingRef.current) return;
    sendingRef.current = true; setSending(true);
    try { const result = await sharePostWithRecipients({ postId: post.id, senderId: userId, recipientIds: selected }); if (result.failed) Alert.alert("Some shares failed", `${result.sent} sent, ${result.failed} failed.`); else Alert.alert("Sent", `Shared with ${result.sent} ${result.sent === 1 ? "person" : "people"}.`); onClose(); }
    catch { Alert.alert("Post not sent", "Please check your connection and try again."); }
    finally { sendingRef.current = false; setSending(false); }
  };
  const nativeShare = () => Share.share({ title: "Peefit post", message });
  const whatsapp = async () => { const url = `whatsapp://send?text=${encodeURIComponent(message)}`; if (await Linking.canOpenURL(url)) await Linking.openURL(url); else await nativeShare(); };
  const story = async () => { if (!userId) return; try { await addPostToStory({ postId: post.id, userId, audienceScope: defaultStoryScope, mediaType: post.media?.type }); onStoryAdded(); onClose(); Alert.alert("Added to story", "The linked post is visible in your story for 24 hours."); } catch { Alert.alert("Story not created", "Please apply the shared-post migration and try again."); } };
  return <Modal transparent visible animationType="slide" onRequestClose={onClose}><View style={s.overlay}><Pressable style={s.backdrop} onPress={onClose} /><View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}><View style={s.grabber} />
    <View style={s.searchRow}><Search color="#7A7481" size={21} /><TextInput value={query} onChangeText={setQuery} placeholder="Search friends and chats" placeholderTextColor="#8F8995" style={s.searchInput} /><Pressable accessibilityLabel="Start a new message" onPress={onMessages} style={s.addButton}><PlusCircle color="#6D35DB" size={25} /></Pressable></View>
    <ScrollView style={s.peopleScroll} contentContainerStyle={s.peopleGrid} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {loading ? <Text style={s.empty}>Loading people…</Text> : null}
      {!loading && !visible.length ? <Text style={s.empty}>{query ? "No matching friends or chats." : "Add friends or start a chat to share inside Peefit."}</Text> : null}
      {visible.map((person) => { const chosen = selected.includes(person.id); return <Pressable key={person.id} onPress={() => setSelected((items) => chosen ? items.filter((id) => id !== person.id) : [...items, person.id])} style={s.person}><View style={s.avatarWrap}>{person.avatarUrl ? <Image source={{ uri: person.avatarUrl }} style={s.avatar} /> : <View style={[s.avatar, s.avatarFallback]}><Text style={s.initial}>{person.name.slice(0, 1)}</Text></View>}{chosen ? <View style={s.check}><Check color="#fff" size={14} strokeWidth={3} /></View> : null}</View><Text numberOfLines={2} style={s.personName}>{person.name}</Text><Text numberOfLines={1} style={s.personMeta}>{person.source === "friend" ? "Friend" : "Recent"}</Text></Pressable>; })}
    </ScrollView>
    {selected.length ? <Pressable disabled={sending} onPress={() => void send()} style={[s.sendButton, sending && { opacity: 0.65 }]}><Text style={s.sendText}>{sending ? "Sending…" : `Send to ${selected.length}`}</Text></Pressable> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.externalRow}>
      <ShareOption label="Add to story" color="#6D35DB" icon={<PlusCircle color="#fff" size={25} />} onPress={() => void story()} />
      <ShareOption label="WhatsApp" color="#20C76A" icon={<MessageCircle color="#fff" size={25} />} onPress={() => void whatsapp()} />
      <ShareOption label="Share to…" color="#657080" icon={<Share2 color="#fff" size={25} />} onPress={() => void nativeShare()} />
      <ShareOption label="Copy link" color="#657080" icon={<Copy color="#fff" size={24} />} onPress={() => void Clipboard.setStringAsync(link).then(() => Alert.alert("Link copied", "The post link was copied."))} />
      <ShareOption label="Messages" color="#6D35DB" icon={<MessageCircle color="#fff" size={25} />} onPress={onMessages} />
    </ScrollView>
  </View></View></Modal>;
}
function ShareOption({ label, color, icon, onPress }: { label: string; color: string; icon: React.ReactNode; onPress: () => void }) { return <Pressable onPress={onPress} style={s.option}><View style={[s.optionIcon, { backgroundColor: color }]}>{icon}</View><Text style={s.optionText}>{label}</Text></Pressable>; }
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: "flex-end" }, backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(15,12,22,0.45)" }, sheet: { maxHeight: "78%", minHeight: "55%", backgroundColor: "#FCFAFD", borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 20, elevation: 20 }, grabber: { alignSelf: "center", width: 55, height: 5, borderRadius: 3, backgroundColor: "#B9B1C1", marginBottom: 17 }, searchRow: { marginHorizontal: 18, minHeight: 52, borderRadius: 26, backgroundColor: "#F0EDF3", paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 9 }, searchInput: { flex: 1, color: "#1D1928", fontSize: 15, paddingVertical: Platform.OS === "ios" ? 14 : 10 }, addButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" }, peopleScroll: { flexGrow: 0, maxHeight: 330, marginTop: 17 }, peopleGrid: { paddingHorizontal: 12, flexDirection: "row", flexWrap: "wrap", paddingBottom: 12 }, person: { width: "25%", alignItems: "center", paddingHorizontal: 4, marginBottom: 18 }, avatarWrap: { position: "relative" }, avatar: { width: 66, height: 66, borderRadius: 33 }, avatarFallback: { backgroundColor: "#E7DBFF", alignItems: "center", justifyContent: "center" }, initial: { color: "#6D35DB", fontSize: 22, fontWeight: "900" }, check: { position: "absolute", right: -1, bottom: -1, width: 23, height: 23, borderRadius: 12, backgroundColor: "#6D35DB", borderWidth: 2, borderColor: "#FCFAFD", alignItems: "center", justifyContent: "center" }, personName: { minHeight: 34, color: "#28222F", textAlign: "center", fontSize: 12, fontWeight: "700", marginTop: 7 }, personMeta: { color: "#89828E", fontSize: 10 }, empty: { width: "100%", color: "#77707E", textAlign: "center", paddingVertical: 35 }, sendButton: { marginHorizontal: 18, minHeight: 48, borderRadius: 24, backgroundColor: "#6D35DB", alignItems: "center", justifyContent: "center" }, sendText: { color: "#fff", fontSize: 14, fontWeight: "900" }, externalRow: { paddingHorizontal: 18, paddingTop: 17, borderTopWidth: 1, borderTopColor: "#E7E1EB", gap: 18 }, option: { width: 70, alignItems: "center" }, optionIcon: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center" }, optionText: { color: "#35303B", textAlign: "center", fontSize: 11, marginTop: 6 } });
