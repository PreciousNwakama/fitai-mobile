import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { Bookmark, Check, Heart, MapPin, MessageCircle, Navigation, Repeat2, Send, Trash2, Volume2, VolumeX } from "lucide-react-native";
import { ActivityIndicator, AppState, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";
import { useEffect, useRef, useState } from "react";
import { recordPremiumPostView } from "../../../data/community";
import { VideoThumbnailPreview } from "../../../components/VideoThumbnailPreview";
import { useTranslation } from "react-i18next";

export function CommunityPostCard({ post, onLike, onSave, onDelete, onAuthorPress, onComments, onRepost, onShare, onLocationPress, onVideoPress, inlineVideoActive = false, inlineVideoMuted = true, onInlineVideoMutedChange, avatarUri, onDoubleTap }: { post: HubPost; onLike: () => void; onSave: () => void; onDelete?: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void; onLocationPress?: () => void; onVideoPress?: (postId: string) => void; inlineVideoActive?: boolean; inlineVideoMuted?: boolean; onInlineVideoMutedChange?: (muted: boolean) => void; avatarUri?: string; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useTranslation();
  const lastTap = useRef(0);
  const handleTap = () => { const now = Date.now(); if (now - lastTap.current < 320) onDoubleTap?.(); lastTap.current = now; };
  const bodyLong = post.body.length > 145;
  const handle = post.authorHandle;
  useEffect(() => { if (post.isPremium) void recordPremiumPostView(post.id, post.authorId); }, [post.authorId, post.id, post.isPremium]);
  return <Pressable onPress={handleTap}><View style={styles.card}>
    {post.repostedByName ? <View style={inlineStyles.repostAttribution}><Repeat2 color={colors.secondary} size={14} /><Text style={inlineStyles.repostAttributionText}>{post.repostedByName} reposted</Text></View> : null}
    <View style={styles.postHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.avatar}>{avatarUri ? <Image source={{ uri: avatarUri }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{post.author.slice(0, 1)}</Text>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{handle ? `${handle} | ${post.time}` : post.time}</Text></Pressable>{onDelete ? <Pressable accessibilityRole="button" accessibilityLabel={t("community.deletePost")} hitSlop={8} onPress={(event) => { event.stopPropagation(); onDelete(); }} style={inlineStyles.deleteButton}><Trash2 color="#D14343" size={21} /></Pressable> : null}</View>
    {post.body ? <Text numberOfLines={bodyLong && !expanded ? 3 : undefined} style={styles.postBody}>{post.body}</Text> : null}{bodyLong ? <Pressable onPress={() => setExpanded((value) => !value)}><Text style={styles.moreText}>{expanded ? "Show less" : "...more"}</Text></Pressable> : null}
    {post.location ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.location.label ?? "shared location"} in Gym Finder`} onPress={onLocationPress} style={{ marginTop: 12, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "#DCCFF8", backgroundColor: "#F5F0FF" }}><LinearGradient colors={["#EEE5FF", "#E8F7F3"]} style={{ height: 92, alignItems: "center", justifyContent: "center" }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><MapPin color="#fff" size={23} fill="#fff" /></View></LinearGradient><View style={{ padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.author}>{post.location.label ?? "Shared location"}</Text><Text numberOfLines={2} style={styles.sectionSub}>{post.location.address ?? `${post.location.latitude.toFixed(5)}, ${post.location.longitude.toFixed(5)}`}</Text></View><Navigation color={colors.primary} size={19} /></View></Pressable> : null}
    {post.media?.type === "image" ? <Image source={{ uri: post.media.uri }} style={styles.postMedia} resizeMode="cover" /> : null}
    {post.media?.type === "video" ? <InlineFeedVideo uri={post.media.uri} active={inlineVideoActive} muted={inlineVideoMuted} onMutedChange={(value) => onInlineVideoMutedChange?.(value)} onExpand={() => onVideoPress?.(post.feedKey ?? post.id)} /> : null}
    <View style={styles.postActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={post.liked ? "Unlike post" : "Like post"} hitSlop={6} onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.text} fill={post.liked ? "#F87171" : "transparent"} size={27} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Open comments" hitSlop={6} onPress={onComments} style={styles.postAction}><MessageCircle color={colors.text} size={27} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.reposted ? "Undo repost" : "Repost"} accessibilityState={{ selected: Boolean(post.reposted) }} hitSlop={6} onPress={onRepost} style={styles.postAction}><View style={inlineStyles.repostIcon}><Repeat2 color={post.reposted ? colors.secondary : colors.text} size={27} />{post.reposted ? <View style={inlineStyles.repostCheck}><Check color="#fff" size={9} strokeWidth={4} /></View> : null}</View></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.saved ? "Remove saved post" : "Save post"} hitSlop={6} onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.text} fill={post.saved ? colors.primary : "transparent"} size={27} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Share post" hitSlop={6} onPress={onShare} style={styles.postAction}><Send color={colors.text} size={26} /></Pressable>
    </View>
  </View></Pressable>;
}

function InlineFeedVideo({ uri, active, muted, onMutedChange, onExpand }: { uri: string; active: boolean; muted: boolean; onMutedChange: (muted: boolean) => void; onExpand: () => void }) {
  return <View style={styles.postMedia}>{active ? <InlinePlayer uri={uri} muted={muted} /> : <VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill} />}<Pressable accessibilityRole="button" accessibilityLabel="Expand video" onPress={(event) => { event.stopPropagation(); onExpand(); }} style={StyleSheet.absoluteFill} /><Pressable accessibilityRole="button" accessibilityLabel={muted ? "Unmute video" : "Mute video"} hitSlop={8} onPress={(event) => { event.stopPropagation(); onMutedChange(!muted); }} style={inlineStyles.sound}>{muted ? <VolumeX color="#fff" size={21} /> : <Volume2 color="#fff" size={21} />}</Pressable></View>;
}

function InlinePlayer({ uri, muted }: { uri: string; muted: boolean }) {
  const player = useVideoPlayer(uri, (instance) => { instance.loop = true; instance.muted = muted; instance.staysActiveInBackground = false; instance.play(); });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  useEffect(() => { player.muted = muted; }, [muted, player]);
  useEffect(() => { const subscription = AppState.addEventListener("change", (state) => { if (state !== "active") player.pause(); else player.play(); }); return () => subscription.remove(); }, [player]);
  return <View style={StyleSheet.absoluteFill}><VideoView player={player} nativeControls={false} contentFit="cover" surfaceType="textureView" style={StyleSheet.absoluteFill} />{status === "loading" ? <View style={inlineStyles.loading}><ActivityIndicator color="#fff" /></View> : null}</View>;
}

const inlineStyles = StyleSheet.create({ deleteButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#FFF1F1" }, repostAttribution: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10, paddingHorizontal: 3 }, repostAttributionText: { color: colors.secondary, fontSize: 12, fontWeight: "800" }, repostIcon: { width: 31, height: 31, alignItems: "center", justifyContent: "center" }, repostCheck: { position: "absolute", right: -2, bottom: -1, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary, borderWidth: 1.5, borderColor: "#fff" }, sound: { position: "absolute", right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.58)" }, loading: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.2)" } });
