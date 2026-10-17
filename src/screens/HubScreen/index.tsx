import { ScrollView as GestureScrollView } from "react-native-gesture-handler";
import { feedExplanation } from "../../utils/feedExplanation";
import { reelMediaKey } from "../../utils/reelPlayback";
import { MAX_POST_MEDIA } from "../../utils/postMedia";
import { chatT } from "../../utils/chatLocalization";
import { postPublicationErrorMessage } from "../../utils/postPublicationError";
import { DrawerResizeButton, DrawerCloseButton } from "../../components/DrawerControls";
import * as ImagePicker from "expo-image-picker";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, Bookmark, BookOpen, CalendarDays, ChevronRight, CircleUserRound, Crown, Dumbbell, Heart, HeartPulse, ImagePlus, MessageCircle, Play, Plus, Radio, Search, Send, Share2, Sparkles, UsersRound, Utensils, Video } from "lucide-react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useProfile } from "../../data/profile";
import { useAuth } from "../../data/auth";
import { usePremium } from "../../data/premium";
import { supabase } from "../../lib/supabase";
import { createLiveSession, loadActiveLiveSessions, type LiveSession } from "../../services/LiveSessionService";
import { hubRelease, hubFeatureVisible, hubReleaseTab } from "../../config/hubRelease";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { CommunityPostCard } from "./components/CommunityPostCard";
import { VideoFeedViewer } from "./components/VideoFeedViewer";
import { CommentsSheet, type CommentsSheetRestoreState } from "./components/CommentsSheet";
import { PostShareSheet } from "./components/PostShareSheet";
import { PostActionsSheet } from "./components/PostActionsSheet";
import type { PostReportReason } from "../../services/PostInteractionService";
import { StoriesRail, type StoryGroup } from "./components/StoriesRail";
import { HubCreateSheet, type HubCreateType } from "./components/HubCreateSheet";
import { StoryComposerSheet, type StoryDraft } from "./components/StoryComposerSheet";
import { StoryViewer } from "./components/StoryViewer";
import { LiveSessionComposerSheet, type LiveSessionDraft } from "./components/LiveSessionComposerSheet";
import { AudienceChip, AudiencePickerSheet } from "../../components/privacy/AudiencePickerSheet";
import { usePrivacySettings } from "../../hooks/usePrivacySettings";
import type { AudienceSelection } from "../../data/privacy";
import { useHubData, type HubCreator, type HubPost, type HubThread } from "./hooks/useHubData";
import type { Channel } from "../../data/channels";
import { colors, styles } from "./styles";

type HubTab = "feed" | "chat" | "channels" | "live" | "creators";
const hubTabs: Array<{ id: HubTab; label: string; icon: typeof UsersRound }> = [
  { id: "feed", label: "Feed", icon: UsersRound }, { id: "chat", label: "Chats", icon: MessageCircle }, { id: "channels", label: "Channels", icon: BookOpen }, { id: "live", label: "Live", icon: Radio }, { id: "creators", label: "Creators", icon: Video }
];
const categories = ["General", "Recipes", "Workouts", "Nutrition", "Motivation"] as const;
const categoryHashtags: Record<(typeof categories)[number], string[]> = {
  General: [],
  Recipes: ["recipe", "recipes", "cooking"],
  Workouts: ["workout", "workouts", "fitness", "gym", "training"],
  Nutrition: ["nutrition", "food", "meal", "meals"],
  Motivation: ["motivation", "progress", "mindset"]
};

