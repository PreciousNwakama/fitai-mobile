import { useEvent, useEventListener } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { ChevronLeft, ChevronRight, Pause, Play, RefreshCw, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Image, Modal, PanResponder, Pressable, Text, View } from "react-native";
import type { StoryGroup } from "./StoriesRail";
import { styles } from "../styles";
import { getCommunityMediaSignedUrl } from "../../../data/community";

type StoryViewerProps = { groups: StoryGroup[]; initialGroupIndex: number; onClose: () => void; onViewed: (storyId: string) => void; onProfile?: (userId: string) => void; onPost?: (postId: string) => void };

export function StoryViewer({ groups, initialGroupIndex, onClose, onViewed, onProfile, onPost }: StoryViewerProps) {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const group = groups[groupIndex] ?? null;
  const story = group?.stories[storyIndex] ?? null;
  const [mediaUri, setMediaUri] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => { setGroupIndex(initialGroupIndex); setStoryIndex(0); }, [initialGroupIndex]);
  useEffect(() => { if (story) onViewed(story.id); }, [onViewed, story]);
  useEffect(() => {
    let active = true;
    if (!story) return;
    setMediaUri(story.mediaStoragePath ? "" : story.uri);
    setImageError(null);
    if (!story.mediaStoragePath) return;
    setImageLoading(true);
    void getCommunityMediaSignedUrl(story.mediaStoragePath)
      .then((uri) => { if (active) { setImageError(null); setMediaUri(uri); } })
      .catch((error) => { if (active) setImageError(error instanceof Error ? error.message : "Story image could not be opened."); })
      .finally(() => { if (active) setImageLoading(false); });
    return () => { active = false; };
  }, [story?.id, story?.mediaStoragePath, story?.uri]);

  const goBack = () => {
    if (!group) return;
    if (storyIndex > 0) return setStoryIndex((value) => value - 1);
    if (groupIndex > 0) {
      const previousGroup = groups[groupIndex - 1];
      setGroupIndex((value) => value - 1);
      setStoryIndex(Math.max(0, previousGroup.stories.length - 1));
      return;
    }
    onClose();
  };

  const goForward = () => {
    if (!group) return;
    if (storyIndex < group.stories.length - 1) return setStoryIndex((value) => value + 1);
    if (groupIndex < groups.length - 1) { setGroupIndex((value) => value + 1); setStoryIndex(0); return; }
    onClose();
  };

  useEffect(() => {
    if (!story || story.mediaType !== "image") return;
    const timer = setTimeout(goForward, 5000);
    return () => clearTimeout(timer);
  }, [groupIndex, storyIndex, story?.id]);

  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) < 45) return;
      if (gesture.dx > 45) goForward(); else goBack();
    }
  }), [groupIndex, storyIndex, group?.stories.length, groups.length]);

  if (!group || !story) return null;
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.storyViewer}>
      <View style={styles.storyProgressRow}>{group.stories.map((item, itemIndex) => <View key={item.id} style={styles.storyProgressTrack}><View style={[styles.storyProgressFill, itemIndex <= storyIndex && styles.storyProgressFillActive]} /></View>)}</View>
      <View style={styles.storyViewerHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${group.userName} profile`} onPress={() => onProfile?.(group.userId)} style={styles.storyViewerIdentity}>
          <View style={styles.storyViewerAvatar}>{group.avatar ? <Image source={{ uri: group.avatar }} style={styles.storyViewerAvatarImage} /> : <Text style={styles.storyViewerAvatarText}>{group.userName.slice(0, 1)}</Text>}</View>
          <View><Text style={styles.storyViewerName}>{group.userName}</Text><Text style={styles.storyViewerTime}>Peefit story · {formatStoryAge(story.createdAt)}</Text></View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Close story" onPress={onClose} style={({ pressed }) => [styles.storyViewerClose, pressed && styles.pressed]}><X color="#fff" size={22} /></Pressable>
      </View>
      <View {...panResponder.panHandlers} style={styles.storyViewerMedia}>
        {story.mediaType === "image" ? <>{mediaUri ? <Image source={{ uri: mediaUri }} style={styles.storyViewerImage} resizeMode="contain" onLoadStart={() => setImageLoading(true)} onLoadEnd={() => setImageLoading(false)} onError={() => { setImageLoading(false); setImageError("Story image could not be opened."); }} /> : null}{imageLoading ? <View style={styles.storyVideoState}><ActivityIndicator color="#fff" size="large" /><Text style={styles.storyVideoStatusText}>Loading story...</Text></View> : null}{imageError ? <View style={styles.storyVideoState}><Text style={styles.storyVideoError}>{imageError}</Text><Pressable accessibilityRole="button" onPress={() => { if (!story.mediaStoragePath) return; setImageError(null); setImageLoading(true); void getCommunityMediaSignedUrl(story.mediaStoragePath).then((uri) => { setImageError(null); setMediaUri(uri); }).catch(() => setImageError("Story image could not be opened.")).finally(() => setImageLoading(false)); }} style={styles.storyVideoRetry}><RefreshCw color="#fff" size={17} /><Text style={styles.storyVideoRetryText}>Retry</Text></Pressable></View> : null}</> : mediaUri ? <VideoStoryPlayer key={`${story.id}:${mediaUri}`} uri={mediaUri} onFinished={goForward} /> : <View style={styles.storyVideoState}><ActivityIndicator color="#fff" size="large" /><Text style={styles.storyVideoStatusText}>Loading story...</Text></View>}
        <Pressable accessibilityRole="button" accessibilityLabel="Previous story" onPress={goBack} style={styles.storyTapLeft}><ChevronLeft color="transparent" size={24} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next story" onPress={goForward} style={styles.storyTapRight}><ChevronRight color="transparent" size={24} /></Pressable>
      </View>
      {story.sharedPost ? <Pressable accessibilityRole="button" accessibilityLabel="View shared post" onPress={() => onPost?.(story.sharedPost!.id)} style={[styles.storyCaption, { bottom: 70, alignSelf: "center", borderRadius: 18 }]}><Text style={styles.storyCaptionText}>{story.sharedPost.author} · View post</Text></Pressable> : null}
      {story.caption ? <View style={styles.storyCaption}><Text style={styles.storyCaptionText}>{story.caption}</Text></View> : null}
    </View>
  </Modal>;
}

function VideoStoryPlayer({ uri, onFinished }: { uri: string; onFinished: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.muted = false;
    instance.staysActiveInBackground = false;
    instance.timeUpdateEventInterval = 0.25;
    instance.play();
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { muted } = useEvent(player, "mutedChange", { muted: player.muted });
  const { status } = useEvent(player, "statusChange", { status: player.status });

  useEventListener(player, "timeUpdate", ({ currentTime }) => setProgress(player.duration > 0 ? Math.min(1, currentTime / player.duration) : 0));
  useEventListener(player, "playToEnd", onFinished);
  useEventListener(player, "statusChange", ({ status: nextStatus, error: nextError }) => setError(nextStatus === "error" ? nextError?.message ?? "This story could not be played." : null));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => { if (nextState !== "active") player.pause(); });
    return () => { subscription.remove(); player.pause(); };
  }, [player]);

  const retry = () => { setError(null); setProgress(0); player.replace(uri); player.play(); };
  return <View style={styles.storyVideoContainer}>
    <VideoView player={player} style={styles.storyViewerImage} nativeControls={false} contentFit="contain" />
    {status === "loading" ? <View style={styles.storyVideoState}><ActivityIndicator color="#fff" size="large" /><Text style={styles.storyVideoStatusText}>Loading story…</Text></View> : null}
    {error ? <View style={styles.storyVideoState}><Text style={styles.storyVideoError}>{error}</Text><Pressable accessibilityRole="button" onPress={retry} style={styles.storyVideoRetry}><RefreshCw color="#fff" size={17} /><Text style={styles.storyVideoRetryText}>Retry</Text></Pressable></View> : null}
    {!error && status === "readyToPlay" ? <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? "Pause video" : "Play video"} onPress={() => isPlaying ? player.pause() : player.play()} style={styles.storyVideoCenterControl}>{isPlaying ? <Pause color="#fff" fill="#fff" size={25} /> : <Play color="#fff" fill="#fff" size={25} />}</Pressable> : null}
    {!error ? <Pressable accessibilityRole="button" accessibilityLabel={muted ? "Unmute video" : "Mute video"} onPress={() => { player.muted = !player.muted; }} style={styles.storyVideoMute}>{muted ? <VolumeX color="#fff" size={20} /> : <Volume2 color="#fff" size={20} />}</Pressable> : null}
    <View style={styles.storyVideoProgressTrack}><View style={[styles.storyVideoProgressFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
  </View>;
}

function formatStoryAge(createdAt: number) {
  const minutes = Math.max(1, Math.floor((Date.now() - createdAt) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}
