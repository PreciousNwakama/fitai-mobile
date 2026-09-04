import { BlurView } from "expo-blur";
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, ChevronRight, ChevronUp, CircleUserRound, Dumbbell, Heart, HeartPulse, ImagePlus, MessageCircle, Play, Plus, Radio, Send, Share2, Sparkles, UsersRound, Utensils, Video, X } from "lucide-react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useProfile } from "../../data/profile";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { CommunityPostCard } from "./components/CommunityPostCard";
import { StoriesRail, type StoryGroup } from "./components/StoriesRail";
import { HubCreateSheet, type HubCreateType } from "./components/HubCreateSheet";
import { HubCollectionsSheet } from "./components/HubCollectionsSheet";
import { StoryComposerSheet, type StoryDraft } from "./components/StoryComposerSheet";
import { StoryViewer } from "./components/StoryViewer";
import { AudienceChip, AudiencePickerSheet } from "../../components/privacy/AudiencePickerSheet";
import { usePrivacySettings } from "../../hooks/usePrivacySettings";
import type { AudienceSelection } from "../../data/privacy";
import { useHubData, type HubPost } from "./hooks/useHubData";
import { colors, styles } from "./styles";

type HubTab = "feed" | "chat" | "channels" | "live" | "creators";
const hubTabs: Array<{ id: HubTab; label: string; icon: typeof UsersRound }> = [
  { id: "feed", label: "Feed", icon: UsersRound }, { id: "chat", label: "Chats", icon: MessageCircle }, { id: "channels", label: "Channels", icon: BookOpen }, { id: "live", label: "Live", icon: Radio }, { id: "creators", label: "Creators", icon: Video }
];
const categories = ["All", "Recipes", "Workouts", "Nutrition", "Motivation"];

