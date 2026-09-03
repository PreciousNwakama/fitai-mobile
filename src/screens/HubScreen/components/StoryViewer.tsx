import { ChevronLeft, ChevronRight, Maximize2, Play, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { StoryGroup } from "./StoriesRail";
import { colors, styles } from "../styles";

export function StoryViewer({ group, onClose, onViewed }: { group: StoryGroup | null; onClose: () => void; onViewed: (storyId: string) => void }) {
  const [index, setIndex] = useState(0);
  const story = group?.stories[index] ?? null;

  useEffect(() => { setIndex(0); }, [group?.userId]);
  useEffect(() => { if (story) onViewed(story.id); }, [onViewed, story]);
  useEffect(() => {
    if (!story || story.mediaType !== "image") return;
    const timer = setTimeout(() => { if (index >= (group?.stories.length ?? 1) - 1) onClose(); else setIndex((value) => value + 1); }, 5000);
    return () => clearTimeout(timer);
  }, [group?.stories.length, index, onClose, story]);

  if (!group || !story) return null;
  const goBack = () => index > 0 ? setIndex((value) => value - 1) : onClose();
  const goForward = () => index < group.stories.length - 1 ? setIndex((value) => value + 1) : onClose();

  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.storyViewer}>
      <View style={styles.storyProgressRow}>{group.stories.map((item, itemIndex) => <View key={item.id} style={styles.storyProgressTrack}><View style={[styles.storyProgressFill, itemIndex <= index && styles.storyProgressFillActive]} /></View>)}</View>
      <View style={styles.storyViewerHeader}><View style={styles.storyViewerIdentity}><View style={styles.storyViewerAvatar}>{group.avatar ? <Image source={{ uri: group.avatar }} style={styles.storyViewerAvatarImage} /> : <Text style={styles.storyViewerAvatarText}>{group.userName.slice(0, 1)}</Text>}</View><View><Text style={styles.storyViewerName}>{group.userName}</Text><Text style={styles.storyViewerTime}>FitAI story · {formatStoryAge(story.createdAt)}</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel="Close story" onPress={onClose} style={styles.storyViewerClose}><X color="#fff" size={22} /></Pressable></View>
      <View style={styles.storyViewerMedia}>{story.mediaType === "image" ? <Image source={{ uri: story.uri }} style={styles.storyViewerImage} resizeMode="cover" /> : <LinearGradient colors={["#211742", "#7A4CE0", "#EF8752"]} style={styles.storyViewerImage}><View style={styles.storyVideoPlaceholder}><View style={styles.storyVideoPlay}><Play color={colors.primary} size={24} fill={colors.primary} /></View><Text style={styles.storyVideoTitle}>Video story</Text><Text style={styles.storyVideoSubtitle}>Playback will be connected when media services are enabled.</Text><Maximize2 color="rgba(255,255,255,0.8)" size={18} /></View></LinearGradient>}
        <Pressable accessibilityRole="button" accessibilityLabel="Previous story" onPress={goBack} style={styles.storyTapLeft}><ChevronLeft color="transparent" size={24} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Next story" onPress={goForward} style={styles.storyTapRight}><ChevronRight color="transparent" size={24} /></Pressable>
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
