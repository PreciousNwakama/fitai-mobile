import { reelMediaKey } from "../../../utils/reelPlayback";
import { useTranslation } from "react-i18next";
import type { PostMediaItem } from "../../../utils/communityPostMedia";
import { getCommunityMediaSignedUrl } from "../../../data/community";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { Bookmark, Check, Heart, MapPin, MessageCircle, MoreHorizontal, Navigation, Repeat2, Send, Volume2, VolumeX } from "lucide-react-native";
import { ActivityIndicator, AppState, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";
import { useEffect, useRef, useState } from "react";
import { recordPremiumPostView } from "../../../data/community";
import { VideoThumbnailPreview } from "../../../components/VideoThumbnailPreview";

export function CommunityPostCard({ post, onLike, onSave, onFollow, onMore, onAuthorPress, onComments, onRepost, onShare, onLocationPress, onVideoPress, inlineVideoActive = false, inlineVideoMuted = true, onInlineVideoMutedChange, avatarUri, onDoubleTap }: { post: HubPost; onLike: () => void; onSave: () => void; onFollow?: () => void; onMore: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void; onLocationPress?: () => void; onVideoPress?: (postId: string) => void; inlineVideoActive?: boolean; inlineVideoMuted?: boolean; onInlineVideoMutedChange?: (muted: boolean) => void; avatarUri?: string; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [mediaWidth, setMediaWidth] = useState(0);
  const mediaScroll = useRef<ScrollView>(null);
  const mediaItems = post.mediaItems?.length ? post.mediaItems : post.media ? [post.media] : [];
  useEffect(() => { setMediaIndex(0); mediaScroll.current?.scrollTo({ x: 0, animated: false }); }, [post.id]);
  const lastTap = useRef(0);
  const handleTap = () => { const now = Date.now(); if (now - lastTap.current < 320) onDoubleTap?.(); lastTap.current = now; };
  const bodyLong = post.body.length > 145;
  const handle = post.authorHandle;
  useEffect(() => { if (post.isPremium) void recordPremiumPostView(post.id, post.authorId); }, [post.authorId, post.id, post.isPremium]);
  return <Pressable onPress={handleTap}><View style={styles.card}>
    {post.repostedByName ? <View style={inlineStyles.repostAttribution}><Repeat2 color={colors.secondary} size={14} /><Text style={inlineStyles.repostAttributionText}>{post.repostedByName} reposted</Text></View> : null}
    <View style={styles.postHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.avatar}>{avatarUri ? <Image source={{ uri: avatarUri }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{post.author.slice(0, 1)}</Text>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{handle ? `${handle} | ${post.time}` : post.time}</Text></Pressable>{onFollow ? <Pressable accessibilityRole="button" accessibilityLabel={post.followingAuthor ? `Unfollow ${post.author}` : `Follow ${post.author}`} onPress={(event) => { event.stopPropagation(); onFollow(); }} style={[inlineStyles.followButton, post.followingAuthor && inlineStyles.followingButton]}><Text style={[inlineStyles.followText, post.followingAuthor && inlineStyles.followingText]}>{post.followingAuthor ? "Following" : "Follow"}</Text></Pressable> : null}<Pressable accessibilityRole="button" accessibilityLabel="Post options" hitSlop={8} onPress={(event) => { event.stopPropagation(); onMore(); }} style={inlineStyles.moreButton}><MoreHorizontal color={colors.text} size={24} /></Pressable></View>
    {post.body ? <Text numberOfLines={bodyLong && !expanded ? 3 : undefined} style={styles.postBody}>{post.body}</Text> : null}{bodyLong ? <Pressable onPress={() => setExpanded((value) => !value)}><Text style={styles.moreText}>{expanded ? "Show less" : "...more"}</Text></Pressable> : null}
    {post.location ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.location.label ?? "shared location"} in Gym Finder`} onPress={onLocationPress} style={{ marginTop: 12, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "#DCCFF8", backgroundColor: "#F5F0FF" }}><LinearGradient colors={["#EEE5FF", "#E8F7F3"]} style={{ height: 92, alignItems: "center", justifyContent: "center" }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><MapPin color="#fff" size={23} fill="#fff" /></View></LinearGradient><View style={{ padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.author}>{post.location.label ?? "Shared location"}</Text><Text numberOfLines={2} style={styles.sectionSub}>{post.location.address ?? `${post.location.latitude.toFixed(5)}, ${post.location.longitude.toFixed(5)}`}</Text></View><Navigation color={colors.primary} size={19} /></View></Pressable> : null}
    {mediaItems.length ? <View onLayout={event => setMediaWidth(event.nativeEvent.layout.width)}><ScrollView ref={mediaScroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={event => setMediaIndex(Math.round(event.nativeEvent.contentOffset.x / Math.max(1, mediaWidth)))}>{mediaItems.map((item,index) => <View key={item.uri + index} style={{width:mediaWidth || 280}}>{item.type === "image" || !item.uri ? <PostAttachment item={item} onVideoPress={() => onVideoPress?.(reelMediaKey(post.feedKey ?? post.id, index))}/> : <InlineFeedVideo uri={item.uri} active={inlineVideoActive && index === mediaIndex} muted={inlineVideoMuted} onMutedChange={onInlineVideoMutedChange ?? (() => undefined)} onExpand={() => onVideoPress?.(reelMediaKey(post.feedKey ?? post.id, index))}/>}</View>)}</ScrollView>{mediaItems.length > 1 ? <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Pressable accessibilityRole="button" accessibilityLabel="Previous attachment" disabled={mediaIndex === 0} onPress={() => { const index=mediaIndex-1; setMediaIndex(index); mediaScroll.current?.scrollTo({x:index*mediaWidth,animated:true}); }} style={{minHeight:44,justifyContent:"center"}}><Text style={styles.moreText}>Previous</Text></Pressable><Text accessibilityLiveRegion="polite" style={styles.time}>{mediaIndex + 1} / {mediaItems.length}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next attachment" disabled={mediaIndex === mediaItems.length-1} onPress={() => { const index=mediaIndex+1; setMediaIndex(index); mediaScroll.current?.scrollTo({x:index*mediaWidth,animated:true}); }} style={{minHeight:44,justifyContent:"center"}}><Text style={styles.moreText}>Next</Text></Pressable></View> : null}</View> : null}
    <View style={styles.postActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={post.liked ? "Unlike post" : "Like post"} hitSlop={6} onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.text} fill={post.liked ? "#F87171" : "transparent"} size={27} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Open comments" hitSlop={6} onPress={onComments} style={styles.postAction}><MessageCircle color={colors.text} size={27} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.reposted ? "Undo repost" : "Repost"} accessibilityState={{ selected: Boolean(post.reposted) }} hitSlop={6} onPress={onRepost} style={styles.postAction}><View style={inlineStyles.repostIcon}><Repeat2 color={post.reposted ? colors.secondary : colors.text} size={27} />{post.reposted ? <View style={inlineStyles.repostCheck}><Check color="#fff" size={9} strokeWidth={4} /></View> : null}</View></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.saved ? "Remove saved post" : "Save post"} hitSlop={6} onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.text} fill={post.saved ? colors.primary : "transparent"} size={27} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Share post" hitSlop={6} onPress={onShare} style={styles.postAction}><Send color={colors.text} size={26} /></Pressable>
    </View>
  </View></Pressable>;
}

function PostAttachment({ item, onVideoPress }: { item: PostMediaItem; onVideoPress: () => void }) {
  const { t } = useTranslation();
  const [uri, setUri] = useState(item.uri);
  const [failed, setFailed] = useState(!item.uri);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  useEffect(() => { request.current++; setUri(item.uri); setFailed(!item.uri); setLoading(false); return () => { request.current++; }; }, [item.uri, item.storagePath]);
  const retry = async () => {
    if (loading) return;
    const version = ++request.current;
    setLoading(true);
    try {
      const next = item.storagePath ? await getCommunityMediaSignedUrl(item.storagePath) : item.uri;
      if (version !== request.current) return;
      setUri(next); setFailed(!next);
    } catch { if (version === request.current) setFailed(true); }
    finally { if (version === request.current) setLoading(false); }
  };
  return <View style={[styles.postMedia, { alignItems: "center", justifyContent: "center" }]}>
    {!failed && uri ? item.type === "image" ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onLoadStart={() => setLoading(true)} onLoadEnd={() => setLoading(false)} onError={() => { setFailed(true); setLoading(false); }} /> : <Pressable accessibilityRole="button" accessibilityLabel={t("community.videoViewer.play")} onPress={onVideoPress} style={StyleSheet.absoluteFill}><VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill}/></Pressable> : null}
    {item.type === "video" && failed ? <Pressable accessibilityRole="button" accessibilityLabel={t("community.videoViewer.play")} onPress={onVideoPress} style={{ minHeight: 48, padding: 12 }}><Text style={{ color: "#fff" }}>{t("community.videoViewer.play")}</Text></Pressable> : null}
    {loading ? <ActivityIndicator color="#fff"/> : failed ? <><Text style={{ color: "#fff", padding: 16, textAlign: "center" }}>{t("community.mediaLoadFailed")}</Text><Pressable accessibilityRole="button" onPress={() => void retry()} style={{ minHeight: 48, paddingHorizontal: 24, justifyContent: "center" }}><Text style={{ color: "#fff", fontWeight: "700" }}>{t("common.retry")}</Text></Pressable></> : null}
  </View>;
}

function InlineFeedVideo({ uri, active, muted, onMutedChange, onExpand }: { uri: string; active: boolean; muted: boolean; onMutedChange: (muted: boolean) => void; onExpand: () => void }) {
  return <View style={styles.postMedia}>{active ? <InlinePlayer uri={uri} muted={muted} /> : <VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill} />}<Pressable accessibilityRole="button" accessibilityLabel="Expand video" onPress={(event) => { event.stopPropagation(); onExpand(); }} style={[StyleSheet.absoluteFill, { zIndex: 2 }]} /><Pressable accessibilityRole="button" accessibilityLabel={muted ? "Unmute video" : "Mute video"} hitSlop={8} onPress={(event) => { event.stopPropagation(); onMutedChange(!muted); }} style={inlineStyles.sound}>{muted ? <VolumeX color="#fff" size={21} /> : <Volume2 color="#fff" size={21} />}</Pressable></View>;
}

function InlinePlayer({ uri, muted }: { uri: string; muted: boolean }) {
  const player = useVideoPlayer(uri, (instance) => { instance.loop = true; instance.muted = muted; instance.staysActiveInBackground = false; instance.play(); });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  useEffect(() => { if (status === "readyToPlay" && AppState.currentState === "active") player.play(); }, [status, player]);
  useEffect(() => { player.muted = muted; }, [muted, player]);
  useEffect(() => { const subscription = AppState.addEventListener("change", (state) => { if (state !== "active") player.pause(); else player.play(); }); return () => subscription.remove(); }, [player]);
  return <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}><VideoView pointerEvents="none" player={player} nativeControls={false} contentFit="cover" surfaceType="textureView" style={StyleSheet.absoluteFill} />{status === "loading" ? <View pointerEvents="none" style={inlineStyles.loading}><ActivityIndicator color="#fff" /></View> : status === "error" ? <View pointerEvents="box-none" style={[inlineStyles.loading, { zIndex: 2 }]}><Text style={{color:"#fff"}}>Video could not be loaded.</Text><Pressable accessibilityRole="button" accessibilityLabel="Retry video" onPress={event => { event.stopPropagation(); void player.replaceAsync(uri).then(() => player.play()).catch(() => undefined); }} style={{ minHeight: 48, padding: 12 }}><Text style={{color:"#fff",fontWeight:"700"}}>Retry</Text></Pressable></View> : null}</View>;
}

const inlineStyles = StyleSheet.create({ moreButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" }, followButton: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.primary }, followingButton: { backgroundColor: "#F4F0FC", borderWidth: 1, borderColor: "#DED4F2" }, followText: { color: "#fff", fontSize: 12, fontWeight: "800" }, followingText: { color: colors.primary }, repostAttribution: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10, paddingHorizontal: 3 }, repostAttributionText: { color: colors.secondary, fontSize: 12, fontWeight: "800" }, repostIcon: { width: 31, height: 31, alignItems: "center", justifyContent: "center" }, repostCheck: { position: "absolute", right: -2, bottom: -1, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary, borderWidth: 1.5, borderColor: "#fff" }, sound: { zIndex: 3, position: "absolute", right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.58)" }, loading: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.2)" } });