function PulsingLiveIcon({ color }: { color: string }) {
  const scale = useSharedValue(1);
  useEffect(() => { scale.value = withRepeat(withSequence(withTiming(1.22, { duration: 700 }), withTiming(1, { duration: 700 })), -1, false); return () => { scale.value = 1; }; }, [scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={animated}><Radio color={color} size={14} strokeWidth={2.7} /></Animated.View>;
}

function PressScale({ children, onPress, style, pressableStyle }: { children: ReactNode; onPress?: () => void; style?: any; pressableStyle?: any }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Pressable style={pressableStyle} onPress={onPress} onPressIn={() => { scale.value = withTiming(0.95, { duration: 90 }); }} onPressOut={() => { scale.value = withSpring(1); }}><Animated.View style={[style, animated]}>{children}</Animated.View></Pressable>;
}

export function HubScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const { posts, setPosts, stories, addStory, markStoryViewed, pruneStories, threads, refreshing, refresh, unreadChats, unreadChannels, liveNow } = useHubData();
  const { profile } = useProfile();
  const { settings: privacySettings } = usePrivacySettings(profile.id);
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<HubTab>("feed");
  const [category, setCategory] = useState("All");
  const [composerOpen, setComposerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [postMenu, setPostMenu] = useState<HubPost | null>(null);
  const [commentsPost, setCommentsPost] = useState<HubPost | null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [storyViewer, setStoryViewer] = useState<{ groups: StoryGroup[]; groupIndex: number } | null>(null);
  const filteredPosts = useMemo(() => category === "All" ? posts : posts.filter((post) => post.category === category), [category, posts]);
  const storyUser = { id: profile.id ?? "current-user", name: profile.fullName || "You", avatar: profile.avatarUrl };
  const openAuthorProfile = useCallback((post: HubPost) => {
    const authorId = post.authorId ?? post.id;
    if (authorId === "sarah-fit") navigation.navigate("CreatorProfile", { creatorId: authorId });
    else navigation.navigate("UserProfile", { userId: authorId });
  }, [navigation]);
  useFocusEffect(useCallback(() => { pruneStories(); }, [pruneStories]));
  const handleStoryPost = useCallback((draft: StoryDraft) => {
    addStory({ userId: storyUser.id, userName: storyUser.name, avatar: storyUser.avatar, mediaType: draft.mediaType, uri: draft.uri, caption: draft.caption, audience: draft.audience });
  }, [addStory, storyUser.avatar, storyUser.id, storyUser.name]);
  const openStoryGroup = useCallback((group: StoryGroup, groups: StoryGroup[]) => {
    const groupIndex = groups.findIndex((item) => item.userId === group.userId);
    setStoryViewer({ groups, groupIndex: Math.max(0, groupIndex) });
  }, []);
  const handleCreate = useCallback((type: HubCreateType) => {
    setCreateMenuOpen(false);
    if (type === "story") setStoryComposerOpen(true);
    else if (type === "post") setComposerOpen(true);
    else if (type === "live") navigation.navigate("LiveWorkout", { streamId: "profile-live-preview" });
  }, [navigation]);

  const toggleLike = useCallback((id: string) => setPosts((current) => current.map((post) => post.id === id ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) } : post)), [setPosts]);
  const toggleSave = useCallback((id: string) => setPosts((current) => current.map((post) => post.id === id ? { ...post, saved: !post.saved } : post)), [setPosts]);
  const repost = useCallback((post: HubPost) => setPosts((current) => [{ ...post, id: `${post.id}-repost-${Date.now()}`, authorId: profile.id, authorHandle: profile.handle, author: profile.fullName || "You reposted", avatar: profile.avatarUrl, time: "Just now", likes: 0, comments: 0, liked: false, saved: false }, ...current]), [profile.avatarUrl, profile.fullName, profile.handle, profile.id, setPosts]);

  if (!fontsLoaded) return <View style={styles.safe}><ActivityIndicator color={colors.primary} /></View>;
  return <SafeAreaView style={styles.safe} edges={["top"]}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
      <View style={{ height: 10 }} />
      <StoriesRail stories={stories} currentUser={storyUser} onCreateMenu={() => setCreateMenuOpen(true)} onCreateStory={() => setStoryComposerOpen(true)} onMore={() => setMoreOpen(true)} onOpen={openStoryGroup} />
      <Animated.View entering={FadeInDown.duration(450)} style={styles.tabs}>{hubTabs.map((tab) => { const Icon = tab.icon; const selected = tab.id === activeTab; const badge = tab.id === "chat" ? unreadChats : tab.id === "channels" ? unreadChannels : 0; return <PressScale key={tab.id} pressableStyle={{ flex: 1 }} onPress={() => setActiveTab(tab.id)} style={[styles.tab, selected && styles.tabActive]}>{tab.id === "live" && liveNow ? <PulsingLiveIcon color={selected ? "#fff" : colors.orange} /> : <Icon color={selected ? "#fff" : colors.muted} size={14} />}{badge ? <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{badge > 9 ? "9+" : badge}</Text></View> : null}<Text numberOfLines={1} style={[styles.tabText, selected && styles.tabTextActive]}>{tab.label}</Text></PressScale>; })}</Animated.View>

      {activeTab === "feed" ? <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{categories.map((item) => <PressScale key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}><Text style={[styles.chipText, category === item && styles.chipTextActive]}>{item}</Text></PressScale>)}</ScrollView>
        <Animated.View entering={FadeInUp.delay(220).duration(500)} style={styles.card}><View style={styles.composer}><View style={styles.avatar}><Text style={styles.avatarText}>O</Text></View><TextInput placeholder="Share something with the community…" placeholderTextColor="#8D8796" style={styles.composerInput} onFocus={() => setComposerOpen(true)} /><PressScale onPress={() => setComposerOpen(true)} style={styles.quickAction}><ImagePlus color={colors.primary} size={20} /><Text style={styles.quickActionText}>Photo</Text></PressScale><PressScale onPress={() => setComposerOpen(true)} style={styles.quickAction}><Video color={colors.secondary} size={20} /><Text style={styles.quickActionText}>Video</Text></PressScale></View></Animated.View>
        {filteredPosts.length ? filteredPosts.map((post, index) => <Animated.View key={post.id} entering={FadeInUp.delay(270 + index * 100).duration(500)}><CommunityPostCard post={post} avatarUri={post.avatar ?? (post.author.startsWith("You") ? profile.avatarUrl : undefined)} onLike={() => toggleLike(post.id)} onDoubleTap={() => toggleLike(post.id)} onSave={() => toggleSave(post.id)} onAuthorPress={() => openAuthorProfile(post)} onComments={() => setCommentsPost(post)} onRepost={() => repost(post)} onShare={() => Share.share({ title: post.title, message: `${post.title}\n\n${post.body}` })} /></Animated.View>) : <View style={styles.card}><Text style={styles.sectionTitle}>No posts yet</Text><Text style={styles.sectionSub}>Start the conversation with your community.</Text></View>}
        <View style={styles.endFeed}><View style={styles.endLine} /><Text style={styles.endFeedText}>You’re all caught up</Text><Text style={styles.endFeedSub}>Pull down to refresh the community feed</Text></View>
      </> : null}

      {activeTab === "chat" ? <ChatPanel threads={threads} onOpen={(thread: { id: string; name: string; group?: boolean }) => thread.group ? navigation.navigate("CommunityChat", { channelId: thread.id }) : navigation.navigate("ChatDetail", { threadId: thread.id, recipientName: thread.name })} onAll={() => navigation.navigate("DirectMessages")} /> : null}
      {activeTab === "channels" ? <ChannelsPanel onBrowse={() => navigation.navigate("Channels")} onCreate={() => navigation.navigate("CreateChannel")} onOpen={(id: string) => navigation.navigate("ChannelDetail", { channelId: id })} /> : null}
      {activeTab === "live" ? <LivePanel onWatch={() => navigation.navigate("LiveWorkout", { streamId: "live-hiit-burn" })} onCreator={() => navigation.navigate("CreatorProfile", { creatorId: "sarah-fit" })} /> : null}
      {activeTab === "creators" ? <CreatorsPanel onOpen={() => navigation.navigate("CreatorProfile", { creatorId: "sarah-fit" })} onMessages={() => navigation.navigate("DirectMessages")} /> : null}
    </ScrollView>
    <FloatingNav bottom={Math.max(insets.bottom + 16, 40)} active="Hub" onNavigate={(tab) => { if (tab === "Today") navigation.navigate("Main", { screen: "Today" }); if (tab === "Fuel") navigation.navigate("Main", { screen: "Fuel" }); if (tab === "Move") navigation.navigate("Main", { screen: "Move" }); if (tab === "Me") navigation.navigate("Main", { screen: "Profile" }); }} />
    <PrivacyComposerSheet visible={composerOpen} defaultAudience={privacySettings.defaultPostAudience} onClose={() => setComposerOpen(false)} onPost={({ body, audience }: { body: string; audience: AudienceSelection }) => { const text = body.trim(); if (!text) return; setPosts((current) => [{ id: `post-${Date.now()}`, authorId: profile.id, authorHandle: profile.handle, author: profile.fullName || "You", avatar: profile.avatarUrl, time: "Just now", category: "General", title: "Community update", body: text, likes: 0, comments: 0, audience }, ...current]); setComposerOpen(false); }} />
    <HubCollectionsSheet visible={moreOpen} posts={posts} onClose={() => setMoreOpen(false)} />
    <PostSheet post={postMenu} onClose={() => setPostMenu(null)} onSave={() => { if (postMenu) toggleSave(postMenu.id); setPostMenu(null); }} onCreator={() => { if (postMenu) openAuthorProfile(postMenu); setPostMenu(null); }} />
    <CommentsSheetV2 post={commentsPost} onClose={() => setCommentsPost(null)} />
    <HubCreateSheet visible={createMenuOpen} onClose={() => setCreateMenuOpen(false)} onSelect={handleCreate} />
    <StoryComposerSheet visible={storyComposerOpen} defaultAudience={privacySettings.defaultStoryAudience} onClose={() => setStoryComposerOpen(false)} onPost={handleStoryPost} />
    <StoryViewer groups={storyViewer?.groups ?? []} initialGroupIndex={storyViewer?.groupIndex ?? 0} onClose={() => setStoryViewer(null)} onViewed={markStoryViewed} onProfile={(userId) => { setStoryViewer(null); if (userId === "sarah-fit") navigation.navigate("CreatorProfile", { creatorId: userId }); else navigation.navigate("UserProfile", { userId }); }} />
  </SafeAreaView>;
}

