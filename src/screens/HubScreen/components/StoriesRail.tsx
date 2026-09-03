import { MoreHorizontal, Plus } from "lucide-react-native";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { HubStory } from "../hooks/useHubData";
import { colors, styles } from "../styles";

export type StoryGroup = {
  userId: string;
  userName: string;
  avatar?: string;
  stories: HubStory[];
};

type CurrentUser = { id: string; name: string; avatar?: string };

function groupStories(stories: HubStory[]) {
  const grouped = new Map<string, StoryGroup>();
  stories.forEach((story) => {
    const existing = grouped.get(story.userId);
    if (existing) existing.stories.push(story);
    else grouped.set(story.userId, { userId: story.userId, userName: story.userName, avatar: story.avatar, stories: [story] });
  });
  return Array.from(grouped.values()).map((group) => ({ ...group, stories: group.stories.sort((a, b) => a.createdAt - b.createdAt) }));
}

function Avatar({ avatar, name, size = 62 }: { avatar?: string; name: string; size?: number }) {
  return avatar ? <Image source={{ uri: avatar }} style={[styles.storyAvatar, { width: size, height: size, borderRadius: size / 2 }]} /> : <View style={[styles.storyAvatar, styles.storyAvatarFallback, { width: size, height: size, borderRadius: size / 2 }]}><Text style={styles.storyAvatarInitial}>{name.slice(0, 1).toUpperCase()}</Text></View>;
}

function StoryRing({ avatar, name, status }: { avatar?: string; name: string; status: "own" | "unseen" | "viewed" }) {
  if (status === "unseen") return <LinearGradient colors={[colors.primary, colors.orange]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.storyRingGradient}><Avatar avatar={avatar} name={name} /></LinearGradient>;
  return <View style={[styles.storyRing, status === "own" ? styles.storyRingOwn : styles.storyRingViewed]}><Avatar avatar={avatar} name={name} /></View>;
}

export function StoriesRail({ stories, currentUser, onCreateMenu, onCreateStory, onMore, onOpen }: { stories: HubStory[]; currentUser: CurrentUser; onCreateMenu: () => void; onCreateStory: () => void; onMore: () => void; onOpen: (group: StoryGroup, groups: StoryGroup[]) => void }) {
  const groups = groupStories(stories.filter((story) => Date.now() - story.createdAt < 24 * 60 * 60 * 1000));
  const ownGroup = groups.find((group) => group.userId === currentUser.id);
  const otherGroups = groups.filter((group) => group.userId !== currentUser.id);
  const allGroups = ownGroup ? [ownGroup, ...otherGroups] : otherGroups;

  return <Animated.View entering={FadeInDown.delay(80).duration(450)} style={styles.storiesSection}>
    <View style={styles.storiesHeader}><Text style={styles.storiesSubtitle}>Share a moment with your community</Text><View style={{ flexDirection: "row", gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="Create" onPress={onCreateMenu} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><Plus color={colors.primary} size={21} strokeWidth={2.5} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Saved and highlighted posts" onPress={onMore} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><MoreHorizontal color={colors.text} size={21} strokeWidth={2.5} /></Pressable></View></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRail}>
      <View style={styles.storyItem}>
        <View style={styles.storyBubble}>
          <Pressable accessibilityRole="button" accessibilityLabel={ownGroup ? "View your story" : "Add to your story"} onPress={ownGroup ? () => onOpen(ownGroup, allGroups) : onCreateStory} style={({ pressed }) => [pressed && styles.pressed]}><StoryRing avatar={currentUser.avatar} name={currentUser.name} status={ownGroup ? (ownGroup.stories.some((story) => !story.viewed) ? "unseen" : "viewed") : "own"} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Add to your story" onPress={onCreateStory} style={({ pressed }) => [styles.storyPlus, pressed && styles.pressed]}><Plus color="#fff" size={14} strokeWidth={2.8} /></Pressable>
        </View>
        <Text numberOfLines={1} style={styles.storyName}>Your story</Text>
      </View>
      {otherGroups.map((group) => <Pressable key={group.userId} accessibilityRole="button" accessibilityLabel={`View ${group.userName}'s story`} onPress={() => onOpen(group, allGroups)} style={({ pressed }) => [styles.storyItem, pressed && styles.pressed]}><StoryRing avatar={group.avatar} name={group.userName} status={group.stories.some((story) => !story.viewed) ? "unseen" : "viewed"} /><Text numberOfLines={1} style={styles.storyName}>{group.userName}</Text></Pressable>)}
    </ScrollView>
  </Animated.View>;
}
