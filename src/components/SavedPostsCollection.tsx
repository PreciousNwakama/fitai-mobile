import { supabase } from "../lib/supabase";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { loadSavedPosts, savedPostState, setSavedPost, subscribeSavedPosts, type SavedCursor, type SavedPost } from "../services/SavedPostService";
import type { PostMediaItem } from "../utils/communityPostMedia";
import { VideoThumbnailPreview } from "./VideoThumbnailPreview";

function SavedVideo({ uri, width }: { uri: string; width: number }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width, height: 280 }} />;
}
function SavedGallery({ items, openImage }: { items: PostMediaItem[]; openImage: (item: PostMediaItem) => void }) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(280);
  const [active, setActive] = useState(0);
  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <ScrollView horizontal pagingEnabled onMomentumScrollEnd={event => setActive(Math.max(0, Math.min(items.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}>
      {items.map((item, index) => <View key={index} style={{ width }}>
        {item.type === "video" ? index === active ? <SavedVideo uri={item.uri} width={width} /> : <VideoThumbnailPreview uri={item.uri} style={{ width, height: 280 }} /> : <Pressable accessibilityRole="button" accessibilityLabel={t("savedPosts.openMedia")} onPress={() => openImage(item)}><Image source={{ uri: item.uri }} resizeMode="contain" style={{ width, height: 280 }} /></Pressable>}
      </View>)}
    </ScrollView>
    {items.length > 1 ? <Text style={{ textAlign: "center", paddingTop: 6 }}>{active + 1} / {items.length}</Text> : null}
  </View>;
}
export function SavedPostsCollection({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<SavedPost[]>([]);
  const [cursor, setCursor] = useState<SavedCursor>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [, redraw] = useState(0);
  const [media, setMedia] = useState<PostMediaItem>();
  const generation = useRef(0);
  const busy = useRef(false);
  const attemptedCursor = useRef<SavedCursor | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async (next?: SavedCursor) => {
    if (busy.current) return;
    busy.current = true;
    const version = ++generation.current;
    attemptedCursor.current = next;
    if (!next) { setItems([]); setCursor(undefined); }
    setLoading(true); setError(false);
    try {
      const page = await loadSavedPosts(userId, next);
      if (version !== generation.current) return;
      setItems(current => next ? [...current, ...page.items.filter(item => !current.some(old => old.id === item.id))] : page.items);
      setCursor(page.next);
    } catch { if (version === generation.current) setError(true); }
    finally { if (version === generation.current) { setLoading(false); busy.current = false; } }
  }, [userId]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; busy.current = false; setMedia(undefined); }; }, [load]));
  useEffect(() => subscribeSavedPosts((owner) => { if (owner === userId) redraw(value => value + 1); }), [userId]);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel(`saved-posts:${userId}`).on("postgres_changes", { event: "*", schema: "public", table: "user_saves", filter: `user_id=eq.${userId}` }, () => { void load(); }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [load, userId]);
  const remove = (item: SavedPost) => {
    void setSavedPost(userId, item.id, false, true).then(() => { if (alive.current) setItems(current => current.filter(row => row.id !== item.id)); }).catch(() => { if (alive.current) Alert.alert(t("savedPosts.title"), t("savedPosts.failed")); });
  };
  return <View style={{ gap: 14 }}>
    <Text style={{ color: "#494454" }}>{t("savedPosts.private")}</Text>
    {items.filter(item => savedPostState(userId, item.id, true)).map(item => <View key={item.id} style={{ padding: 14, borderRadius: 18, backgroundColor: "#FFFFFF", gap: 10 }}>
      {item.post ? <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{item.post.avatar ? <Image source={{ uri: item.post.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} /> : null}<Text style={{ fontWeight: "bold", color: "#1A1A2E" }}>{item.post.authorName || t("savedPosts.member")}</Text></View>
        <Text style={{ color: "#1A1A2E" }}>{item.post.body}</Text>
        {item.post.mediaItems.length ? <SavedGallery items={item.post.mediaItems} openImage={setMedia} /> : null}
      </> : <Text>{t("savedPosts.unavailable")}</Text>}
      <Pressable accessibilityRole="button" onPress={() => remove(item)} style={{ paddingVertical: 8 }}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.remove")}</Text></Pressable>
    </View>)}
    {loading ? <ActivityIndicator /> : null}
    {!loading && !items.length && !error ? <Text>{t("savedPosts.empty")}</Text> : null}
    {error ? <Pressable accessibilityRole="button" onPress={() => void load(attemptedCursor.current)}><Text>{t("savedPosts.failed")} {t("common.retry")}</Text></Pressable> : null}
    {!loading && cursor && !error ? <Pressable accessibilityRole="button" onPress={() => void load(cursor)}><Text style={{ color: "#6B38D4" }}>{t("savedPosts.more")}</Text></Pressable> : null}
    <Modal visible={Boolean(media)} onRequestClose={() => setMedia(undefined)}><View style={{ flex: 1, backgroundColor: "#151321", justifyContent: "center" }}><Pressable accessibilityRole="button" onPress={() => setMedia(undefined)} style={{ padding: 24 }}><Text style={{ color: "white" }}>{t("common.close")}</Text></Pressable>{media ? <Image source={{ uri: media.uri }} resizeMode="contain" style={{ flex: 1 }} /> : null}</View></Modal>
  </View>;
}