function postMatchesHashtagFilter(body: string, filter: (typeof categories)[number]) {
  if (filter === "General") return true;
  const hashtags = new Set(Array.from(body.toLowerCase().matchAll(/#([\p{L}\p{N}_-]+)/gu), (match) => match[1]));
  return categoryHashtags[filter].some((tag) => hashtags.has(tag));
}

function PulsingLiveIcon({ color }: { color: string }) {
  const scale = useSharedValue(1);
  useEffect(() => { scale.value = withRepeat(withSequence(withTiming(1.22, { duration: 700 }), withTiming(1, { duration: 700 })), -1, false); return () => { scale.value = 1; }; }, [scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={animated}><Radio color={color} size={14} strokeWidth={2.7} /></Animated.View>;
}

function PressScale({ children, onPress, style, pressableStyle, disabled = false }: { children: ReactNode; onPress?: () => void; style?: any; pressableStyle?: any; disabled?: boolean }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} style={pressableStyle} onPress={onPress} onPressIn={() => { scale.value = withTiming(0.95, { duration: 90 }); }} onPressOut={() => { scale.value = withSpring(1); }}><Animated.View style={[style, animated]}>{children}</Animated.View></Pressable>;
}

export function HubScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const { t } = useTranslation();
  const { posts, stories, markStoryViewed, pruneStories, threads, channels, creators, refreshing, refresh, unreadChats, unreadChannels, likePost, savePost, deletePost, repostPost, followAuthor, applyPostFeedback, undoPostFeedback, reportPost, addComment, likeComment, editComment, removeComment, pinComment, createPost, createStory, error } = useHubData();
  const { profile } = useProfile();
  const { user } = useAuth();
  const premium = usePremium();
  const { settings: privacySettings } = usePrivacySettings(profile.id);
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<HubTab>("feed");
  useEffect(() => { setActiveTab(current => hubReleaseTab(current)); }, []);
  const [category, setCategory] = useState<(typeof categories)[number]>("General");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMediaType, setComposerMediaType] = useState<"image" | "video" | undefined>();
  const [postMenu, setPostMenu] = useState<HubPost | null>(null);
  const [reportingPost, setReportingPost] = useState(false);
  const [commentsPost, setCommentsPost] = useState<HubPost | null>(null);
  const [commentsInitialState, setCommentsInitialState] = useState<CommentsSheetRestoreState>();
  const commentsRestoreRef = useRef<{ postId: string; state: CommentsSheetRestoreState; videoPostId: string | null } | null>(null);
  const [sharingPost, setSharingPost] = useState<HubPost | null>(null);
  const [videoPostId, setVideoPostId] = useState<string | null>(null);
  const [inlineVideoId, setInlineVideoId] = useState<string | null>(null);
  const [inlineVideoMuted, setInlineVideoMuted] = useState(true);
  const videoLayouts = useRef(new Map<string, { y: number; height: number }>());
  const postLayouts = useRef(new Map<string, { y: number; height: number }>());
  const feedScrollRef = useRef<ScrollView>(null);
  const openedLinkedPost = useRef<string | null>(null);
  const feedViewport = useRef({ y: 0, height: 0 });
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  useEffect(() => {
    const request = route.params?.create;
    if (request !== "post" && request !== "story") return;
    setActiveTab("feed");
    if (request === "story") setStoryComposerOpen(true);
    else setComposerOpen(true);
    navigation.setParams({ create: undefined });
  }, [route.params?.create, navigation]);
  const [liveComposerOpen, setLiveComposerOpen] = useState(false);
  const [storyViewer, setStoryViewer] = useState<{ groups: StoryGroup[]; groupIndex: number } | null>(null);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string>();
  const [creatorApproved, setCreatorApproved] = useState(false);
  const filteredPosts = useMemo(() => posts.filter((post) => postMatchesHashtagFilter(post.body, category)), [category, posts]);
  const videoPosts = useMemo(() => filteredPosts.flatMap(post => (post.mediaItems?.length ? post.mediaItems : post.media ? [post.media] : []).flatMap((media,index) => media.type === "video" ? [{ ...post, media, feedKey: reelMediaKey(post.feedKey ?? post.id, index) }] : [])), [filteredPosts]);
  const displayedCommentsPost = useMemo(() => commentsPost ? posts.find((post) => post.id === commentsPost.id) ?? commentsPost : null, [commentsPost, posts]);
  const storyUser = { id: profile.id ?? "current-user", name: profile.fullName || "You", avatar: profile.avatarUrl };
  const openAuthorProfile = useCallback((post: HubPost) => {
    if (post.authorId) navigation.navigate("UserProfile", { userId: post.authorId });
  }, [navigation]);
  const sharePost = useCallback((post: HubPost) => { setSharingPost(post); }, []);
  const openComments = useCallback((post: HubPost) => { setCommentsInitialState(undefined); setCommentsPost(post); }, []);
  const openCommentAuthor = useCallback((userId: string, state: CommentsSheetRestoreState) => {
    if (!commentsPost) return;
    commentsRestoreRef.current = { postId: commentsPost.id, state, videoPostId };
    setCommentsPost(null); setVideoPostId(null);
    navigation.navigate("UserProfile", { userId });
  }, [commentsPost, navigation, videoPostId]);
  const handleRepost = useCallback((post: HubPost) => {
    const update = () => void repostPost(post.id, profile.fullName || "You").then(() => { setCategory("General"); feedScrollRef.current?.scrollTo({ y: 0, animated: true }); }).catch(() => Alert.alert("Repost unavailable", "Please check your connection and try again."));
    if (!post.reposted) { update(); return; }
    Alert.alert("Undo repost?", "This post will be removed from your profile and repost activity.", [
      { text: t("common.cancel"), style: "cancel" },
      { text: "Undo repost", style: "destructive", onPress: update }
    ]);
  }, [profile.fullName, repostPost, t]);
  const confirmDeletePost = useCallback((post: HubPost) => {
    Alert.alert(t("community.deletePost"), t("community.deletePostConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => { setPostMenu(null); setReportingPost(false); if (videoPostId && posts.some((item) => item.id === post.id && (item.feedKey ?? item.id) === videoPostId)) setVideoPostId(null); void deletePost(post.id).catch(() => Alert.alert(t("community.deletePost"), t("common.error"))); } }
    ]);
  }, [deletePost, posts, t, videoPostId]);
  const whySeeingPost = useCallback((post: HubPost) => feedExplanation(post, category), [category]);
  const openInterests = () => { setPostMenu(null); setReportingPost(false); navigation.navigate("ManageInterests"); };
  const chooseFeedback = useCallback((post: HubPost, signal: "interested" | "not_interested") => {
    setPostMenu(null); setReportingPost(false);
    void applyPostFeedback(post.id, signal).then(() => Alert.alert(signal === "interested" ? "More posts like this" : "Post hidden", signal === "interested" ? "Peefit will prioritize similar authors and categories." : "Peefit will show fewer posts like this.", [{ text: "Undo", onPress: () => void undoPostFeedback(post.id) }, { text: "OK" }])).catch(() => Alert.alert("Could not update your feed", "Please check your connection and try again."));
  }, [applyPostFeedback, undoPostFeedback]);
  const submitReport = useCallback((post: HubPost, reason: PostReportReason) => { setPostMenu(null); setReportingPost(false); if (videoPostId) setVideoPostId(null); void reportPost(post.id, reason).then(() => Alert.alert("Report received", "This post is hidden while the Peefit moderation team reviews your report.")).catch((reasonValue) => Alert.alert("Could not report post", reasonValue instanceof Error ? reasonValue.message : "Please try again.")); }, [reportPost, videoPostId]);
  const updateInlineVideo = useCallback(() => {
    if (!isFocused || videoPostId || activeTab !== "feed") { setInlineVideoId(null); return; }
    const { y: scrollY, height: viewportHeight } = feedViewport.current;
    if (!viewportHeight) return;
    let bestId: string | null = null;
    let bestRatio = 0.45;
    videoLayouts.current.forEach((layout, id) => {
      if (!filteredPosts.some(post => (post.feedKey ?? post.id) === id)) return;
      const visible = Math.max(0, Math.min(layout.y + layout.height, scrollY + viewportHeight) - Math.max(layout.y, scrollY));
      const ratio = visible / Math.min(layout.height, viewportHeight);
      if (ratio > bestRatio) { bestRatio = ratio; bestId = id; }
    });
    setInlineVideoId((current) => current === bestId ? current : bestId);
  }, [activeTab, isFocused, videoPostId, filteredPosts]);
  const handleFeedScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    feedViewport.current = { y: event.nativeEvent.contentOffset.y, height: event.nativeEvent.layoutMeasurement.height };
    updateInlineVideo();
  }, [updateInlineVideo]);
  const registerPostLayout = useCallback((post: HubPost, event: LayoutChangeEvent) => {
    const postId = post.id;
    const presentationId = post.feedKey ?? post.id;
    const layout = event.nativeEvent.layout;
    postLayouts.current.set(postId, layout);
    if (post.media?.type === "video" || post.mediaItems?.some(item => item.type === "video")) videoLayouts.current.set(presentationId, layout);
    if (route.params?.postId === postId && post?.media?.type !== "video") requestAnimationFrame(() => feedScrollRef.current?.scrollTo({ y: Math.max(0, layout.y - 12), animated: true }));
    requestAnimationFrame(updateInlineVideo);
  }, [route.params?.postId, updateInlineVideo]);
  useEffect(() => { updateInlineVideo(); }, [updateInlineVideo, videoPosts]);
  useEffect(() => {
    if (isFocused) return;
    setVideoPostId(null);
    setCommentsPost(null);
    setSharingPost(null);
    setPostMenu(null);
    setReportingPost(false);
  }, [isFocused]);
  useEffect(() => {
    const postId = route.params?.postId as string | undefined;
    if (!postId || openedLinkedPost.current === postId || !posts.length) return;
    const target = posts.find((post) => post.id === postId);
    if (!target) return;
    openedLinkedPost.current = postId;
    setActiveTab("feed");
    setCategory("General");
    if (target.media?.type === "video") requestAnimationFrame(() => setVideoPostId(target.feedKey ?? postId));
    else requestAnimationFrame(() => {
      const layout = postLayouts.current.get(postId);
      if (layout) feedScrollRef.current?.scrollTo({ y: Math.max(0, layout.y - 12), animated: true });
    });
  }, [posts, route.params?.postId]);
  const refreshLiveSessions = useCallback(async () => {
    if (!hubRelease.live) return;
    setLiveLoading(true);
    setLiveError(undefined);
    try { setLiveSessions(await loadActiveLiveSessions()); }
    catch (reason) { setLiveError(reason instanceof Error ? reason.message : "Live sessions could not be loaded."); }
    finally { setLiveLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { pruneStories(); void refreshLiveSessions(); }, [pruneStories, refreshLiveSessions]));
  useFocusEffect(useCallback(() => {
    const restore = commentsRestoreRef.current;
    if (!restore) return;
    commentsRestoreRef.current = null;
    const target = posts.find((post) => post.id === restore.postId);
    if (!target) return;
    requestAnimationFrame(() => { setVideoPostId(restore.videoPostId); setCommentsInitialState(restore.state); setCommentsPost(target); });
  }, [posts]));
  useEffect(() => {
    let mounted = true;
    if (!supabase || !user?.id) { setCreatorApproved(false); return; }
    void supabase.from("profiles").select("is_creator").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (mounted) setCreatorApproved(Boolean(data?.is_creator));
    });
    return () => { mounted = false; };
  }, [user?.id]);
  const refreshHub = useCallback(async () => { await Promise.all([refresh(), refreshLiveSessions()]); }, [refresh, refreshLiveSessions]);
  const handleStoryPost = useCallback(async (draft: StoryDraft, onProgress: (progress: number) => void) => {
    await createStory({ ...draft, onProgress });
  }, [createStory]);
  const openStoryGroup = useCallback((group: StoryGroup, groups: StoryGroup[]) => {
    const groupIndex = groups.findIndex((item) => item.userId === group.userId);
    setStoryViewer({ groups, groupIndex: Math.max(0, groupIndex) });
  }, []);
  const handleCreate = useCallback(async (type: HubCreateType) => {
    setCreateMenuOpen(false);
    if (type === "story") setStoryComposerOpen(true);
    else if (type === "post") setComposerOpen(true);
    else if (type === "live") {
      if (!hubRelease.live) return;
      if (user?.id) setLiveComposerOpen(true);
    }
  }, [navigation, user?.id]);
  const startLiveSession = useCallback(async (draft: LiveSessionDraft) => {
    try {
      const access = await createLiveSession(draft);
      setLiveComposerOpen(false);
      navigation.navigate("LiveWorkout", { streamId: access.session.id });
    } catch (reason) {
      Alert.alert("Live session unavailable", reason instanceof Error ? reason.message : "Peefit could not start the live session.");
      throw reason;
    }
  }, [navigation]);

  if (!fontsLoaded) return <View style={styles.safe}><ActivityIndicator color={colors.primary} /></View>;
  return <SafeAreaView style={styles.safe} edges={["top"]}>
    <GestureScrollView ref={feedScrollRef} directionalLockEnabled nestedScrollEnabled showsVerticalScrollIndicator={false} scrollEventThrottle={80} onLayout={(event) => { feedViewport.current.height = event.nativeEvent.layout.height; requestAnimationFrame(updateInlineVideo); }} onScroll={handleFeedScroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing || liveLoading} onRefresh={() => void refreshHub()} tintColor={colors.primary} />}>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SavedPosts")} style={{ alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 }}><Bookmark color={colors.primary} size={20} /><Text style={styles.moreText}>{t("savedPosts.pageTitle")}</Text></Pressable>
      <StoriesRail stories={stories} currentUser={storyUser} onCreateMenu={() => setCreateMenuOpen(true)} onCreateStory={() => setStoryComposerOpen(true)} onOpen={openStoryGroup} />
      <Animated.View entering={FadeInDown.duration(450)} style={styles.tabs}>{hubTabs.filter(tab => hubFeatureVisible(tab.id)).map((tab) => { const Icon = tab.icon; const selected = tab.id === activeTab; const badge = tab.id === "chat" ? unreadChats : tab.id === "channels" ? unreadChannels : 0; return <PressScale key={tab.id} pressableStyle={{ flex: 1 }} onPress={() => tab.id === "chat" ? navigation.navigate("DirectMessages") : setActiveTab(tab.id)} style={[styles.tab, selected && styles.tabActive]}>{tab.id === "live" && liveSessions.length > 0 ? <PulsingLiveIcon color={selected ? "#fff" : colors.orange} /> : <Icon color={selected ? "#fff" : colors.muted} size={14} />}{badge ? <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{badge > 9 ? "9+" : badge}</Text></View> : null}<Text numberOfLines={1} style={[styles.tabText, selected && styles.tabTextActive]}>{tab.label}</Text></PressScale>; })}</Animated.View>

      {activeTab === "feed" ? <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{categories.map((item) => <PressScale key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}><Text style={[styles.chipText, category === item && styles.chipTextActive]}>{item}</Text></PressScale>)}</ScrollView>
        <Animated.View entering={FadeInUp.delay(220).duration(500)} style={styles.card}><View style={styles.composer}><View style={styles.avatar}><Text style={styles.avatarText}>O</Text></View><TextInput placeholder="Share something with the community..." placeholderTextColor="#8D8796" style={styles.composerInput} onFocus={() => setComposerOpen(true)} /><PressScale onPress={() => { setComposerMediaType("image"); setComposerOpen(true); }} style={styles.quickAction}><ImagePlus color={colors.primary} size={20} /><Text style={styles.quickActionText}>Photo</Text></PressScale><PressScale onPress={() => { setComposerMediaType("video"); setComposerOpen(true); }} style={styles.quickAction}><Video color={colors.secondary} size={20} /><Text style={styles.quickActionText}>Video</Text></PressScale></View></Animated.View>
        {error ? <View style={styles.card}><Text style={styles.sectionTitle}>Community unavailable</Text><Text style={styles.sectionSub}>{error}</Text></View> : null}
        {filteredPosts.length ? filteredPosts.map((post, index) => <Animated.View key={post.feedKey ?? post.id} onLayout={(event) => registerPostLayout(post, event)} entering={FadeInUp.delay(270 + index * 100).duration(500)}><CommunityPostCard post={post} avatarUri={post.avatar ?? (post.authorId === user?.id ? profile.avatarUrl : undefined)} inlineVideoActive={!videoPostId && !commentsPost && inlineVideoId === (post.feedKey ?? post.id)} inlineVideoMuted={inlineVideoMuted} onInlineVideoMutedChange={setInlineVideoMuted} onLike={() => void likePost(post.id)} onDoubleTap={() => void likePost(post.id)} onSave={() => void savePost(post.id)} onFollow={post.authorId && post.authorId !== user?.id ? () => void followAuthor(post.authorId!).catch(() => Alert.alert("Follow unavailable", "Please check your connection and try again.")) : undefined} onMore={() => { setReportingPost(false); setPostMenu(post); }} onAuthorPress={() => openAuthorProfile(post)} onComments={() => openComments(post)} onRepost={() => handleRepost(post)} onLocationPress={() => post.location && navigation.navigate("GymFinder", { location: post.location })} onVideoPress={setVideoPostId} onShare={() => void sharePost(post)} /></Animated.View>) : !error ? <View style={styles.card}><Text style={styles.sectionTitle}>No posts yet</Text><Text style={styles.sectionSub}>Start the conversation with your community.</Text></View> : null}
        <View style={styles.endFeed}><View style={styles.endLine} /><Text style={styles.endFeedText}>You are all caught up</Text><Text style={styles.endFeedSub}>Pull down to refresh the community feed</Text></View>
      </> : null}

      {activeTab === "channels" ? <ChannelsPanel channels={channels} onSearch={()=>navigation.navigate("Channels",{focusSearch:true})} onBrowse={() => navigation.navigate("Channels")} onCreate={() => navigation.navigate("CreateChannel")} onOpen={(id: string) => navigation.navigate("ChannelDetail", { channelId: id })} /> : null}
      {hubRelease.live && activeTab === "live" ? <LivePanel sessions={liveSessions} loading={liveLoading} error={liveError} isPremium={premium.isPremium} onWatch={(session) => session.isPremium && !premium.isPremium ? navigation.navigate("Pricing") : navigation.navigate("LiveWorkout", { streamId: session.id })} onCreator={(id: string) => navigation.navigate("CreatorProfile", { creatorId: id })} onStart={() => void handleCreate("live")} onRetry={() => void refreshLiveSessions()} /> : null}
      {hubRelease.creators && activeTab === "creators" ? <CreatorsPanel creators={creators} onOpen={(id) => navigation.navigate("CreatorProfile", { creatorId: id })} onMessages={() => navigation.navigate("DirectMessages")} /> : null}
    </GestureScrollView>
    <FloatingNav bottom={Math.max(insets.bottom + 16, 40)} active="HUB" onNavigate={(tab) => { if (tab === "Today") navigation.navigate("Main", { screen: "Today" }); if (tab === "Fuel") navigation.navigate("Main", { screen: "Fuel" }); if (tab === "Move") navigation.navigate("Main", { screen: "Move" }); if (tab === "Me") navigation.navigate("Main", { screen: "Profile" }); }} />
    <PrivacyComposerSheet key={user?.id??"signed-out"} visible={composerOpen} initialMediaType={composerMediaType} canPublishPremium={creatorApproved} defaultAudience={privacySettings.defaultPostAudience} onClose={() => { setComposerOpen(false); setComposerMediaType(undefined); }} onPost={async ({ body, audience, isPremium, mediaUris, mediaTypes, mediaType, onMediaProgress, onPreparationProgress, preparationSignal, onPublishing }) => { await createPost({ body, audience, isPremium, mediaUris, mediaTypes, mediaType, onMediaProgress,onPreparationProgress,preparationSignal,onPublishing, authorName: profile.fullName || "You" }); setComposerOpen(false); setComposerMediaType(undefined); }} />
    <PostActionsSheet post={postMenu} ownPost={Boolean(postMenu?.authorId && postMenu.authorId === user?.id)} reporting={reportingPost} why={postMenu ? whySeeingPost(postMenu) : ""} onClose={() => { setPostMenu(null); setReportingPost(false); }} onManageInterests={openInterests} onWhy={() => postMenu && Alert.alert(chatT("feedWhyTitle"), whySeeingPost(postMenu), [{text: chatT("manageInterests"), onPress: openInterests}, {text: chatT("close"), style: "cancel"}])} onInterested={() => postMenu && chooseFeedback(postMenu, "interested")} onNotInterested={() => postMenu && chooseFeedback(postMenu, "not_interested")} onOpenReport={() => setReportingPost(true)} onReport={(reason) => postMenu && submitReport(postMenu, reason)} onDelete={() => postMenu && confirmDeletePost(postMenu)} />
    <VideoFeedViewer visible={Boolean(videoPostId)} posts={videoPosts} initialPostId={videoPostId} currentUserId={user?.id} pausedByOverlay={Boolean(commentsPost || sharingPost || postMenu)} onClose={() => setVideoPostId(null)} onLike={(post) => void likePost(post.id)} onComments={openComments} onRepost={handleRepost} onShare={sharePost} onSave={(post) => void savePost(post.id)} onFollow={(post) => post.authorId ? void followAuthor(post.authorId).catch(() => Alert.alert("Follow unavailable", "Please check your connection and try again.")) : undefined} onMore={(post) => { setReportingPost(false); setPostMenu(post); }} onAuthorPress={(post) => { setVideoPostId(null); requestAnimationFrame(() => openAuthorProfile(post)); }} />
    <CommentsSheet post={displayedCommentsPost} initialState={commentsInitialState} currentUser={{ id: user?.id, name: profile.fullName || "You", avatar: profile.avatarUrl }} onClose={() => { setCommentsPost(null); setCommentsInitialState(undefined); }} onAddComment={(text, parentId) => commentsPost ? addComment(commentsPost.id, text, profile.fullName || "You", parentId) : Promise.resolve(undefined)} onLikeComment={likeComment} onEditComment={editComment} onDeleteComment={(commentId) => commentsPost ? removeComment(commentId, commentsPost.id) : Promise.resolve()} onPinComment={(commentId, pinned) => commentsPost ? pinComment(commentId, commentsPost.id, pinned) : Promise.resolve()} onOpenProfile={openCommentAuthor} />
    <PostShareSheet post={sharingPost} userId={user?.id} defaultStoryScope={privacySettings.defaultStoryAudience.scope} onClose={() => setSharingPost(null)} onStoryAdded={() => void refresh()} onMessages={() => { setSharingPost(null); navigation.navigate("DirectMessages"); }} />
    <HubCreateSheet visible={createMenuOpen} onClose={() => setCreateMenuOpen(false)} onSelect={handleCreate} />
    <LiveSessionComposerSheet visible={hubRelease.live && liveComposerOpen} onClose={() => setLiveComposerOpen(false)} onStart={startLiveSession} />
    <StoryComposerSheet key={user?.id??"signed-out"} visible={storyComposerOpen} defaultAudience={privacySettings.defaultStoryAudience} onClose={() => setStoryComposerOpen(false)} onPost={handleStoryPost} />
    <StoryViewer groups={storyViewer?.groups ?? []} initialGroupIndex={storyViewer?.groupIndex ?? 0} onClose={() => setStoryViewer(null)} onViewed={markStoryViewed} onProfile={(userId) => { setStoryViewer(null); navigation.navigate("UserProfile", { userId }); }} onPost={(postId) => { const target = posts.find((item) => item.id === postId); setStoryViewer(null); setActiveTab("feed"); setCategory("General"); requestAnimationFrame(() => { if (target?.media?.type === "video") setVideoPostId(postId); else { const layout = postLayouts.current.get(postId); if (layout) feedScrollRef.current?.scrollTo({ y: Math.max(0, layout.y - 12), animated: true }); } }); }} />
  </SafeAreaView>;
}

