import { ReelCursor, ReelPlaybackGate } from "../../../utils/reelPlayback";
import { getCommunityMediaSignedUrl } from "../../../data/community";
import { useEvent, useEventListener } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { Bookmark, Check, Heart, MessageCircle, MoreHorizontal, Play, RefreshCw, Repeat2, Send, Volume2, VolumeX, X } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, FlatList, Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type ListRenderItemInfo } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import type { HubPost } from "../hooks/useHubData";
import { VideoThumbnailPreview } from "../../../components/VideoThumbnailPreview";

type VideoFeedViewerProps = {
  visible: boolean;
  posts: HubPost[];
  initialPostId: string | null;
  currentUserId?: string;
  pausedByOverlay?: boolean;
  onClose: () => void;
  onLike: (post: HubPost) => void;
  onComments: (post: HubPost) => void;
  onRepost: (post: HubPost) => void;
  onShare: (post: HubPost) => Promise<void> | void;
  onSave: (post: HubPost) => void;
  onFollow: (post: HubPost) => void;
  onMore: (post: HubPost) => void;
  showOptions?: boolean;
  onAuthorPress: (post: HubPost) => void;
};

export function VideoFeedViewer(props: VideoFeedViewerProps) {
  const { t } = useTranslation();
  const { visible, posts, initialPostId, pausedByOverlay = false, onClose } = props;
  const dimensions = useWindowDimensions();
  const [height, setHeight] = useState(dimensions.height);
  const cursor = useRef(new ReelCursor()).current;
  const opened = useRef(false);
  const keys = useMemo(() => posts.map(post => post.feedKey ?? post.id), [posts]);
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<HubPost>>(null);
  const closingRef = useRef(false);
  const initialIndex = useMemo(() => Math.max(0, posts.findIndex((post) => (post.feedKey ?? post.id) === initialPostId)), [initialPostId, posts]);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [gestureActive, setGestureActive] = useState(false);
  const gestureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playbackPaused = pausedByOverlay || sharing;

  useEffect(() => {
    if (!visible) { closingRef.current = false; opened.current = false; setGestureActive(false); return; }
    const next = opened.current ? cursor.sync(keys) : cursor.open(keys, initialPostId);
    opened.current = true;
    setActiveIndex(next);
    const frame = requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: next * height, animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [cursor, height, initialPostId, keys, visible]);
  useEffect(() => () => { if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current); }, []);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    onClose();
  }, [onClose]);
  const advance = useCallback((index: number) => {
    if (closingRef.current || !visible) return;
    const next = cursor.finished(index, playbackPaused, gestureActive);
    if (next != null) { cursor.select(next); setActiveIndex(next); listRef.current?.scrollToOffset({ offset: next * height, animated: true }); }
  }, [cursor, gestureActive, height, playbackPaused, visible]);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 80, minimumViewTime: 80 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ index: number | null; isViewable: boolean }> }) => {
    const item = viewableItems.find((candidate) => candidate.isViewable && candidate.index != null);
    if (item?.index != null) setActiveIndex(cursor.select(item.index));
  }).current;
  const labels = useMemo(() => ({ close: t("community.videoViewer.close"), openProfile: t("community.videoViewer.openProfile", { name: "" }), like: t("community.videoViewer.like"), unlike: t("community.videoViewer.unlike"), comments: t("community.videoViewer.comments"), repost: t("community.videoViewer.repost"), share: t("community.videoViewer.share"), save: t("community.videoViewer.save"), unsave: t("community.videoViewer.unsave"), mute: t("community.videoViewer.mute"), unmute: t("community.videoViewer.unmute"), caughtUp: t("community.videoViewer.caughtUp"), caughtUpHint: t("community.videoViewer.caughtUpHint"), loading: t("community.videoViewer.loading"), playbackError: t("community.videoViewer.playbackError"), retry: t("community.videoViewer.retry"), play: t("community.videoViewer.play"), pause: t("community.videoViewer.pause"), replay: t("community.videoViewer.replay"), more: t("community.videoViewer.more") }), [t]);
  const renderItem = useCallback(({ item, index }: ListRenderItemInfo<HubPost>) => <VideoPage post={item} index={index} height={height} active={visible && index === activeIndex} muted={muted} pausedByOverlay={playbackPaused} gestureActive={gestureActive} isLast={index === posts.length - 1} labels={labels} canFollow={Boolean(item.authorId && item.authorId !== props.currentUserId)} onMutedChange={setMuted} onFinished={() => advance(index)} onLike={() => props.onLike(item)} onComments={() => props.onComments(item)} onRepost={() => props.onRepost(item)} onShare={() => { setSharing(true); void Promise.resolve().then(() => props.onShare(item)).catch(() => undefined).finally(() => setSharing(false)); }} onSave={() => props.onSave(item)} onFollow={() => props.onFollow(item)} showOptions={props.showOptions !== false} onMore={() => props.onMore(item)} onAuthorPress={() => props.onAuthorPress(item)} />, [activeIndex, advance, gestureActive, height, labels, muted, playbackPaused, posts.length, props, visible]);

  if (!visible || !posts.length) return null;
  return <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={close}>
    <View style={s.root} onLayout={event => { const measured = event.nativeEvent.layout.height; if (measured > 0) setHeight(measured); }}>
      <FlatList ref={listRef} data={posts} renderItem={renderItem} keyExtractor={(item) => item.feedKey ?? item.id} pagingEnabled decelerationRate="fast" showsVerticalScrollIndicator={false} initialScrollIndex={initialIndex} initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3} onScrollToIndexFailed={({ index }) => listRef.current?.scrollToOffset({ offset: index * height, animated: false })} getItemLayout={(_, index) => ({ length: height, offset: height * index, index })} viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged} onScrollBeginDrag={() => { if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current); setGestureActive(true); }} onMomentumScrollBegin={() => { if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current); setGestureActive(true); }} onScrollEndDrag={() => { gestureTimerRef.current = setTimeout(() => setGestureActive(false), 180); }} onMomentumScrollEnd={() => { if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current); setGestureActive(false); }} extraData={{ activeIndex, muted, playbackPaused, gestureActive }} />
      <View style={{ position: "absolute", top: insets.top + 12, right: 16, flexDirection: "row", gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.previous")} disabled={activeIndex === 0} onPress={() => { const next = cursor.select(activeIndex - 1); setActiveIndex(next); listRef.current?.scrollToOffset({ offset: next * height, animated: true }); }} style={s.retry}><Text style={s.retryText}>{t("common.previous")}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.next")} disabled={activeIndex >= posts.length - 1} onPress={() => advance(activeIndex)} style={s.retry}><Text style={s.retryText}>{t("common.next")}</Text></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={labels.close} onPress={close} hitSlop={10} style={[s.close, { top: insets.top + 12 }]}><X color="#fff" size={27} /></Pressable>
    </View>
  </Modal>;
}

