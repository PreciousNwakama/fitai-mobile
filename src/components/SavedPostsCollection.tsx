import { PostMediaCarousel } from "../screens/HubScreen/components/CommunityPostCard";
import { PostDetailSheet } from "./PostDetailSheet";
import { supabase } from "../lib/supabase";
import { useCallback, useEffect, useRef, useState, useId } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { loadSavedPosts, savedPostState, setSavedPost, subscribeSavedPosts, type SavedCursor, type SavedPost } from "../services/SavedPostService";
import type { PostMediaItem } from "../utils/communityPostMedia";

import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation";

export function SavedPostsCollection({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const open=(item:SavedPost)=>{if(item.kind==="channel_post"&&item.channelId)navigation.navigate("ChannelPostDetail",{channelId:item.channelId,postId:item.id});else setSelectedPost(item.id);};
  const [items, setItems] = useState<SavedPost[]>([]);
  const itemsRef = useRef(items); itemsRef.current = items;
  const [cursor, setCursor] = useState<SavedCursor>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [, redraw] = useState(0);
  const [muted, setMuted] = useState(true);
  const [selectedPost, setSelectedPost] = useState<string>();
  const [media, setMedia] = useState<PostMediaItem>();
  const generation = useRef(0);
  const busy = useRef(false);
  const queued = useRef(false);
  const instance = useId();
  const attemptedCursor = useRef<SavedCursor | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async (next?: SavedCursor): Promise<void> => {
    if (busy.current) { queued.current = true; return; }
    busy.current = true;
    const version = ++generation.current;
    attemptedCursor.current = next;
    if (!next) { setItems([]); setCursor(undefined); }
    setLoading(true); setError(false);
    try {
      const page = await loadSavedPosts(userId, next);
      if (version !== generation.current) return;
      setItems(current => next ? [...current, ...page.items.filter(item => !current.some(old => old.id === item.id && old.kind === item.kind))] : page.items);
      setCursor(page.next);
    } catch { if (version === generation.current) setError(true); }
    finally { if (version === generation.current) { setLoading(false); busy.current = false; if (queued.current) { queued.current = false; void load(); } } }
  }, [userId]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; busy.current = false; queued.current = false; setMedia(undefined); }; }, [load]));
  useEffect(() => subscribeSavedPosts((owner) => { if (owner === userId) redraw(value => value + 1); }), [userId]);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel(`saved-posts:${userId}:${instance}`).on("postgres_changes", { event: "*", schema: "public", table: "user_saves", filter: `user_id=eq.${userId}` }, () => { void load(); }).on("postgres_changes", { event: "*", schema: "public", table: "channel_posts" }, payload => {
      const changed = (payload.eventType === "DELETE" ? payload.old : payload.new) as Record<string, unknown>;
      const item = itemsRef.current.find(row => row.kind === "channel_post" && row.id === changed.id);
      if (item && (payload.eventType === "DELETE" || changed.content !== item.post?.body)) { setMedia(undefined); setSelectedPost(undefined); void load(); }
    }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [load, userId, instance]);
  const remove = (item: SavedPost) => {
    void setSavedPost(userId, item.id, false, true, item.kind ?? "post").then(() => { if (alive.current) setItems(current => current.filter(row => row.id !== item.id || row.kind !== item.kind)); }).catch(() => { if (alive.current) Alert.alert(t("savedPosts.title"), t("savedPosts.failed")); });
  };
  return <View style={{ gap: 14 }}>
    <Text style={{ color: "#494454" }}>{t("savedPosts.private")}</Text>
    {items.filter(item => savedPostState(userId, item.id, true, item.kind ?? "post")).map(item => <View key={`${item.kind ?? "post"}:${item.id}`} style={{ padding: 14, borderRadius: 18, backgroundColor: "#FFFFFF", gap: 10 }}>
      {item.post ? <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{item.post.avatar ? <Image source={{ uri: item.post.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} /> : null}<Text style={{ fontWeight: "bold", color: "#1A1A2E" }}>{item.post.authorName || t("savedPosts.member")}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("savedPosts.openPost")} onPress={() => open(item)}><Text style={{ color: "#1A1A2E" }}>{item.post.body}</Text><Text style={{ color: "#6B38D4", paddingVertical: 8 }}>{t("savedPosts.openPost")}</Text></Pressable>
        {item.post.mediaItems.length ? <PostMediaCarousel items={item.post.mediaItems} feedKey={`${item.kind ?? "post"}:${item.id}`} inlineVideoActive={false} muted={muted} onMutedChange={setMuted} onVideoPress={() => open(item)} onImageTap={attachment => setMedia(attachment)} /> : null}
      </> : <Text>{t("savedPosts.unavailable")}</Text>}
      <Pressable accessibilityRole="button" onPress={() => remove(item)} style={{ paddingVertical: 8 }}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.remove")}</Text></Pressable>
    </View>)}
    {loading ? <ActivityIndicator /> : null}
    {!loading && !items.length && !error ? <Text>{t("savedPosts.empty")}</Text> : null}
    {error ? <Pressable accessibilityRole="button" onPress={() => void load(attemptedCursor.current)}><Text>{t("savedPosts.failed")} {t("common.retry")}</Text></Pressable> : null}
    {!loading && cursor && !error ? <Pressable accessibilityRole="button" onPress={() => void load(cursor)}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.more")}</Text></Pressable> : null}
    <PostDetailSheet postId={selectedPost} onClose={() => setSelectedPost(undefined)} onDeleted={() => { setSelectedPost(undefined); void load(); }} />
    <Modal visible={Boolean(media)} onRequestClose={() => setMedia(undefined)}><View style={{ flex: 1, backgroundColor: "#151321", justifyContent: "center" }}><Pressable accessibilityRole="button" onPress={() => setMedia(undefined)} style={{ padding: 24 }}><Text style={{ color: "white" }}>{t("common.close")}</Text></Pressable>{media ? <Image source={{ uri: media.uri }} resizeMode="contain" style={{ flex: 1 }} /> : null}</View></Modal>
  </View>;
}