function ChatPanel({ threads, onOpen, onAll }: { threads: HubThread[]; onOpen: (thread: HubThread) => void; onAll: () => void }) { return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View><Text style={styles.sectionTitle}>Your conversations</Text><Text style={styles.sectionSub}>Messages from your Peefit connections.</Text></View><Pressable onPress={onAll}><ArrowRight color={colors.primary} size={20} /></Pressable></View>{threads.length ? threads.map((thread) => <Pressable key={thread.id} onPress={() => onOpen(thread)} style={styles.thread}><View style={styles.avatar}>{thread.avatar ? <Image source={{ uri: thread.avatar }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{thread.name.slice(0, 1)}</Text>}</View><View style={styles.threadText}><Text style={styles.threadName}>{thread.name}</Text><Text style={styles.threadMessage}>{thread.message}</Text></View>{thread.unread ? <View style={styles.unread}><Text style={styles.unreadText}>{thread.unread}</Text></View> : null}<ChevronRight color="#A39CAA" size={17} /></Pressable>) : <Text style={[styles.sectionSub, { marginTop: 16 }]}>No conversations yet. Open a member profile to start one.</Text>}</Animated.View>; }function ChannelsPanel({ channels, onBrowse, onSearch, onCreate, onOpen }: { channels: Channel[]; onBrowse: () => void; onSearch:()=>void; onCreate: () => void; onOpen: (id: string) => void }) {
 const {t}=useTranslation();
 return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View style={{flex:1}}><Text style={styles.sectionTitle}>{t("channelDirectory.heading")}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t("channelDirectory.search")} onPress={onSearch} style={{padding:12}}><Search color={colors.primary} size={23}/></Pressable></View>{channels.slice(0,3).map(channel=><Pressable key={channel.id} accessibilityRole="button" onPress={()=>onOpen(channel.id)} style={styles.channelRow}>{channel.avatarImage?<Image source={{uri:channel.avatarImage}} style={[styles.channelIcon,{width:44,height:44,borderRadius:12}]}/>:<View style={styles.channelIcon}><UsersRound color={colors.secondary} size={19}/></View>}<View style={styles.channelMeta}><Text style={styles.channelName}>{channel.title}</Text><Text style={styles.channelDesc}>{channel.category} ? {t("channelDirectory.memberCount",{count:channel.memberCount})}</Text></View><ChevronRight color="#A39CAA" size={16}/></Pressable>)}<View style={{flexDirection:"row",gap:9,flexWrap:"wrap",marginTop:12}}><PressScale onPress={onCreate} style={styles.smallButton}><Text style={styles.smallButtonText}>{t("channelDirectory.create")}</Text></PressScale><PressScale onPress={onBrowse} style={styles.smallButton}><Text style={styles.smallButtonText}>{t("channelDirectory.browse")}</Text></PressScale></View></Animated.View>;
}
function LivePanel({ sessions, loading, error, isPremium, onWatch, onCreator, onStart, onRetry }: { sessions: LiveSession[]; loading: boolean; error?: string; isPremium: boolean; onWatch: (session: LiveSession) => void; onCreator: (id: string) => void; onStart: () => void; onRetry: () => void }) {
  return <Animated.View entering={FadeInUp.duration(500)} style={[styles.card, { backgroundColor: "#FFF7F2" }]}>
    <View style={styles.row}><View style={{ flex: 1 }}><Text style={styles.sectionTitle}>Live workouts</Text><Text style={styles.sectionSub}>Join active Peefit creators or start a broadcast from your creator account.</Text></View><PressScale onPress={onStart} style={[styles.smallButton, { backgroundColor: colors.primary }]}><Text style={[styles.smallButtonText, { color: "#fff" }]}>Go live</Text></PressScale></View>
    {loading && !sessions.length ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.primary} /> : null}
    {error ? <View style={{ marginTop: 14 }}><Text style={styles.sectionSub}>{error}</Text><Pressable onPress={onRetry}><Text style={[styles.smallButtonText, { marginTop: 8 }]}>Try again</Text></Pressable></View> : null}
    {!loading && !error && !sessions.length ? <View style={{ marginTop: 14, backgroundColor: "#FFF", borderRadius: 18, padding: 18 }}><Radio color={colors.muted} size={24} /><Text style={[styles.author, { marginTop: 10 }]}>No one is live right now</Text><Text style={styles.sectionSub}>When an approved creator starts broadcasting, their session will appear here.</Text></View> : null}
    {sessions.map((session) => <View key={session.id} style={{ marginTop: 14, backgroundColor: "#FFE6D8", borderRadius: 18, padding: 15 }}><View style={styles.row}><Radio color="#EF4444" size={22} /><Text numberOfLines={2} style={[styles.author, { flex: 1, marginLeft: 8 }]}>{session.title}</Text>{session.isPremium ? <Crown color={colors.primary} size={18} /> : null}<Text style={styles.category}>LIVE</Text></View>{session.description ? <Text style={styles.postBody}>{session.description}</Text> : null}<Text style={[styles.sectionSub, { marginTop: 8 }]}>{session.viewerCount} {session.viewerCount === 1 ? "viewer" : "viewers"}</Text><View style={{ flexDirection: "row", gap: 9, marginTop: 13 }}><PressScale onPress={() => onWatch(session)} style={[styles.smallButton, { backgroundColor: colors.orange }]}><Text style={[styles.smallButtonText, { color: "#fff" }]}>{session.isPremium && !isPremium ? "Unlock Premium" : "Watch now"}</Text></PressScale><PressScale onPress={() => onCreator(session.hostId)} style={styles.smallButton}><Text style={styles.smallButtonText}>View creator</Text></PressScale></View></View>)}
  </Animated.View>;
}
function CreatorsPanel({ creators, onOpen, onMessages }: { creators: HubCreator[]; onOpen: (id: string) => void; onMessages: () => void }) { return <Animated.View entering={FadeInUp.duration(500)} style={styles.card}><View style={styles.row}><View><Text style={styles.sectionTitle}>Creators</Text><Text style={styles.sectionSub}>Approved Peefit creator accounts.</Text></View><UsersRound color={colors.primary} size={23} /></View>{creators.length ? creators.map((creator) => <Pressable key={creator.id} onPress={() => onOpen(creator.id)} style={styles.thread}><View style={styles.avatar}><Text style={styles.avatarText}>{creator.name[0]}</Text></View><View style={styles.threadText}><Text style={styles.threadName}>{creator.name}</Text><Text style={styles.threadMessage}>{creator.category}</Text></View><Text style={styles.smallButtonText}>View</Text><ChevronRight color="#A39CAA" size={17} /></Pressable>) : <Text style={[styles.sectionSub, { marginTop: 16 }]}>No approved creators are available yet.</Text>}<PressScale onPress={onMessages} style={[styles.primaryButton, { marginTop: 10 }]}><Text style={styles.primaryButtonText}>Open messages</Text></PressScale></Animated.View>; }
function Sheet({ visible, onClose, children, expanded = false, onToggle, sheetStyle }: { visible: boolean; onClose: () => void; children: React.ReactNode; expanded?: boolean; onToggle?: () => void; sheetStyle?: any }) { const insets=useSafeAreaInsets();return <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0} style={styles.overlay}><Pressable style={{ flex: 1 }} onPress={onClose} /><View style={[styles.sheet, { maxHeight: "90%" }, sheetStyle,{paddingBottom:Math.max(30,insets.bottom+20)}]}><View style={styles.grabber} /><View style={styles.row}><View style={{ flex: 1 }} />{onToggle ? <DrawerResizeButton expanded={expanded} accessibilityLabel={expanded ? "Collapse comments" : "Expand comments"} onPress={onToggle} style={styles.sheetExpand} /> : null}<DrawerCloseButton accessibilityLabel="Close drawer" onPress={onClose} style={styles.iconButton} /></View>{children}</View></KeyboardAvoidingView></Modal>; }
function MoreSheet({ visible, onClose, active, onSelect }: any) { return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Hub spaces</Text><Text style={styles.sheetText}>Jump between the parts of your community.</Text>{["Feed", "Motivation", "Saved", "My posts"].map((item) => <Pressable key={item} onPress={() => onSelect(item)} style={styles.sheetRow}><Sparkles color={colors.primary} size={19} /><Text style={styles.sheetRowText}>{item}</Text>{active === "feed" && item === "Feed" ? <Text style={styles.smallButtonText}>Active</Text> : null}<ChevronRight color="#A39CAA" size={17} /></Pressable>)}</Sheet>; }
function GuidanceSheet({ visible, onClose }: any) { return <Sheet visible={visible} onClose={onClose}><Text style={styles.sheetTitle}>Share your motivation</Text><Text style={styles.sheetText}>Send a little encouragement to someone in the Peefit community today.</Text><PressScale onPress={onClose} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Got it</Text></PressScale></Sheet>; }
function FloatingNav({ active, onNavigate, bottom }: { active: string; onNavigate: (tab: string) => void; bottom: number }) { const items = [{ label: "Today", icon: "today" }, { label: "Fuel", icon: "restaurant" }, { label: "Move", icon: "directions-run" }, { label: "HUB", icon: "groups" }, { label: "Me", icon: "person-outline" }]; return <BlurView intensity={30} tint="light" style={[styles.bottomNav, { bottom }]}>{items.map((item) => <Pressable key={item.label} accessibilityRole="tab" accessibilityState={{ selected: active === item.label }} onPress={() => onNavigate(item.label)} style={({ pressed }) => [styles.navItem, active === item.label && styles.navActive, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name={item.icon as never} size={22} color={active === item.label ? colors.primary : "#737080"} /><Text style={[styles.navText, active === item.label && styles.navTextActive]}>{item.label}</Text></Pressable>)}</BlurView>; }

export default HubScreen;

function PrivacyComposerSheet({ visible, initialMediaType, canPublishPremium, defaultAudience, onClose, onPost }: { visible: boolean; initialMediaType?: "image" | "video"; canPublishPremium: boolean; defaultAudience: AudienceSelection; onClose: () => void; onPost: (value: { body: string; audience: AudienceSelection; isPremium: boolean; onPublishing?:()=>void;onPreparationProgress?:(progress:number)=>void; preparationSignal?:AbortSignal; onMediaProgress?: (completed: number, total: number) => void; mediaUris?: string[]; mediaTypes?: Array<"image" | "video">; mediaType?: "image" | "video" }) => Promise<void> }) {
  const { t } = useTranslation();
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState(defaultAudience);
  const [isPremium, setIsPremium] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [media, setMedia] = useState<Array<{ type: "image" | "video"; uri: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [uploadProgress, setUploadProgress] = useState({ completed: 0, total: 0 });
  const preparation=useRef<AbortController|null>(null);
  const [preparationProgress,setPreparationProgress]=useState<number|null>(null);
  useEffect(()=>()=>preparation.current?.abort(),[]);
  const committing=useRef(false);
  const close=()=>{if(committing.current)return;preparation.current?.abort();setPickerOpen(false);onClose();};
  const mediaPickerLock = useRef(false);
  const chooseMedia = async (type: "image" | "video") => {
    if (submitLock.current || mediaPickerLock.current || media.length >= MAX_POST_MEDIA) return;
    mediaPickerLock.current = true;
    try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert("Photo access needed", "Allow Peefit to choose media for your post."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: type === "video" ? ["videos"] : ["images"], quality: 0.85, allowsMultipleSelection: true, selectionLimit: MAX_POST_MEDIA - media.length });
    if (!result.canceled) setMedia(current => [...current, ...result.assets.map(asset => ({ type, uri: asset.uri }))].slice(0, MAX_POST_MEDIA));
    } catch { Alert.alert("Photo access needed", "Your media could not be opened. Please try again."); }
    finally { mediaPickerLock.current = false; }
  };
  useEffect(() => { if (visible && initialMediaType && !media.length) void chooseMedia(initialMediaType); }, [initialMediaType, visible]);

  const submit = async () => {
    if (submitLock.current || (!body.trim() && !media.length)) return;
    submitLock.current = true;
    setSubmitting(true);
    setUploadProgress({ completed: 0, total: media.length });
    preparation.current=new AbortController();
    try {
      await onPost({onPublishing:()=>{committing.current=true;},preparationSignal:preparation.current.signal,onPreparationProgress:setPreparationProgress, onMediaProgress: (completed, total) => {setPreparationProgress(null);setUploadProgress({ completed, total });}, body: body.trim(), audience, isPremium: canPublishPremium && isPremium, mediaUris: media.map(item => item.uri), mediaTypes: media.map(item => item.type), mediaType: media[0]?.type });
      setBody("");setMedia([]);setIsPremium(false);
    } catch (error) {
      submitLock.current = false;
      setSubmitting(false);setPreparationProgress(null);
      if((error as {code?:string})?.code!=="MEDIA_CANCELLED")Alert.alert(chatT("postPublishTitle"), postPublicationErrorMessage(error));
    } finally {committing.current=false;submitLock.current=false;setSubmitting(false);preparation.current=null;}
  };
  const progress=submitting?(preparationProgress??(uploadProgress.total?uploadProgress.completed/uploadProgress.total:0)):0;
  return <Sheet visible={visible} sheetStyle={{ height: "90%" }} onClose={close}><Text style={styles.sheetTitle}>Create a community post</Text><Text style={styles.sheetText}>Share a moment or update. Hashtags place it in topic filters.</Text><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}><View style={{ flexDirection: "row", gap: 12, marginVertical: 12 }}><Pressable accessibilityRole="button" accessibilityLabel="Add photos" disabled={submitting || media.length >= MAX_POST_MEDIA} onPress={() => void chooseMedia("image")} style={[styles.smallButton, { minHeight: 48, justifyContent: "center" }]}><ImagePlus color={colors.primary} size={22}/><Text style={styles.smallButtonText}>Add photos</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Add videos" disabled={submitting || media.length >= MAX_POST_MEDIA} onPress={() => void chooseMedia("video")} style={[styles.smallButton, { minHeight: 48, justifyContent: "center" }]}><Video color={colors.primary} size={22}/><Text style={styles.smallButtonText}>Add videos</Text></Pressable><Text style={styles.sectionSub}>{media.length}/{MAX_POST_MEDIA}</Text></View>{submitting?<View style={{gap:8,marginVertical:10}}><Text accessibilityLiveRegion="polite" style={styles.sectionSub}>{chatT(preparationProgress!==null?"postPreparingVideo":"postUploading")}</Text><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(progress*100)}} style={{height:6,borderRadius:3,backgroundColor:"#E6DDF1",overflow:"hidden"}}><View style={{height:6,width:`${Math.round(progress*100)}%`,backgroundColor:colors.primary}}/></View>{preparationProgress!==null?<Pressable accessibilityRole="button" onPress={()=>preparation.current?.abort()} style={{minHeight:48,justifyContent:"center"}}><Text style={styles.moreText}>{chatT("cancel")}</Text></Pressable>:null}</View>:null}<ScrollView horizontal>{media.map((item,index) => <View key={item.uri + index} style={{ width: 140, marginRight: 10 }}><View style={{ height: 120, borderRadius: 14, overflow: "hidden", backgroundColor: "#EEE7FF", alignItems: "center", justifyContent: "center" }}>{item.type === "image" ? <Image source={{uri:item.uri}} style={{width:140,height:120}}/> : <><Video color={colors.primary} size={28}/><Text style={styles.smallButtonText}>Video {index+1}</Text></>}</View><Pressable accessibilityRole="button" accessibilityLabel={"Remove attachment " + (index+1)} disabled={submitting} onPress={() => setMedia(current => current.filter((_,i) => i !== index))} style={{minHeight:44,justifyContent:"center"}}><Text style={styles.moreText}>Remove</Text></Pressable></View>)}</ScrollView><TextInput editable={!submitting} value={body} onChangeText={setBody} multiline placeholder="What's on your mind?" placeholderTextColor="#948D9D" style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]} /><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}><Text style={{ color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 }}>Who can see this?</Text><AudienceChip value={audience} onPress={() => setPickerOpen(true)} /></View>{canPublishPremium ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: "#F2ECFF" }}><View style={{ flex: 1, paddingRight: 12 }}><Text style={styles.author}>Premium post</Text><Text style={styles.sectionSub}>Only Peefit Premium members can open it.</Text></View><Switch value={isPremium} onValueChange={setIsPremium} trackColor={{ false: "#D9D4E2", true: colors.primary }} /></View> : null}<PressScale disabled={submitting || (!body.trim() && !media.length)} onPress={() => void submit()} style={[styles.primaryButton, submitting && { opacity: 0.65 }]}><Text accessibilityLiveRegion="polite" style={styles.primaryButtonText}>{submitting ? (uploadProgress.completed < uploadProgress.total ? `${t("common.sending")} ${Math.floor(uploadProgress.completed)}/${uploadProgress.total}` : t("common.saving")) : "Post to Hub"}</Text></PressScale></ScrollView><AudiencePickerSheet visible={pickerOpen} value={audience} defaultValue={defaultAudience} onClose={() => setPickerOpen(false)} onChange={setAudience} /></Sheet>;
}