function ChatPanel({ threads, onOpen, onAll }: any) { return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View><Text style={styles.sectionTitle}>Your conversations</Text><Text style={styles.sectionSub}>Keep the momentum going together.</Text></View><Pressable onPress={onAll}><ArrowRight color={colors.primary} size={20} /></Pressable></View>{threads.map((thread: any) => <Pressable key={thread.id} onPress={() => onOpen(thread)} style={styles.thread}><View style={styles.avatar}><Text style={styles.avatarText}>{thread.name.slice(0, 1)}</Text></View><View style={styles.threadText}><Text style={styles.threadName}>{thread.name}</Text><Text style={styles.threadMessage}>{thread.message}</Text></View>{thread.unread ? <View style={styles.unread}><Text style={styles.unreadText}>{thread.unread}</Text></View> : null}<ChevronRight color="#A39CAA" size={17} /></Pressable>)}</Animated.View>; }
function ChannelsPanel({ onBrowse, onCreate, onOpen }: any) { const channels = [{ id: "strength", name: "Strength Starters", desc: "Form checks · 4.2k members", icon: Dumbbell }, { id: "meal-prep", name: "Meal Prep Circle", desc: "Recipes · 2.8k members", icon: HeartPulse }, { id: "mindful", name: "Mindful Momentum", desc: "Recovery · 1.6k members", icon: Sparkles }]; return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View><Text style={styles.sectionTitle}>FitAI channels</Text><Text style={styles.sectionSub}>Find your people and your pace.</Text></View><BookOpen color={colors.secondary} size={23} /></View><View style={styles.statRow}><View style={styles.stat}><Text style={styles.statValue}>38</Text><Text style={styles.statLabel}>joined</Text></View><View style={styles.stat}><Text style={[styles.statValue, { color: colors.secondary }]}>12</Text><Text style={styles.statLabel}>trending</Text></View></View>{channels.map(({ id, name, desc, icon: Icon }) => <Pressable key={id} onPress={() => onOpen(id)} style={styles.channelRow}><View style={styles.channelIcon}><Icon color={colors.secondary} size={19} /></View><View style={styles.channelMeta}><Text style={styles.channelName}>{name}</Text><Text style={styles.channelDesc}>{desc}</Text></View><Text style={styles.smallButtonText}>Open</Text><ChevronRight color="#A39CAA" size={16} /></Pressable>)}<View style={{ flexDirection: "row", gap: 9, marginTop: 12 }}><PressScale onPress={onCreate} style={[styles.smallButton, { flex: 1, alignItems: "center" }]}><Text style={styles.smallButtonText}>Create channel</Text></PressScale><PressScale onPress={onBrowse} style={[styles.smallButton, { flex: 1, alignItems: "center", backgroundColor: "#E8F7F3" }]}><Text style={[styles.smallButtonText, { color: colors.secondary }]}>Browse all</Text></PressScale></View></Animated.View>; }
function LivePanel({ onWatch, onCreator }: any) { return <Animated.View entering={FadeInUp.duration(500)} style={[styles.card, { backgroundColor: "#FFF7F2" }]}><Text style={styles.sectionTitle}>Live workouts</Text><Text style={styles.sectionSub}>Jump into a session or meet the coach after class.</Text><View style={{ marginTop: 14, backgroundColor: "#FFE6D8", borderRadius: 18, padding: 15 }}><View style={styles.row}><Radio color="#EF4444" size={22} /><Text style={[styles.author, { flex: 1, marginLeft: 8 }]}>Sarah's HIIT Class</Text><Text style={styles.category}>LIVE</Text></View><Text style={styles.postBody}>Low-impact options · 30 minutes · all levels</Text><View style={{ flexDirection: "row", gap: 9, marginTop: 13 }}><PressScale onPress={onWatch} style={[styles.smallButton, { backgroundColor: colors.orange }]}><Text style={[styles.smallButtonText, { color: "#fff" }]}>Watch now</Text></PressScale><PressScale onPress={onCreator} style={styles.smallButton}><Text style={styles.smallButtonText}>Meet Sarah</Text></PressScale></View></View></Animated.View>; }
function CreatorsPanel({ onOpen, onMessages }: any) { return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View><Text style={styles.sectionTitle}>Featured creators</Text><Text style={styles.sectionSub}>Coaches who make showing up easier.</Text></View><UsersRound color={colors.primary} size={23} /></View>{["Sarah Miller", "Elena Rodriguez", "Marcus Vane"].map((name, i) => <Pressable key={name} onPress={onOpen} style={styles.thread}><View style={[styles.avatar, { backgroundColor: i === 1 ? "#DDF5ED" : "#E8DEFF" }]}><Text style={styles.avatarText}>{name[0]}</Text></View><View style={styles.threadText}><Text style={styles.threadName}>{name}</Text><Text style={styles.threadMessage}>{["HIIT & strength coach", "Mobility & recovery", "Running & endurance"][i]}</Text></View><Text style={styles.smallButtonText}>View</Text><ChevronRight color="#A39CAA" size={17} /></Pressable>)}<PressScale onPress={onMessages} style={[styles.primaryButton, { marginTop: 10 }]}><Text style={styles.primaryButtonText}>Open creator messages</Text></PressScale></Animated.View>; }

function Sheet({ visible, onClose, children, expanded = false, onToggle, sheetStyle }: { visible: boolean; onClose: () => void; children: React.ReactNode; expanded?: boolean; onToggle?: () => void; sheetStyle?: any }) { return <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24} style={styles.overlay}><Pressable style={{ flex: 1 }} onPress={onClose} /><View style={[styles.sheet, sheetStyle]}><View style={styles.grabber} /><View style={styles.row}><View style={{ flex: 1 }} />{onToggle ? <Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Collapse comments" : "Expand comments"} onPress={onToggle} style={styles.sheetExpand}>{expanded ? <ChevronDown color={colors.primary} size={21} strokeWidth={2.6} /> : <ChevronUp color={colors.primary} size={21} strokeWidth={2.6} />}</Pressable> : null}<Pressable accessibilityRole="button" accessibilityLabel="Close drawer" onPress={onClose} style={styles.iconButton}><X color={colors.text} size={20} /></Pressable></View>{children}</View></KeyboardAvoidingView></Modal>; }
function ComposerSheet({ visible, onClose, onPost }: any) { const [body, setBody] = useState(""); const emojis = ["💪", "🔥", "🥗", "🏃", "✨", "🙌"]; return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Create a community post</Text><Text style={styles.sheetText}>Share a small win, useful tip, or encouragement.</Text><TextInput value={body} onChangeText={setBody} multiline placeholder="What's on your mind?" placeholderTextColor="#948D9D" style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]} /><View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginTop: 9 }}><Text style={{ color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 }}>Add feeling</Text>{emojis.map((emoji) => <Pressable key={emoji} onPress={() => setBody((current) => `${current}${current ? " " : ""}${emoji}`)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "#F2EEF7", alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 17 }}>{emoji}</Text></Pressable>)}</View><View style={{ flexDirection: "row", gap: 9, marginTop: 12 }}><PressScale style={[styles.smallButton, { flexDirection: "row", alignItems: "center" }]}><ImagePlus color={colors.primary} size={17} /><Text style={styles.smallButtonText}> Add photo</Text></PressScale><PressScale style={[styles.smallButton, { flexDirection: "row", alignItems: "center" }]}><Video color={colors.secondary} size={17} /><Text style={[styles.smallButtonText, { color: colors.secondary }]}> Add video</Text></PressScale></View><PressScale onPress={() => onPost(body)} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Post to Hub</Text></PressScale></Sheet>; }
function MoreSheet({ visible, onClose, active, onSelect }: any) { return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Hub spaces</Text><Text style={styles.sheetText}>Jump between the parts of your community.</Text>{["Feed", "Motivation", "Saved", "My posts"].map((item) => <Pressable key={item} onPress={() => onSelect(item)} style={styles.sheetRow}><Sparkles color={colors.primary} size={19} /><Text style={styles.sheetRowText}>{item}</Text>{active === "feed" && item === "Feed" ? <Text style={styles.smallButtonText}>Active</Text> : null}<ChevronRight color="#A39CAA" size={17} /></Pressable>)}</Sheet>; }
function PostSheet({ post, onClose, onSave, onCreator }: any) { return <Sheet visible={Boolean(post)} onClose={onClose}><Text style={styles.sheetTitle}>Post actions</Text><Text style={styles.sheetText}>{post?.title}</Text><Pressable onPress={onCreator} style={styles.sheetRow}><UsersRound color={colors.primary} size={20} /><Text style={styles.sheetRowText}>View creator</Text><ChevronRight color="#A39CAA" size={17} /></Pressable><Pressable onPress={onSave} style={styles.sheetRow}><BookOpen color={colors.secondary} size={20} /><Text style={styles.sheetRowText}>{post?.saved ? "Remove saved post" : "Save post"}</Text><ChevronRight color="#A39CAA" size={17} /></Pressable><Pressable onPress={onClose} style={styles.sheetRow}><Share2 color={colors.orange} size={20} /><Text style={styles.sheetRowText}>Share externally</Text><ChevronRight color="#A39CAA" size={17} /></Pressable></Sheet>; }
function CommentsSheet({ post, onClose }: { post: HubPost | null; onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const [comments, setComments] = useState([{ id: "1", name: "Priya", text: "This looks so good!", likes: 8, liked: false }, { id: "2", name: "Noah", text: "Saving this for my next session.", likes: 4, liked: false }]);
  const addComment = () => { if (!draft.trim()) return; setComments((current) => [...current, { id: String(Date.now()), name: "You", text: draft.trim(), likes: 0, liked: false }]); setDraft(""); };
  return <Sheet visible={Boolean(post)} onClose={onClose}><Text style={styles.sheetTitle}>Comments</Text><Text style={styles.sheetText}>{post?.comments ?? 0} people joined the conversation</Text><ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>{comments.map((comment) => <View key={comment.id} style={styles.commentRow}><View style={[styles.avatar, { width: 32, height: 32, borderRadius: 16 }]}><Text style={[styles.avatarText, { fontSize: 12 }]}>{comment.name[0]}</Text></View><View style={{ flex: 1 }}><Text style={styles.commentName}>{comment.name}</Text><Text style={styles.commentBody}>{comment.text}</Text><View style={{ flexDirection: "row", gap: 14, marginTop: 7 }}><Pressable onPress={() => setComments((current) => current.map((item) => item.id === comment.id ? { ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) } : item))} style={styles.commentAction}><Heart color={comment.liked ? "#F87171" : colors.muted} fill={comment.liked ? "#F87171" : "transparent"} size={14} /><Text style={styles.commentActionText}>{comment.likes}</Text></Pressable><Pressable onPress={() => setDraft(`@${comment.name} `)}><Text style={styles.commentActionText}>Reply</Text></Pressable></View></View></View>)}</ScrollView><View style={styles.commentComposer}><TextInput value={draft} onChangeText={setDraft} placeholder="Add a comment…" placeholderTextColor="#948D9D" style={[styles.input, { flex: 1, marginTop: 0, minHeight: 44 }]} /><Pressable onPress={addComment} style={styles.commentSend}><Send color="#fff" size={17} /></Pressable></View></Sheet>;
}
type HubComment = { id: string; name: string; text: string; likes: number; liked: boolean; createdAt?: number; replies: Array<{ id: string; name: string; text: string; createdAt?: number }> };
function CommentsSheetV2({ post, onClose }: { post: HubPost | null; onClose: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const [comments, setComments] = useState<HubComment[]>([
    { id: "1", name: "Priya", text: "This looks so good!", likes: 9, liked: true, replies: [] },
    { id: "2", name: "Noah", text: "Saving this for my next session.", likes: 4, liked: false, replies: [{ id: "2-r1", name: "You", text: "@Noah this sounds great" }] }
  ]);
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    if (editingId) {
      setComments((current) => current.map((comment) => comment.id === editingId ? { ...comment, text } : comment));
      setEditingId(null);
    } else if (replyTo) {
      setComments((current) => current.map((comment) => comment.id === replyTo ? { ...comment, replies: [...comment.replies, { id: String(Date.now()), name: "You", text }] } : comment));
    } else {
      setComments((current) => [...current, { id: String(Date.now()), name: "You", text, likes: 0, liked: false, createdAt: Date.now(), replies: [] }]);
    }
    setDraft(""); setReplyTo(null);
  };
  return <Sheet visible={Boolean(post)} onClose={onClose} expanded={expanded} onToggle={() => setExpanded((value) => !value)} sheetStyle={{ minHeight: expanded ? "84%" : "58%", paddingBottom: 18 }}>
    <Text style={styles.sheetTitle}>Comments</Text>
    <Text style={styles.sheetText}>{post?.comments ?? 0} people joined the conversation</Text>
    <ScrollView style={{ flex: 1, marginTop: 8 }} contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}>
      {comments.map((comment) => { const remaining = comment.createdAt ? Math.max(0, 120 - Math.floor((now - comment.createdAt) / 1000)) : 0; const canEdit = comment.name === "You" && remaining > 0; return <View key={comment.id} style={styles.commentRow}><View style={[styles.avatar, { width: 34, height: 34, borderRadius: 17 }]}><Text style={[styles.avatarText, { fontSize: 12 }]}>{comment.name[0]}</Text></View><View style={{ flex: 1 }}><Text style={styles.commentName}>{comment.name}</Text><Text style={styles.commentBody}>{comment.text}</Text><View style={{ flexDirection: "row", gap: 15, marginTop: 7 }}><Pressable onPress={() => setComments((current) => current.map((item) => item.id === comment.id ? { ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) } : item))} style={styles.commentAction}><Heart color={comment.liked ? "#F87171" : colors.muted} fill={comment.liked ? "#F87171" : "transparent"} size={14} /><Text style={styles.commentActionText}>{comment.likes}</Text></Pressable><Pressable onPress={() => { setReplyTo(comment.id); setEditingId(null); setDraft(`@${comment.name} `); }}><Text style={styles.commentActionText}>Reply</Text></Pressable>{canEdit ? <><Pressable onPress={() => { setEditingId(comment.id); setReplyTo(null); setDraft(comment.text); }}><Text style={styles.commentActionText}>Edit</Text></Pressable><Pressable onPress={() => setComments((current) => current.filter((item) => item.id !== comment.id))}><Text style={[styles.commentActionText, { color: "#F87171" }]}>Delete</Text></Pressable><Text style={styles.commentTimer}>{remaining}s</Text></> : null}</View>{comment.replies.map((reply) => <View key={reply.id} style={styles.replyRow}><View style={styles.replyRail} /><View style={[styles.avatar, { width: 27, height: 27, borderRadius: 14, backgroundColor: "#E8F7F3" }]}><Text style={[styles.avatarText, { fontSize: 10, color: colors.secondary }]}>{reply.name[0]}</Text></View><View style={{ flex: 1 }}><Text style={styles.commentName}>{reply.name}</Text><Text style={styles.commentBody}>{reply.text}</Text></View></View>)}</View></View>; })}
    </ScrollView>
    <View style={styles.commentComposer}><TextInput value={draft} onChangeText={setDraft} placeholder={replyTo ? "Write a reply..." : "Add a comment..."} placeholderTextColor="#948D9D" style={[styles.input, { flex: 1, marginTop: 0, minHeight: 48 }]} returnKeyType="send" blurOnSubmit onSubmitEditing={submit} /><Pressable accessibilityRole="button" accessibilityLabel="Send comment" onPress={submit} style={styles.commentSend}><Send color="#fff" size={17} /></Pressable></View>
  </Sheet>;
}
function GuidanceSheet({ visible, onClose }: any) { return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Share your motivation</Text><Text style={styles.sheetText}>Send a little encouragement to someone in the FitAI community today.</Text><PressScale onPress={onClose} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Got it</Text></PressScale></Sheet>; }
function FloatingNav({ active, onNavigate, bottom }: { active: string; onNavigate: (tab: string) => void; bottom: number }) { const items = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "Hub", icon: "groups" }, { label: "Me", icon: "person-outline" }]; return <BlurView intensity={30} tint="light" style={[styles.bottomNav, { bottom }]}>{items.map((item) => <Pressable key={item.label} accessibilityRole="tab" accessibilityState={{ selected: active === item.label }} onPress={() => onNavigate(item.label)} style={({ pressed }) => [styles.navItem, active === item.label && styles.navActive, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name={item.icon as never} size={22} color={active === item.label ? colors.primary : "#737080"} /><Text style={[styles.navText, active === item.label && styles.navTextActive]}>{item.label}</Text></Pressable>)}</BlurView>; }

export default HubScreen;

function PrivacyComposerSheet({ visible, defaultAudience, onClose, onPost }: { visible: boolean; defaultAudience: AudienceSelection; onClose: () => void; onPost: (value: { body: string; audience: AudienceSelection }) => void }) {
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojis = ["💪", "🔥", "🥗", "🏃", "✨", "🙌"];
  return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Create a community post</Text><Text style={styles.sheetText}>Share a small win, useful tip, or encouragement.</Text><TextInput value={body} onChangeText={setBody} multiline placeholder="What's on your mind?" placeholderTextColor="#948D9D" style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]} /><View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9 }}><Text style={{ color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 }}>Add feeling</Text>{emojis.map((emoji) => <Pressable key={emoji} onPress={() => setBody((current) => current + (current ? " " : "") + emoji)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "#F2EEF7", alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 17 }}>{emoji}</Text></Pressable>)}</View><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}><Text style={{ color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 }}>Who can see this?</Text><AudienceChip value={audience} onPress={() => setPickerOpen(true)} /></View><PressScale onPress={() => { if (body.trim()) onPost({ body, audience }); }} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Post to Hub</Text></PressScale><AudiencePickerSheet visible={pickerOpen} value={audience} defaultValue={defaultAudience} onClose={() => setPickerOpen(false)} onChange={setAudience} /></Sheet>;
}
