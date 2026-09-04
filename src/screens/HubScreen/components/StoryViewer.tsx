import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, ChevronRight, Maximize2, Play, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Image, Modal, PanResponder, Pressable, Text, View } from "react-native";
import type { StoryGroup } from "./StoriesRail";
import { colors, styles } from "../styles";

type StoryViewerProps = {
  groups: StoryGroup[];
  initialGroupIndex: number;
  onClose: () => void;
  onViewed: (storyId: string) => void;
  onProfile?: (userId: string) => void;
};

export function StoryViewer({ groups, initialGroupIndex, onClose, onViewed, onProfile }: StoryViewerProps) {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const group = groups[groupIndex] ?? null;
  const story = group?.stories[storyIndex] ?? null;

  useEffect(() => {
    setGroupIndex(initialGroupIndex);
    setStoryIndex(0);
  }, [initialGroupIndex]);

  useEffect(() => {
    if (story) onViewed(story.id);
  }, [onViewed, story]);

  const goBack = () => {
    if (!group) return;
    if (storyIndex > 0) {
      setStoryIndex((value) => value - 1);
      return;
    }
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
    if (storyIndex < group.stories.length - 1) {
      setStoryIndex((value) => value + 1);
      return;
    }
    if (groupIndex < groups.length - 1) {
      setGroupIndex((value) => value + 1);
      setStoryIndex(0);
      return;
    }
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
      // Right advances and left goes back, matching the story rail affordance.
      if (gesture.dx > 45) goForward();
      else goBack();
    }
  }), [groupIndex, storyIndex, group?.stories.length, groups.length]);

  if (!group || !story) return null;

  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.storyViewer}>
      <View style={styles.storyProgressRow}>{group.stories.map((item, itemIndex) => <View key={item.id} style={styles.storyProgressTrack}><View style={[styles.storyProgressFill, itemIndex <= storyIndex && styles.storyProgressFillActive]} /></View>)}</View>
      <View style={styles.storyViewerHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${group.userName} profile`} onPress={() => onProfile?.(group.userId)} style={styles.storyViewerIdentity}>
          <View style={styles.storyViewerAvatar}>{group.avatar ? <Image source={{ uri: group.avatar }} style={styles.storyViewerAvatarImage} /> : <Text style={styles.storyViewerAvatarText}>{group.userName.slice(0, 1)}</Text>}</View>
          <View><Text style={styles.storyViewerName}>{group.userName}</Text><Text style={styles.storyViewerTime}>FitAI story · {formatStoryAge(story.createdAt)}</Text></View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Close story" onPress={onClose} style={({ pressed }) => [styles.storyViewerClose, pressed && styles.pressed]}><X color="#fff" size={22} /></Pressable>
      </View>
      <View {...panResponder.panHandlers} style={styles.storyViewerMedia}>
        {story.mediaType === "image" ? <Image source={{ uri: story.uri }} style={styles.storyViewerImage} resizeMode="cover" /> : <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyViewerImage}><View style={styles.storyVideoPlaceholder}><View style={styles.storyVideoPlay}><Play color={colors.primary} size={24} fill={colors.primary} /></View><Text style={styles.storyVideoTitle}>Video story</Text><Text style={styles.storyVideoSubtitle}>Playback will be connected when media services are enabled.</Text><Maximize2 color="rgba(255,255,255,0.8)" size={18} /></View></LinearGradient>}
        <Pressable accessibilityRole="button" accessibilityLabel="Previous story" onPress={goBack} style={styles.storyTapLeft}><ChevronLeft color="transparent" size={24} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next story" onPress={goForward} style={styles.storyTapRight}><ChevronRight color="transparent" size={24} /></Pressable>
      </View>
      {story.caption ? <View style={styles.storyCaption}><Text style={styles.storyCaptionText}>{story.caption}</Text></View> : null}
    </View>
  </Modal>;
}

function formatStoryAge(createdAt: number) {
  const minutes = Math.max(1, Math.floor((Date.now() - createdAt) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}