type Labels = Record<"close" | "openProfile" | "like" | "unlike" | "comments" | "repost" | "share" | "save" | "unsave" | "mute" | "unmute" | "caughtUp" | "caughtUpHint" | "loading" | "playbackError" | "retry" | "play" | "pause" | "replay" | "more", string>;
type VideoPageProps = { showOptions: boolean; post: HubPost; index: number; height: number; active: boolean; muted: boolean; pausedByOverlay: boolean; gestureActive: boolean; isLast: boolean; labels: Labels; canFollow: boolean; onMutedChange: (muted: boolean) => void; onFinished: () => void; onLike: () => void; onComments: () => void; onRepost: () => void; onShare: () => void; onSave: () => void; onFollow: () => void; onMore: () => void; onAuthorPress: () => void };

const VideoPage = memo(function VideoPage({ post, height, active, muted, pausedByOverlay, gestureActive, isLast, labels, canFollow, showOptions, onMutedChange, onFinished, onLike, onComments, onRepost, onShare, onSave, onFollow, onMore, onAuthorPress }: VideoPageProps) {
  const uri = post.media?.type === "video" ? post.media.uri : "";
  const insets = useSafeAreaInsets();
  const [finished, setFinished] = useState(false);
  useEffect(() => { setFinished(false); }, [active, uri]);
  return <View style={[s.page, { height }]}>
    {active ? <ActiveVideo key={post.media?.storagePath ?? uri.split("?")[0]} uri={uri} storagePath={post.media?.storagePath} muted={muted} paused={pausedByOverlay} interactionDisabled={gestureActive} labels={labels} onFinished={() => { setFinished(isLast); onFinished(); }} onReplay={() => setFinished(false)} /> : <VideoThumbnailPreview uri={uri} style={StyleSheet.absoluteFill} />}
    <View pointerEvents="box-none" style={[s.overlay, { paddingTop: insets.top + 78, paddingBottom: Math.max(insets.bottom + 24, 36) }]}>
      <View pointerEvents="box-none" style={s.bottomRow}>
        <View pointerEvents="box-none" style={s.details}>
          {post.repostedByName ? <View style={s.repostAttribution}><Repeat2 color="#fff" size={14} /><Text style={s.repostAttributionText}>{post.repostedByName} reposted</Text></View> : null}
          <View style={s.authorRow}><Pressable accessibilityRole="button" accessibilityLabel={`${labels.openProfile} ${post.author}`} onPress={onAuthorPress} style={s.authorIdentity}>{post.avatar ? <Image source={{ uri: post.avatar }} style={s.avatar} /> : <View style={[s.avatar, s.avatarFallback]}><Text style={s.avatarText}>{post.author.slice(0, 1)}</Text></View>}<View style={{ flex: 1 }}><Text numberOfLines={1} style={s.author}>{post.author}</Text>{post.authorHandle ? <Text numberOfLines={1} style={s.handle}>{post.authorHandle}</Text> : null}</View></Pressable>{canFollow ? <Pressable accessibilityRole="button" accessibilityLabel={post.followingAuthor ? `Unfollow ${post.author}` : `Follow ${post.author}`} onPress={onFollow} style={[s.follow, post.followingAuthor && s.following]}><Text style={s.followText}>{post.followingAuthor ? "Following" : "Follow"}</Text></Pressable> : null}</View>
          {post.body ? <ExpandableCaption text={post.body} moreLabel={labels.more} /> : null}
          {finished ? <View style={s.caughtUp}><Text style={s.caughtUpTitle}>{labels.caughtUp}</Text><Text style={s.caughtUpText}>{labels.caughtUpHint}</Text></View> : null}
        </View>
        <View pointerEvents="box-none" style={s.rail}>
          <RailButton label={post.liked ? labels.unlike : labels.like} onPress={onLike} icon={<Heart color={post.liked ? "#FF4D67" : "#fff"} fill={post.liked ? "#FF4D67" : "transparent"} size={31} />} count={post.likes} />
          <RailButton label={labels.comments} onPress={onComments} icon={<MessageCircle color="#fff" size={30} />} count={post.comments} />
          <RailButton label={post.reposted ? "Undo repost" : labels.repost} selected={post.reposted} onPress={onRepost} icon={<View><Repeat2 color={post.reposted ? "#42D6B3" : "#fff"} size={30} />{post.reposted ? <View style={s.repostCheck}><Check color="#fff" size={9} strokeWidth={4} /></View> : null}</View>} />
          <RailButton label={labels.share} onPress={onShare} icon={<Send color="#fff" size={29} />} />
          <RailButton label={post.saved ? labels.unsave : labels.save} onPress={onSave} icon={<Bookmark color="#fff" fill={post.saved ? "#fff" : "transparent"} size={29} />} />
          <RailButton label={muted ? labels.unmute : labels.mute} onPress={() => onMutedChange(!muted)} icon={muted ? <VolumeX color="#fff" size={27} /> : <Volume2 color="#fff" size={27} />} />
          {showOptions ? <RailButton label="Post options" onPress={onMore} icon={<MoreHorizontal color="#fff" size={29} />} /> : null}
        </View>
      </View>
    </View>
  </View>;
});

