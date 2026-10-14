import { PostMediaCarousel } from "../screens/HubScreen/components/CommunityPostCard";
import { PostDetailSheet } from "./PostDetailSheet";
import { supabase } from "../lib/supabase";
import { useCallback, useEffect, useRef, useState, useId } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { loadSavedPosts, reloadSavedPost, savedPostState, setSavedPost, subscribeSavedPosts, type SavedCursor, type SavedPost } from "../services/SavedPostService";
import type { PostMediaItem } from "../utils/communityPostMedia";

import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation";

export function SavedPostsCollection({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const open=(item:SavedPost)=>{if(item.kind==="channel_post"&&item.channelId)navigation.navigate("ChannelPostDetail",{channelId:item.channelId,postId:item.id});else setSelectedPost(item.id);};
  const [items, setItems] = useState<SavedPost[]>([]);
  const [collectionOwner, setCollectionOwner] = useState(userId);
  const itemsRef = useRef(items); itemsRef.current = items;
  const [cursor, setCursor] = useState<SavedCursor>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retrying, setRetrying] = useState<string[]>([]);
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
    setRetrying([]);
    attemptedCursor.current = next;
    setLoading(true); setError(false);
    try {
      const page = await loadSavedPosts(userId, next);
      if (version !== generation.current) return;
      setItems(current => next ? [...current, ...page.items.filter(item => !current.some(old => old.id === item.id && old.kind === item.kind))] : page.items);
      setCursor(page.next);
    } catch { if (version === generation.current) setError(true); }
    finally { if (version === generation.current) { setLoading(false); busy.current = false; if (queued.current) { queued.current = false; void load(); } } }
  }, [userId]);
  useEffect(() => {
    generation.current++; busy.current = false; queued.current = false;
    setItems([]); setCursor(undefined); setMedia(undefined); setSelectedPost(undefined); setRetrying([]); setError(false); setCollectionOwner(userId);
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
    const version = generation.current;
    void setSavedPost(userId, item.id, false, true, item.kind ?? "post").then(() => { if (alive.current && version === generation.current) setItems(current => current.filter(row => row.id !== item.id || row.kind !== item.kind)); }).catch(() => { if (alive.current && version === generation.current) Alert.alert(t("savedPosts.title"), t("savedPosts.failed")); });
  };
  const retryItem = async (item: SavedPost) => {
    const key = `${item.kind ?? "post"}:${item.id}`, version = generation.current;
    if (retrying.includes(key)) return;
    setRetrying(current => [...current, key]);
    try {
      const updated = await reloadSavedPost(userId, item.id, item.kind ?? "post");
      if (alive.current && version === generation.current) setItems(current => updated ? current.map(row => row.id === item.id && row.kind === item.kind ? updated : row) : current.filter(row => row.id !== item.id || row.kind !== item.kind));
    } catch { if (alive.current && version === generation.current) Alert.alert(t("savedPosts.title"), t("savedPosts.failed")); }
    finally { if (alive.current && version === generation.current) setRetrying(current => current.filter(value => value !== key)); }
  };
  return <View style={{ gap: 14 }}>
    <Text style={{ color: "#494454" }}>{t("savedPosts.private")}</Text>
    {(collectionOwner === userId ? items : []).filter(item => savedPostState(userId, item.id, true, item.kind ?? "post")).map(item => <View key={`${item.kind ?? "post"}:${item.id}`} style={{ padding: 14, borderRadius: 18, backgroundColor: "#FFFFFF", gap: 10 }}>
      {item.post ? <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{item.post.avatar ? <Image source={{ uri: item.post.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} /> : null}<Text style={{ fontWeight: "bold", color: "#1A1A2E" }}>{item.post.authorName || t("savedPosts.member")}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("savedPosts.openPost")} onPress={() => open(item)}><Text style={{ color: "#1A1A2E" }}>{item.post.body}</Text><Text style={{ color: "#6B38D4", paddingVertical: 8 }}>{t("savedPosts.openPost")}</Text></Pressable>
        {item.post.mediaItems.length ? <PostMediaCarousel items={item.post.mediaItems} feedKey={`${item.kind ?? "post"}:${item.id}`} inlineVideoActive={false} muted={muted} onMutedChange={setMuted} onVideoPress={() => open(item)} onImageTap={attachment => setMedia(attachment)} /> : null}
      </> : <Text style={{color: "#494454"}}>{t(item.status === "temporary" ? "savedPosts.temporary" : "savedPosts.unavailable")}</Text>}
      {item.mediaStatus ? <Text style={{color: "#494454"}}>{t(item.mediaStatus === "temporary" ? "savedPosts.mediaTemporary" : "savedPosts.mediaUnavailable")}</Text> : null}
      {item.status === "temporary" || item.mediaStatus === "temporary" || item.authorRetry ? <Pressable accessibilityRole="button" disabled={retrying.includes(`${item.kind ?? "post"}:${item.id}`)} onPress={() => void retryItem(item)} style={{minHeight: 44, justifyContent: "center"}}>{retrying.includes(`${item.kind ?? "post"}:${item.id}`) ? <ActivityIndicator color="#6B38D4"/> : <Text style={{color: "#6B38D4"}}>{t("common.retry")}</Text>}</Pressable> : null}
      <Pressable accessibilityRole="button" onPress={() => remove(item)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.remove")}</Text></Pressable>
    </View>)}
    {loading ? <ActivityIndicator color="#6B38D4" /> : null}
    {!loading && !items.length && !error ? <Text>{t("savedPosts.empty")}</Text> : null}
    {error ? <View style={{padding:16, borderRadius:16, backgroundColor:"#EEE5FA",gap:8}}><Text accessibilityRole="alert" style={{color:"#494454"}}>{t("savedPosts.failed")}</Text><Pressable accessibilityRole="button" onPress={() => void load(attemptedCursor.current)} style={{minHeight:44,justifyContent:"center"}}><Text style={{color:"#6B38D4",fontWeight:"600"}}>{t("common.retry")}</Text></Pressable></View> : null}
    {!loading && cursor && !error ? <Pressable accessibilityRole="button" onPress={() => void load(cursor)}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.more")}</Text></Pressable> : null}
    <PostDetailSheet postId={collectionOwner === userId ? selectedPost : undefined} onClose={() => setSelectedPost(undefined)} onDeleted={() => { setSelectedPost(undefined); void load(); }} />
    <Modal visible={collectionOwner === userId && Boolean(media)} onRequestClose={() => setMedia(undefined)}><View style={{ flex: 1, backgroundColor: "#151321", justifyContent: "center" }}><Pressable accessibilityRole="button" onPress={() => setMedia(undefined)} style={{ padding: 24 }}><Text style={{ color: "white" }}>{t("common.close")}</Text></Pressable>{collectionOwner === userId && media ? <Image source={{ uri: media.uri }} resizeMode="contain" style={{ flex: 1 }} /> : null}</View></Modal>
  </View>;
}
