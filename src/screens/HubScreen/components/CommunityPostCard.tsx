import { ProfileAvatar } from "../../../components/ProfileAvatar";
import { refreshChannelMedia } from "../../../services/ChannelMediaService";
import { reelMediaKey } from "../../../utils/reelPlayback";
import { ScrollView as GestureScrollView, Pressable as MediaPressable } from "react-native-gesture-handler";
import { carouselIndex, clampCarouselIndex } from "../../../utils/carouselPaging";
import { useTranslation } from "react-i18next";
import type { PostMediaItem } from "../../../utils/communityPostMedia";
import { getCommunityMediaSignedUrl } from "../../../data/community";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { Bookmark, Check, Heart, MapPin, MessageCircle, MoreHorizontal, Navigation, Repeat2, Send, Volume2, VolumeX } from "lucide-react-native";
import { ActivityIndicator, AppState, Image, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { HubPost } from "../hooks/useHubData";
import { colors, styles } from "../styles";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { recordPremiumPostView } from "../../../data/community";
import { VideoThumbnailPreview } from "../../../components/VideoThumbnailPreview";

export function CommunityPostCard({ post, onLike, onSave, onFollow, onMore, onAuthorPress, onComments, onRepost, onShare, onLocationPress, onVideoPress, inlineVideoActive = false, inlineVideoMuted = true, onInlineVideoMutedChange, avatarUri, onDoubleTap, onImagePress, showMore = true }: { showMore?: boolean; onImagePress?: (item: PostMediaItem) => void; post: HubPost; onLike: () => void; onSave: () => void; onFollow?: () => void; onMore: () => void; onAuthorPress?: () => void; onComments?: () => void; onRepost?: () => void; onShare: () => void; onLocationPress?: () => void; onVideoPress?: (postId: string) => void; inlineVideoActive?: boolean; inlineVideoMuted?: boolean; onInlineVideoMutedChange?: (muted: boolean) => void; avatarUri?: string; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const mediaItems = post.mediaItems?.length ? post.mediaItems : post.media ? [post.media] : [];
  const lastTap = useRef(0);
  const handleTap = () => { const now = Date.now(); if (now - lastTap.current < 320) onDoubleTap?.(); lastTap.current = now; };
  const bodyLong = post.body.length > 145;
  const handle = post.authorHandle;
  useEffect(() => { if (post.isPremium) void recordPremiumPostView(post.id, post.authorId); }, [post.authorId, post.id, post.isPremium]);
  return <View style={styles.card}>
    {post.repostedByName ? <View style={inlineStyles.repostAttribution}><Repeat2 color={colors.secondary} size={14} /><Text style={inlineStyles.repostAttributionText}>{post.repostedByName} reposted</Text></View> : null}
    <View style={styles.postHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.avatar}><ProfileAvatar uri={avatarUri} name={post.author} size={44}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author} profile`} onPress={onAuthorPress} style={styles.postMeta}><Text style={styles.author}>{post.author}</Text><Text style={styles.time}>{handle ? `${handle} | ${post.time}` : post.time}</Text></Pressable>{onFollow ? <Pressable accessibilityRole="button" accessibilityLabel={post.followingAuthor ? `Unfollow ${post.author}` : `Follow ${post.author}`} onPress={(event) => { event.stopPropagation(); onFollow(); }} style={[inlineStyles.followButton, post.followingAuthor && inlineStyles.followingButton]}><Text style={[inlineStyles.followText, post.followingAuthor && inlineStyles.followingText]}>{post.followingAuthor ? "Following" : "Follow"}</Text></Pressable> : null}{showMore ? <Pressable accessibilityRole="button" accessibilityLabel="Post options" hitSlop={8} onPress={(event) => { event.stopPropagation(); onMore(); }} style={inlineStyles.moreButton}><MoreHorizontal color={colors.text} size={24} /></Pressable> : null}</View>
    {post.body ? <Pressable onPress={handleTap}><Text numberOfLines={bodyLong && !expanded ? 3 : undefined} style={styles.postBody}>{post.body}</Text></Pressable> : null}{bodyLong ? <Pressable onPress={() => setExpanded((value) => !value)}><Text style={styles.moreText}>{expanded ? "Show less" : "...more"}</Text></Pressable> : null}
    {post.location ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.location.label ?? "shared location"} in Gym Finder`} onPress={onLocationPress} style={{ marginTop: 12, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "#DCCFF8", backgroundColor: "#F5F0FF" }}><LinearGradient colors={["#EEE5FF", "#E8F7F3"]} style={{ height: 92, alignItems: "center", justifyContent: "center" }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><MapPin color="#fff" size={23} fill="#fff" /></View></LinearGradient><View style={{ padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.author}>{post.location.label ?? "Shared location"}</Text><Text numberOfLines={2} style={styles.sectionSub}>{post.location.address ?? `${post.location.latitude.toFixed(5)}, ${post.location.longitude.toFixed(5)}`}</Text></View><Navigation color={colors.primary} size={19} /></View></Pressable> : null}
    {mediaItems.length ? <PostMediaCarousel key={post.feedKey ?? post.id} items={mediaItems} feedKey={post.feedKey ?? post.id} inlineVideoActive={inlineVideoActive} muted={inlineVideoMuted} onMutedChange={onInlineVideoMutedChange ?? (() => undefined)} onVideoPress={onVideoPress} onImageTap={item => { if (item && onImagePress) onImagePress(item); else handleTap(); }}/> : null}
    <View style={styles.postActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={post.liked ? "Unlike post" : "Like post"} hitSlop={6} onPress={onLike} style={styles.postAction}><Heart color={post.liked ? "#F87171" : colors.text} fill={post.liked ? "#F87171" : "transparent"} size={27} /><Text style={styles.postActionText}>{post.likes}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Open comments" hitSlop={6} onPress={onComments} style={styles.postAction}><MessageCircle color={colors.text} size={27} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.reposted ? "Undo repost" : "Repost"} accessibilityState={{ selected: Boolean(post.reposted) }} hitSlop={6} onPress={onRepost} style={styles.postAction}><View style={inlineStyles.repostIcon}><Repeat2 color={post.reposted ? colors.secondary : colors.text} size={27} />{post.reposted ? <View style={inlineStyles.repostCheck}><Check color="#fff" size={9} strokeWidth={4} /></View> : null}</View></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={post.saved ? "Remove saved post" : "Save post"} hitSlop={6} onPress={onSave} style={[styles.postAction, { marginLeft: "auto" as any }]}><Bookmark color={post.saved ? colors.primary : colors.text} fill={post.saved ? colors.primary : "transparent"} size={27} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Share post" hitSlop={6} onPress={onShare} style={styles.postAction}><Send color={colors.text} size={26} /></Pressable>
    </View>
  </View>;
}

export function PostMediaCarousel({ items, feedKey, inlineVideoActive, muted, onMutedChange, onVideoPress, onImageTap }: { items: PostMediaItem[]; feedKey: string; inlineVideoActive: boolean; muted: boolean; onMutedChange: (value: boolean) => void; onVideoPress?: (key: string) => void; onImageTap: (item?: PostMediaItem) => void }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0), [width, setWidth] = useState(0), [moving, setMoving] = useState(false);
  const scroll = useRef<ScrollView>(null), current = useRef(0), offset = useRef(0);
  const dragging = useRef(false), momentum = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geometry = useRef({ width, count: items.length }); geometry.current = { width, count: items.length };
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  const select = (next: number) => { current.current = clampCarouselIndex(next, geometry.current.count); setIndex(current.current); };
  const settle = () => { clearTimer(); select(carouselIndex(offset.current, geometry.current.width, geometry.current.count)); setMoving(false); };
  const deferSettlement = () => { clearTimer(); timer.current = setTimeout(settle, 200); };
  const moveTo = (next: number) => {
    if (!width) return;
    select(next); offset.current = current.current * width; setMoving(true);
    scroll.current?.scrollTo({ x: offset.current, animated: true }); deferSettlement();
  };
  useEffect(() => {
    clearTimer(); dragging.current = false; momentum.current = false;
    const next = clampCarouselIndex(current.current, items.length); select(next); setMoving(false);
    offset.current = next * width;
    scroll.current?.scrollTo({ x: offset.current, animated: false });
    return clearTimer;
  }, [width, items.length]);
  const readOffset = (event: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = event.nativeEvent.contentOffset.x; };
  return <View onLayout={event => { const next = event.nativeEvent.layout.width; if (next > 0) setWidth(next); }}>
    {width > 0 ? <GestureScrollView ref={scroll} horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled disallowInterruption={false} bounces={false} overScrollMode="never" scrollEnabled={items.length > 1} showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
      onScrollBeginDrag={() => { clearTimer(); dragging.current = true; setMoving(true); }}
      onScroll={event => { readOffset(event); if (dragging.current || momentum.current) select(carouselIndex(offset.current, width, items.length)); else if (moving) deferSettlement(); }}
      onScrollEndDrag={event => { readOffset(event); dragging.current = false; deferSettlement(); }}
      onMomentumScrollBegin={() => { clearTimer(); momentum.current = true; setMoving(true); }}
      onMomentumScrollEnd={event => { readOffset(event); momentum.current = false; dragging.current = false; settle(); }}>
      {items.map((item, itemIndex) => <View key={(item.storagePath ?? item.uri) + itemIndex} style={{ width }}>
        {item.type === "image" || !item.uri ? <PostAttachment item={item} onImageTap={() => onImageTap(item)} onVideoPress={() => onVideoPress?.(reelMediaKey(feedKey, itemIndex))}/> : <InlineFeedVideo uri={item.uri} active={inlineVideoActive && itemIndex === index} paused={moving} muted={muted} onMutedChange={onMutedChange} onExpand={() => { if (!moving) onVideoPress?.(reelMediaKey(feedKey, itemIndex)); }}/>}</View>)}
    </GestureScrollView> : <View style={styles.postMedia}/>}
    {items.length > 1 ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.previous")} accessibilityState={{ disabled: index === 0 }} disabled={index === 0} onPress={() => moveTo(current.current - 1)} style={{ minHeight: 48, justifyContent: "center" }}><Text style={styles.moreText}>{t("common.previous")}</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.time}>{index + 1} / {items.length}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.next")} accessibilityState={{ disabled: index === items.length - 1 }} disabled={index === items.length - 1} onPress={() => moveTo(current.current + 1)} style={{ minHeight: 48, justifyContent: "center" }}><Text style={styles.moreText}>{t("common.next")}</Text></Pressable>
    </View> : null}
  </View>;
}