function ActiveVideo({ uri, storagePath, muted, paused, interactionDisabled, labels, onFinished, onReplay }: { uri: string; storagePath?: string; muted: boolean; paused: boolean; interactionDisabled: boolean; labels: Labels; onFinished: () => void; onReplay: () => void }) {
  const [error, setError] = useState<string | null>(uri ? null : labels.playbackError);
  const [progress, setProgress] = useState(0);
  const [ended, setEnded] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const userPausedRef = useRef(false);
  const [appActive, setAppActive] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const [tapFeedback, setTapFeedback] = useState<"play" | "pause" | null>(null);
  const mountedRef = useRef(true);
  const playbackGate = useRef(new ReelPlaybackGate()).current;
  playbackGate.update(appActive, paused, interactionDisabled);
  const finishNotified = useRef(false);
  const retryPending = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const source = useRef(uri || null).current;
  const player = useVideoPlayer(source, (instance) => { instance.loop = false; instance.muted = muted; instance.staysActiveInBackground = false; instance.timeUpdateEventInterval = 0.2; });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const safely = useCallback((action: () => void) => { if (!mountedRef.current) return; try { action(); } catch { /* The native player may already be releasing during a close or page change. */ } }, []);
  const showFeedback = useCallback((value: "play" | "pause") => { if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current); setTapFeedback(value); feedbackTimerRef.current = setTimeout(() => { if (mountedRef.current) setTapFeedback(null); }, 650); }, []);
  useEventListener(player, "timeUpdate", ({ currentTime }) => { if (!mountedRef.current) return; safely(() => setProgress(player.duration > 0 ? Math.min(1, currentTime / player.duration) : 0)); });
  useEventListener(player, "statusChange", ({ status: next }) => { if (mountedRef.current) setError(next === "error" ? labels.playbackError : null); });
  useEventListener(player, "playToEnd", () => { if (!mountedRef.current) return; setEnded(true); userPausedRef.current = true; setUserPaused(true); setProgress(1); });
  useEffect(() => { if (ended && appActive && !paused && !interactionDisabled && !finishNotified.current) { finishNotified.current = true; onFinished(); } }, [appActive, ended, interactionDisabled, onFinished, paused]);
  useEffect(() => { safely(() => { player.muted = muted; }); }, [muted, player, safely]);
  useEffect(() => { const shouldPlay = playbackGate.canPlay && !userPaused && !ended && !error; safely(() => { if (shouldPlay) player.play(); else player.pause(); }); }, [appActive, ended, error, paused, player, safely, userPaused, status, interactionDisabled, playbackGate]);
  useEffect(() => { const subscription = AppState.addEventListener("change", (state) => { playbackGate.updateAppActive(state === "active"); setAppActive(state === "active"); }); return () => subscription.remove(); }, [playbackGate]);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current); }; }, []);
  const replay = () => { if (!playbackGate.canPlay) return; finishNotified.current = false; setEnded(false); setError(null); setProgress(0); userPausedRef.current = false; setUserPaused(false); onReplay(); safely(() => { player.currentTime = 0; player.play(); }); showFeedback("play"); };
  const retry = async () => {
    if (retryPending.current) return;
    retryPending.current = true; setRetrying(true);
    setError(null);
    try {
      const fresh = storagePath ? await getCommunityMediaSignedUrl(storagePath) : uri;
      if (!fresh) throw new Error("Missing video");
      if (!mountedRef.current) return;
      await player.replaceAsync(fresh);
      if (!mountedRef.current) return;
      finishNotified.current = false; setEnded(false); setProgress(0); userPausedRef.current = false; setUserPaused(false);
      safely(() => { player.muted = muted; if (playbackGate.canPlay) player.play(); else player.pause(); });
    } catch { if (mountedRef.current) setError(labels.playbackError); }
    finally { retryPending.current = false; if (mountedRef.current) setRetrying(false); }
  };
  const togglePlayback = () => {
    if (!playbackGate.canPlay || error || retryPending.current) return;
    if (ended) { replay(); return; }
    const nextPaused = !userPausedRef.current;
    userPausedRef.current = nextPaused;
    setUserPaused(nextPaused);
    safely(() => { if (nextPaused) player.pause(); else player.play(); });
    showFeedback(nextPaused ? "pause" : "play");
  };
  return <View style={StyleSheet.absoluteFill}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <VideoView pointerEvents="none" player={player} style={StyleSheet.absoluteFill} nativeControls={false} contentFit="cover" surfaceType="textureView" />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? labels.pause : labels.play} accessibilityState={{ disabled: paused || interactionDisabled }} disabled={paused || interactionDisabled} onPress={togglePlayback} style={[StyleSheet.absoluteFill, { zIndex: 1 }]} />
    {status === "loading" || retrying ? <View style={s.state}><ActivityIndicator color="#fff" size="large" /><Text style={s.stateText}>{labels.loading}</Text></View> : null}
    {error ? <View style={s.state}><Text style={s.errorText}>{error}</Text><Pressable accessibilityRole="button" accessibilityLabel={labels.retry} onPress={() => void retry()} style={s.retry}><RefreshCw color="#fff" size={18} /><Text style={s.retryText}>{labels.retry}</Text></Pressable></View> : null}
    {tapFeedback ? <View pointerEvents="none" style={s.centerFeedback}>{tapFeedback === "play" ? <Play color="#fff" fill="#fff" size={32} /> : <View style={s.pauseGlyph}><View style={s.pauseBar} /><View style={s.pauseBar} /></View>}</View> : null}
    {!tapFeedback && userPaused && !ended && !error && !paused ? <Pressable accessibilityRole="button" accessibilityLabel={labels.play} onPress={togglePlayback} style={s.centerControl}><Play color="#fff" fill="#fff" size={32}/></Pressable> : null}
    {!tapFeedback && ended && !error ? <Pressable accessibilityRole="button" accessibilityLabel={labels.replay} onPress={replay} style={s.centerControl}><RefreshCw color="#fff" size={32} /></Pressable> : null}
    <View style={s.progressTrack}><View style={[s.progressFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
  </View>;
}

function RailButton({ label, onPress, icon, count, selected }: { label: string; onPress: () => void; icon: React.ReactNode; count?: number; selected?: boolean }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={s.railButton}>{icon}{count != null ? <Text style={s.railCount}>{compact(count)}</Text> : null}</Pressable>; }
function ExpandableCaption({ text, moreLabel }: { text: string; moreLabel: string }) { const [expanded, setExpanded] = useState(false); const long = text.length > 110; return <Pressable onPress={() => long && setExpanded((value) => !value)}><Text numberOfLines={long && !expanded ? 2 : undefined} style={s.caption}>{text}{long && !expanded ? `  ${moreLabel}` : ""}</Text></Pressable>; }
function compact(value: number) { return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1).replace(".0", "")}M` : value >= 1_000 ? `${(value / 1_000).toFixed(1).replace(".0", "")}K` : String(value); }

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050507" }, page: { width: "100%", backgroundColor: "#050507" }, close: { position: "absolute", zIndex: 20, top: 50, left: 18, width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.48)" }, overlay: { zIndex: 3, position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "flex-end", paddingHorizontal: 16 }, bottomRow: { flexDirection: "row", alignItems: "flex-end" }, details: { flex: 1, paddingRight: 12 }, repostAttribution: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 9 }, repostAttributionText: { color: "#fff", fontSize: 12, fontWeight: "800", textShadowColor: "#000", textShadowRadius: 4 }, authorRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }, authorIdentity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }, follow: { borderWidth: 1, borderColor: "#fff", borderRadius: 9, paddingHorizontal: 12, minHeight: 34, justifyContent: "center" }, following: { backgroundColor: "rgba(255,255,255,0.18)" }, followText: { color: "#fff", fontSize: 12, fontWeight: "900" }, avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: "#fff" }, avatarFallback: { alignItems: "center", justifyContent: "center", backgroundColor: "#6D35DF" }, avatarText: { color: "#fff", fontSize: 17, fontWeight: "900" }, author: { color: "#fff", fontSize: 15, fontWeight: "900" }, handle: { color: "rgba(255,255,255,0.78)", fontSize: 12, marginTop: 2 }, caption: { color: "#fff", fontSize: 14, lineHeight: 20, textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 4 }, rail: { width: 56, alignItems: "center", gap: 18, paddingBottom: 2 }, railButton: { minWidth: 50, minHeight: 46, alignItems: "center", justifyContent: "center" }, repostCheck: { position: "absolute", right: -5, bottom: -4, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#0C8A78", borderWidth: 1.5, borderColor: "#050507" }, railCount: { color: "#fff", fontSize: 12, fontWeight: "800", marginTop: 3, textShadowColor: "#000", textShadowRadius: 4 }, state: { zIndex: 2, position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", gap: 13, paddingHorizontal: 32, backgroundColor: "rgba(0,0,0,0.5)" }, stateText: { color: "#fff", fontSize: 13, fontWeight: "700" }, errorText: { color: "#fff", textAlign: "center", fontSize: 14, lineHeight: 20 }, retry: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, minHeight: 44, borderRadius: 22, backgroundColor: "#6D35DF" }, retryText: { color: "#fff", fontWeight: "800" }, centerFeedback: { zIndex: 2, position: "absolute", alignSelf: "center", top: "46%", width: 66, height: 66, borderRadius: 33, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)" }, pauseGlyph: { flexDirection: "row", gap: 7 }, pauseBar: { width: 7, height: 30, borderRadius: 2, backgroundColor: "#fff" }, centerControl: { zIndex: 2, position: "absolute", alignSelf: "center", top: "46%", width: 66, height: 66, borderRadius: 33, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)" }, progressTrack: { position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: "rgba(255,255,255,0.28)" }, progressFill: { height: "100%", backgroundColor: "#fff" }, caughtUp: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.5)" }, caughtUpTitle: { color: "#fff", fontWeight: "900", fontSize: 14 }, caughtUpText: { color: "rgba(255,255,255,0.8)", marginTop: 3, fontSize: 11 }
});
