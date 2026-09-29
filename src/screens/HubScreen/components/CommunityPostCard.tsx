import { Bookmark, Heart, MapPin, MessageCircle, Navigation, Repeat2, Send, X } from "lucide-react-native";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";
import { useEffect, useRef, useState } from "react";
import { recordPremiumPostView } from "../../../data/community";
import { VideoThumbnailPreview } from "../../../components/VideoThumbnailPreview";

export function CommunityPostCard({ post, onLike, onSave, onAuthorPress, onComments, onRepost, onShare, onLocationPress, avatarUri, onDoubleTap }: { post: HubPost; onLike: () => void; onSave: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void; onLocationPress?: () => void; avatarUri?: string; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const lastTap = useRef(0);
  const handleTap = () => { const now = Date.now(); if (now - lastTap.current < 320) onDoubleTap?.(); lastTap.current = now; };
  const bodyLong = post.body.length > 145;
  const handle = post.authorHandle;
  useEffect(() => { if (post.isPremium) void recordPremiumPostView(post.id, post.authorId); }, [post.authorId, post.id, post.isPremium]);
  return <Pressable onPress={handleTap}><View style={styles.card}>
    <View style={styles.postHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.avatar}>{avatarUri ? <Image source={{ uri: avatarUri }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{post.author.slice(0, 1)}</Text>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{handle ? `${handle} | ${post.time}` : post.time}</Text></Pressable></View>
    {post.body ? <Text numberOfLines={bodyLong && !expanded ? 3 : undefined} style={styles.postBody}>{post.body}</Text> : null}{bodyLong ? <Pressable onPress={() => setExpanded((value) => !value)}><Text style={styles.moreText}>{expanded ? "Show less" : "...more"}</Text></Pressable> : null}
    {post.location ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.location.label ?? "shared location"} in Gym Finder`} onPress={onLocationPress} style={{ marginTop: 12, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "#DCCFF8", backgroundColor: "#F5F0FF" }}><LinearGradient colors={["#EEE5FF", "#E8F7F3"]} style={{ height: 92, alignItems: "center", justifyContent: "center" }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><MapPin color="#fff" size={23} fill="#fff" /></View></LinearGradient><View style={{ padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.author}>{post.location.label ?? "Shared location"}</Text><Text numberOfLines={2} style={styles.sectionSub}>{post.location.address ?? `${post.location.latitude.toFixed(5)}, ${post.location.longitude.toFixed(5)}`}</Text></View><Navigation color={colors.primary} size={19} /></View></Pressable> : null}
    {post.media?.type === "image" ? <Image source={{ uri: post.media.uri }} style={styles.postMedia} resizeMode="cover" /> : null}
    {post.media?.type === "video" ? <PlayablePostVideo uri={post.media.uri} /> : null}
    <View style={styles.postActions}>
      <Pressable onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.muted} fill={post.liked ? "#F87171" : "transparent"} size={18} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable onPress={onComments} style={styles.postAction}><MessageCircle color={colors.muted} size={18} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable onPress={onRepost} style={styles.postAction}><Repeat2 color={colors.muted} size={18} /><Text style={styles.postActionText}>Repost</Text></Pressable>
      <Pressable onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.muted} fill={post.saved ? colors.primary : "transparent"} size={18} /></Pressable>
      <Pressable onPress={onShare} style={styles.postAction}><Send color={colors.muted} size={17} /></Pressable>
    </View>
  </View></Pressable>;
}

function PlayablePostVideo({ uri }: { uri: string }) {
  const [visible, setVisible] = useState(false);
  return <><Pressable accessibilityRole="button" accessibilityLabel="Play video" onPress={(event) => { event.stopPropagation(); setVisible(true); }}><VideoThumbnailPreview uri={uri} label="Play video" style={styles.postMedia} /></Pressable>{visible ? <FeedVideoViewer uri={uri} onClose={() => setVisible(false)} /> : null}</>;
}

function FeedVideoViewer({ uri, onClose }: { uri: string; onClose: () => void }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });
  useEffect(() => { player.play(); return () => player.pause(); }, [player]);
  return <Modal visible animationType="fade" onRequestClose={onClose}><View style={videoStyles.viewer}><Pressable accessibilityRole="button" accessibilityLabel="Close video" onPress={onClose} style={videoStyles.close}><X color="#FFFFFF" size={27} /></Pressable><VideoView player={player} nativeControls contentFit="contain" surfaceType="textureView" style={videoStyles.fullVideo} /></View></Modal>;
}

const videoStyles = StyleSheet.create({ viewer: { flex: 1, justifyContent: "center", backgroundColor: "#050507" }, fullVideo: { width: "100%", height: "78%" }, close: { position: "absolute", zIndex: 2, top: 52, right: 18, width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.58)" } });