function PostAttachment({ item, onVideoPress, onImageTap }: { item: PostMediaItem; onVideoPress: () => void; onImageTap?: () => void }) {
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
      const next = item.storagePath ? await (item.storageBucket==="channel-media"?refreshChannelMedia(item.storagePath):getCommunityMediaSignedUrl(item.storagePath)) : item.uri;
      if (version !== request.current) return;
      setUri(next); setFailed(!next);
    } catch { if (version === request.current) setFailed(true); }
    finally { if (version === request.current) setLoading(false); }
  };
  return <View style={[styles.postMedia, { alignItems: "center", justifyContent: "center" }]}>
    {!failed && uri ? item.type === "image" ? <MediaPressable cancelable onPress={onImageTap} style={StyleSheet.absoluteFill}><Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onLoadStart={() => setLoading(true)} onLoadEnd={() => setLoading(false)} onError={() => { setFailed(true); setLoading(false); }} /></MediaPressable> : <Pressable accessibilityRole="button" accessibilityLabel={t("community.videoViewer.play")} onPress={onVideoPress} style={StyleSheet.absoluteFill}><VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill}/></Pressable> : null}
    {item.type === "video" && failed ? <Pressable accessibilityRole="button" accessibilityLabel={t("community.videoViewer.play")} onPress={onVideoPress} style={{ minHeight: 48, padding: 12 }}><Text style={{ color: "#fff" }}>{t("community.videoViewer.play")}</Text></Pressable> : null}
    {loading ? <ActivityIndicator color="#fff"/> : failed ? <><Text style={{ color: "#fff", padding: 16, textAlign: "center" }}>{t("community.mediaLoadFailed")}</Text><Pressable accessibilityRole="button" onPress={() => void retry()} style={{ minHeight: 48, paddingHorizontal: 24, justifyContent: "center" }}><Text style={{ color: "#fff", fontWeight: "700" }}>{t("common.retry")}</Text></Pressable></> : null}
  </View>;
}

