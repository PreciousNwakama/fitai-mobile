import { Camera, Plus } from "lucide-react-native";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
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

export function StoriesRail({ stories, currentUser, onCreate, onOpen }: { stories: HubStory[]; currentUser: CurrentUser; onCreate: () => void; onOpen: (group: StoryGroup) => void }) {
  const groups = groupStories(stories.filter((story) => Date.now() - story.createdAt < 24 * 60 * 60 * 1000));
  const ownGroup = groups.find((group) => group.userId === currentUser.id);
  const otherGroups = groups.filter((group) => group.userId !== currentUser.id);

  return <Animated.View entering={FadeInDown.delay(80).duration(450)} style={styles.storiesSection}>
    <View style={styles.storiesHeader}><View><Text style={styles.storiesTitle}>Stories</Text><Text style={styles.storiesSubtitle}>Share a moment with your community</Text></View><Camera color={colors.primary} size={19} strokeWidth={2.2} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRail}>
      <View style={styles.storyItem}>
        <View style={styles.storyBubble}>
          <Pressable accessibilityRole="button" accessibilityLabel={ownGroup ? "View your story" : "Add to your story"} onPress={ownGroup ? () => onOpen(ownGroup) : onCreate} style={({ pressed }) => [styles.storyRing, ownGroup ? (ownGroup.stories.some((story) => !story.viewed) ? styles.storyRingUnseen : styles.storyRingViewed) : styles.storyRingOwn, pressed && styles.pressed]}><Avatar avatar={currentUser.avatar} name={currentUser.name} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Add to your story" onPress={onCreate} style={({ pressed }) => [styles.storyPlus, pressed && styles.pressed]}><Plus color="#fff" size={14} strokeWidth={2.8} /></Pressable>
        </View>
        <Text numberOfLines={1} style={styles.storyName}>Your story</Text>
      </View>
      {otherGroups.map((group) => <Pressable key={group.userId} accessibilityRole="button" accessibilityLabel={`View ${group.userName}'s story`} onPress={() => onOpen(group)} style={({ pressed }) => [styles.storyItem, pressed && styles.pressed]}><View style={[styles.storyRing, group.stories.some((story) => !story.viewed) ? styles.storyRingUnseen : styles.storyRingViewed]}><Avatar avatar={group.avatar} name={group.userName} /><View style={styles.storyCountBadge}><Text style={styles.storyCountText}>{group.stories.length}</Text></View></View><Text numberOfLines={1} style={styles.storyName}>{group.userName}</Text></Pressable>)}
    </ScrollView>
  </Animated.View>;
}