function InlineFeedVideo({ uri, active, paused, muted, onMutedChange, onExpand }: { uri: string; active: boolean; paused: boolean; muted: boolean; onMutedChange: (muted: boolean) => void; onExpand: () => void }) {
  return <View style={styles.postMedia}>{active ? <InlinePlayer uri={uri} muted={muted} paused={paused} /> : <VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill} />}<MediaPressable cancelable accessibilityRole="button" accessibilityLabel="Expand video" onPress={onExpand} style={[StyleSheet.absoluteFill, { zIndex: 2 }]} /><Pressable accessibilityRole="button" accessibilityLabel={muted ? "Unmute video" : "Mute video"} hitSlop={8} onPress={(event) => { event.stopPropagation(); onMutedChange(!muted); }} style={inlineStyles.sound}>{muted ? <VolumeX color="#fff" size={21} /> : <Volume2 color="#fff" size={21} />}</Pressable></View>;
}

function InlinePlayer({ uri, muted, paused }: { uri: string; muted: boolean; paused: boolean }) {
  const player = useVideoPlayer(uri, (instance) => { instance.loop = true; instance.muted = muted; instance.staysActiveInBackground = false; });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const lifetime=useRef({player,active:true});
  if(lifetime.current.player!==player){lifetime.current.active=false;lifetime.current={player,active:true};}
  const token=lifetime.current;
  useLayoutEffect(()=>{token.active=true;return()=>{token.active=false;};},[player]);
  const safely=(action:()=>void)=>{if(!token.active)return;try{action();}catch{/* Ignore a native release racing a queued callback. */}};
  const pausedRef = useRef(paused); pausedRef.current = paused;
  useEffect(() => safely(() => { if (!paused && status === "readyToPlay" && AppState.currentState === "active") player.play(); else player.pause(); }), [paused, status, player]);
  useEffect(() => safely(() => { player.muted = muted; }), [muted, player]);
  useEffect(() => { const subscription = AppState.addEventListener("change", (state) => safely(() => { if (state !== "active" || pausedRef.current) player.pause(); else if (player.status === "readyToPlay") player.play(); })); return () => subscription.remove(); }, [player]);
  return <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 1 }]}><VideoView pointerEvents="none" player={player} nativeControls={false} contentFit="cover" surfaceType="textureView" style={StyleSheet.absoluteFill} />{status === "loading" ? <View pointerEvents="none" style={inlineStyles.loading}><ActivityIndicator color="#fff" /></View> : status === "error" ? <View pointerEvents="box-none" style={[inlineStyles.loading, { zIndex: 2 }]}><Text style={{color:"#fff"}}>Video could not be loaded.</Text><Pressable accessibilityRole="button" accessibilityLabel="Retry video" onPress={event => { event.stopPropagation(); safely(()=>{void player.replaceAsync(uri).then(() => safely(()=>{ if (!pausedRef.current && AppState.currentState === "active") player.play(); })).catch(() => undefined);}); }} style={{ minHeight: 48, padding: 12 }}><Text style={{color:"#fff",fontWeight:"700"}}>Retry</Text></Pressable></View> : null}</View>;
}

const inlineStyles = StyleSheet.create({ moreButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" }, followButton: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.primary }, followingButton: { backgroundColor: "#F4F0FC", borderWidth: 1, borderColor: "#DED4F2" }, followText: { color: "#fff", fontSize: 12, fontWeight: "800" }, followingText: { color: colors.primary }, repostAttribution: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10, paddingHorizontal: 3 }, repostAttributionText: { color: colors.secondary, fontSize: 12, fontWeight: "800" }, repostIcon: { width: 31, height: 31, alignItems: "center", justifyContent: "center" }, repostCheck: { position: "absolute", right: -2, bottom: -1, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: colors.secondary, borderWidth: 1.5, borderColor: "#fff" }, sound: { zIndex: 3, position: "absolute", right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.58)" }, loading: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.2)" } });
