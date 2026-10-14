import { MAX_POST_MEDIA } from "../utils/postMedia";
import { postPublicationErrorMessage } from "../utils/postPublicationError";
import { chatT } from "../utils/chatLocalization";
import { PostPublicationProgress, usePostPublicationProgress } from "../components/PostPublicationProgress";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { Archive, BadgeCheck, Bell, Bookmark, BookOpen, ChevronLeft, Flag, Heart, ImagePlus, MessageCircle, MoreHorizontal, Plus, Radio, Repeat2, Send, Share2, ShieldCheck, UsersRound, Video, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { formatChannelCount, getEducatorLevel, loadChannels, type Channel } from "../data/channels";
import {
  addCommunityComment,
  createCommunityPost,
  formatCommunityTime,
  loadCommunityPosts,
  repostCommunityPost,
  toggleCommunityLike,
  toggleCommunitySave,
  type CommunityCategory,
  type CommunityPost
} from "../data/community";
import { useProfile } from "../data/profile";
import {
  getQuoteOfTheDay,
  loadQuoteEngagement,
  quoteCategories,
  QUOTES,
  toggleQuoteLike,
  toggleQuoteSave,
  trackQuoteShare,
  type MotivationQuote,
  type QuoteCategory
} from "../data/quotes";
import type { RootStackParamList } from "../navigation";
import { isAuthBypassEnabled } from "../config/preview";
import { supabase } from "../lib/supabase";
import { HapticService } from "../services/HapticService";
import { getFruitEmoji } from "../utils/avatar";
import { AudienceChip, AudiencePickerSheet } from "../components/privacy/AudiencePickerSheet";
import { usePrivacySettings } from "../hooks/usePrivacySettings";
import type { AudienceSelection } from "../data/privacy";

type FeedTab = "posts" | "motivation" | "saved" | "myPosts";
import { hubRelease, hubFeatureVisible, hubReleaseTab } from "../config/hubRelease";
type CommunityHubTab = "feed" | "chat" | "channels" | "live" | "creators";

type CommunityFeedItem =
  | { id: string; type: "post"; post: CommunityPost }
  | { id: string; type: "quote"; quote: MotivationQuote };

type SavedCommunityItem =
  | { id: string; type: "post"; post: CommunityPost }
  | { id: string; type: "quote"; quote: MotivationQuote };

type ComposerMedia = { uri: string; type: "image" | "video" };
type ComposerInput = { title: string; body: string; categories: Array<Exclude<CommunityCategory, "All">>; media: ComposerMedia[]; audience: AudienceSelection } & Pick<Parameters<typeof createCommunityPost>[0], "preparationSignal" | "onPreparationProgress" | "onMediaProgress">;

const feedTabs: Array<{ id: FeedTab; labelKey: string; defaultLabel: string }> = [
  { id: "posts", labelKey: "community.tabs.posts", defaultLabel: "Posts" },
  { id: "motivation", labelKey: "community.tabs.motivation", defaultLabel: "Motivation" },
  { id: "saved", labelKey: "community.tabs.saved", defaultLabel: "Saved" },
  { id: "myPosts", labelKey: "community.tabs.myPosts", defaultLabel: "My Posts" }
];

const communityHubTabs: Array<{ id: CommunityHubTab; label: string; icon: typeof UsersRound }> = [
  { id: "feed", label: "Feed", icon: UsersRound },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "channels", label: "Channels", icon: BookOpen },
  { id: "live", label: "Live", icon: Radio },
  { id: "creators", label: "Creators", icon: Video }
];

const communityMessageThreads = [
  {
    id: "sarah-fit",
    name: "Sarah Miller",
    role: "Creator - HIIT Coach",
    avatar: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=240&q=80",
    message: "Lower-impact option is ready for you.",
    unread: 2,
    verified: true
  },
  {
    id: "noah-steps",
    name: "Noah James",
    role: "Member - Step streak",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80",
    message: "Want to join the 7pm walk challenge?",
    unread: 1
  },
  {
    id: "priya-meals",
    name: "Priya Nair",
    role: "Nutrition buddy",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80",
    message: "I sent the meal prep portions.",
    unread: 0
  },
  {
    id: "fitai-general",
    name: "Peefit Daily Crew",
    role: "Group - 127 online",
    avatar: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=240&q=80",
    message: "Sunday workout check-ins are open.",
    unread: 8,
    group: true
  },
  {
    id: "beginner-strength",
    name: "Strength Starters",
    role: "Group - 42 online",
    avatar: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=240&q=80",
    message: "Form-check Friday starts in 15 minutes.",
    unread: 4,
    group: true
  },
  {
    id: "meal-prep-circle",
    name: "Meal Prep Circle",
    role: "Group - recipes",
    avatar: "https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7?auto=format&fit=crop&w=240&q=80",
    message: "Share one easy protein breakfast today.",
    unread: 0,
    group: true
  },
  {
    id: "elena-flow",
    name: "Elena Rodriguez",
    role: "Creator - Mobility",
    avatar: "https://images.unsplash.com/photo-1518310383802-640c2de311b2?auto=format&fit=crop&w=240&q=80",
    message: "Recovery routine looks solid.",
    unread: 1,
    verified: true
  },
  {
    id: "marcus-run",
    name: "Marcus Vane",
    role: "Creator - Running",
    avatar: "https://images.unsplash.com/photo-1517963628607-235ccdd5476c?auto=format&fit=crop&w=240&q=80",
    message: "Archived route notes from your last plan.",
    unread: 0,
    archived: true,
    verified: true
  },
  {
    id: "coach-archive",
    name: "Coach Archive",
    role: "Archived - Training history",
    avatar: "https://images.unsplash.com/photo-1549060279-7e168fcee0c2?auto=format&fit=crop&w=240&q=80",
    message: "Archived after your last program.",
    unread: 0,
    archived: true
  }
];

const postCategories: Array<Exclude<CommunityCategory, "All">> = ["Recipes", "Workouts", "Nutrition", "Motivation", "General"];
const postIdeas = ["High-protein recipe", "Workout win", "Meal prep tip", "Motivation note"];

const categoryKeys: Record<CommunityCategory, string> = {
  All: "community.all",
  Recipes: "community.recipes",
  Workouts: "community.workouts",
  Nutrition: "community.nutrition",
  Motivation: "community.motivation",
  General: "community.general"
};

export function CommunityScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useProfile();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [activeHubTab, setActiveHubTab] = useState<CommunityHubTab>("feed");
  useEffect(() => { setActiveHubTab(current => hubReleaseTab(current)); }, []);
  const [activeTab, setActiveTab] = useState<FeedTab>("posts");
  const [selectedQuoteCategory, setSelectedQuoteCategory] = useState<"all" | QuoteCategory>("all");
  const [likedQuoteIds, setLikedQuoteIds] = useState<number[]>([]);
  const [savedQuoteIds, setSavedQuoteIds] = useState<number[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [selectedSavedItem, setSelectedSavedItem] = useState<SavedCommunityItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [tabMenuOpen, setTabMenuOpen] = useState(false);
  const [postMenuPost, setPostMenuPost] = useState<CommunityPost | null>(null);
  const [status, setStatus] = useState("");
  const authorName = profile.fullName || user?.email?.split("@")[0] || "Peefit Member";
  const postsWithQuotes = useMemo(() => buildPostsWithInlineQuotes(posts, QUOTES), [posts]);
  const filteredQuotes = useMemo(
    () => selectedQuoteCategory === "all" ? QUOTES.slice(0, 24) : QUOTES.filter((quote) => quote.category === selectedQuoteCategory).slice(0, 24),
    [selectedQuoteCategory]
  );
  const savedPosts = useMemo(() => posts.filter((post) => post.saved), [posts]);
  const savedQuotes = useMemo(() => QUOTES.filter((quote) => savedQuoteIds.includes(quote.id)), [savedQuoteIds]);
  const savedItems = useMemo<SavedCommunityItem[]>(
    () => [
      ...savedPosts.map((post) => ({ id: `post-${post.id}`, type: "post" as const, post })),
      ...savedQuotes.map((quote) => ({ id: `quote-${quote.id}`, type: "quote" as const, quote }))
    ],
    [savedPosts, savedQuotes]
  );
  const userPosts = useMemo(() => posts.filter((post) => post.authorName === authorName || post.userId === user?.id), [authorName, posts, user?.id]);
  const quoteOfDay = getQuoteOfTheDay();

  const loadFeed = useCallback(async (mode: "initial" | "refresh" | "background" = "background") => {
    if (mode === "initial") {
      setLoading(true);
    }
    if (mode === "refresh") {
      setRefreshing(true);
    }

    try {
      const [nextPosts, quoteEngagement] = await Promise.all([
        loadCommunityPosts(),
        loadQuoteEngagement(user?.id)
      ]);
      setPosts(shuffleCommunityPosts(nextPosts));
      setLikedQuoteIds(quoteEngagement.likedQuoteIds);
      setSavedQuoteIds(quoteEngagement.savedQuoteIds);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadFeed("initial");
  }, [loadFeed]);

  useEffect(() => {
    // Keep preview/mobile stable: Supabase can throw if postgres_changes
    // handlers are added after a channel reconnects. Feed actions still reload data.
    return undefined;
  }, []);

  async function handleLike(postId: string) {
    HapticService.selection();
    setPosts(shuffleCommunityPosts(await toggleCommunityLike(postId)));
  }

  async function handleSave(postId: string) {
    HapticService.selection();
    setPosts(shuffleCommunityPosts(await toggleCommunitySave(postId)));
  }

  async function handleQuoteLike(quoteId: number) {
    HapticService.selection();
    const next = await toggleQuoteLike(quoteId, user?.id);
    setLikedQuoteIds(next.likedQuoteIds);
    setSavedQuoteIds(next.savedQuoteIds);
  }

  async function handleQuoteSave(quoteId: number) {
    HapticService.selection();
    const next = await toggleQuoteSave(quoteId, user?.id);
    setLikedQuoteIds(next.likedQuoteIds);
    setSavedQuoteIds(next.savedQuoteIds);
  }

  async function handleExternalSharePost(post: CommunityPost) {
    HapticService.selection();
    await Share.share({
      title: post.title,
      message: `${post.title}\n\n${post.body}\n\nShared from Peefit`
    });
  }

  async function handleRepostPost(post: CommunityPost) {
    HapticService.selection();
    setPosts(shuffleCommunityPosts(await repostCommunityPost(post.id, authorName)));
    setActiveHubTab("feed");
    setActiveTab("posts");
    setPostMenuPost(null);
    setStatus(t("community.reposted", { defaultValue: "Reposted to your feed." }));
  }

  async function handleShareQuote(quote: MotivationQuote) {
    HapticService.selection();
    await trackQuoteShare(quote.id);
    const quoteText = t(`quotes.${quote.id}`, { defaultValue: quote.text });
    await Share.share({
      title: t("community.motivationShareTitle", { defaultValue: "Peefit Motivation" }),
      message: `"${quoteText}" - ${quote.author}\n\n${t("community.sharedFromPeefit", { defaultValue: "Shared from Peefit" })}`
    });
  }

  function handlePostMore(post: CommunityPost) {
    HapticService.selection();
    setPostMenuPost(post);
  }

  async function handleAddComment(postId: string) {
    const text = commentDrafts[postId]?.trim();
    if (!text) {
      return;
    }

    HapticService.selection();
    setPosts(shuffleCommunityPosts((await addCommunityComment(postId, authorName, text)).posts));
    setCommentDrafts((current) => ({ ...current, [postId]: "" }));
  }

  async function handleCreatePost(input: ComposerInput) {
    const nextPosts = await createCommunityPost({
      authorName,
      title: input.title,
      body: input.body,
      categories: input.categories,
      imageUris: input.media.map(item => item.uri),
      mediaTypes: input.media.map(item => item.type),
      preparationSignal: input.preparationSignal,
      onPreparationProgress: input.onPreparationProgress,
      onMediaProgress: input.onMediaProgress,
      audience: input.audience
    });

    setPosts(shuffleCommunityPosts(nextPosts));
    setActiveTab("posts");
    setComposerOpen(false);
    setStatus(t("community.posted", { defaultValue: "Posted to the community." }));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main", { screen: "Today" })} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color="#64748B" size={24} strokeWidth={2.5} />
          </Pressable>
          <View style={styles.headerTitleIcon}>
            <UsersRound color="#0A1E3D" size={20} strokeWidth={2.6} />
          </View>
          <Text style={styles.headerTitle}>{t("community.hubTitle", { defaultValue: "Hub" })}</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Bell color="#64748B" size={21} strokeWidth={2.4} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.more", { defaultValue: "More" })} onPress={() => setTabMenuOpen((open) => !open)} style={({ pressed }) => [styles.iconButton, tabMenuOpen && styles.iconButtonActive, pressed && styles.pressed]}>
            <MoreHorizontal color={tabMenuOpen ? "#FFFFFF" : "#64748B"} size={22} strokeWidth={2.6} />
          </Pressable>
        </View>

        {tabMenuOpen ? (
          <View style={styles.sectionMenu}>
            {feedTabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    HapticService.selection();
                    setActiveTab(tab.id);
                    setTabMenuOpen(false);
                  }}
                  style={({ pressed }) => [styles.sectionMenuItem, selected && styles.sectionMenuItemActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.sectionMenuText, selected && styles.sectionMenuTextActive]}>{t(tab.labelKey, { defaultValue: tab.defaultLabel })}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadFeed("refresh")} tintColor="#3B82F6" />}
        contentContainerStyle={styles.content}
      >
        {status ? <Text style={styles.statusText}>{status}</Text> : null}

        <CommunityHubTabs activeTab={activeHubTab} onSelect={(tab) => {
          HapticService.selection();
          setActiveHubTab(tab);
        }} />

        {activeHubTab === "feed" && loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#3B82F6" />
            <Text style={styles.loadingText}>{t("community.loadingPosts", { defaultValue: "Loading community posts..." })}</Text>
          </View>
        ) : null}

        {activeHubTab === "feed" && !loading && activeTab === "posts" ? (
          <>
            <QuoteHeroCard
              quote={quoteOfDay}
              liked={likedQuoteIds.includes(quoteOfDay.id)}
              saved={savedQuoteIds.includes(quoteOfDay.id)}
              onLike={() => handleQuoteLike(quoteOfDay.id)}
              onSave={() => handleQuoteSave(quoteOfDay.id)}
              onShare={() => handleShareQuote(quoteOfDay)}
            />
            {postsWithQuotes.length ? postsWithQuotes.map((item) => item.type === "post" ? (
              <CommunityPostCard
                key={item.id}
                post={item.post}
                commentDraft={commentDrafts[item.post.id] ?? ""}
                onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [item.post.id]: text }))}
                onLike={() => handleLike(item.post.id)}
                onSave={() => handleSave(item.post.id)}
                onShare={() => handleRepostPost(item.post)}
                onAddComment={() => handleAddComment(item.post.id)}
                onMore={() => handlePostMore(item.post)}
                onAuthorPress={() => navigation.navigate("UserProfile", { userId: item.post.userId ?? item.post.id })}
              />
            ) : (
              <QuoteCard
                key={item.id}
                quote={item.quote}
                liked={likedQuoteIds.includes(item.quote.id)}
                saved={savedQuoteIds.includes(item.quote.id)}
                onLike={() => handleQuoteLike(item.quote.id)}
                onSave={() => handleQuoteSave(item.quote.id)}
                onShare={() => handleShareQuote(item.quote)}
              />
            )) : (
              <CommunityEmptyState text={t("community.noCategoryPosts", { defaultValue: "No posts in this category yet. Start the conversation with a quick update." })} />
            )}
          </>
        ) : null}

        {activeHubTab === "feed" && !loading && activeTab === "motivation" ? (
          <>
            <View style={styles.filterGrid}>
              {quoteCategories.map((category) => {
                const selected = selectedQuoteCategory === category.id;
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      HapticService.selection();
                      setSelectedQuoteCategory(category.id);
                    }}
                    style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}
                  >
                    <Text style={[styles.filterText, selected && styles.filterTextActive]}>{t(`community.quoteCategories.${category.id}`, { defaultValue: category.label })}</Text>
                  </Pressable>
                );
              })}
            </View>
            {filteredQuotes.map((quote) => (
              <QuoteCard
                key={quote.id}
                quote={quote}
                liked={likedQuoteIds.includes(quote.id)}
                saved={savedQuoteIds.includes(quote.id)}
                onLike={() => handleQuoteLike(quote.id)}
                onSave={() => handleQuoteSave(quote.id)}
                onShare={() => handleShareQuote(quote)}
              />
            ))}
          </>
        ) : null}

        {activeHubTab === "feed" && !loading && activeTab === "saved" ? (
          <SavedItemsView
            items={savedItems}
            likedQuoteIds={likedQuoteIds}
            onOpen={setSelectedSavedItem}
            onPostLike={handleLike}
            onPostSave={handleSave}
            onPostShare={handleRepostPost}
            onAuthorPress={(post) => navigation.navigate("UserProfile", { userId: post.userId ?? post.id })}
            onQuoteLike={handleQuoteLike}
            onQuoteSave={handleQuoteSave}
            onQuoteShare={handleShareQuote}
          />
        ) : null}

        {activeHubTab === "feed" && !loading && activeTab === "myPosts" ? (
          userPosts.length ? userPosts.map((post) => (
            <CommunityPostCard
              key={post.id}
              post={post}
              commentDraft={commentDrafts[post.id] ?? ""}
              onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [post.id]: text }))}
              onLike={() => handleLike(post.id)}
              onSave={() => handleSave(post.id)}
              onShare={() => handleRepostPost(post)}
              onAddComment={() => handleAddComment(post.id)}
              onMore={() => handlePostMore(post)}
              onAuthorPress={() => navigation.navigate("UserProfile", { userId: post.userId ?? post.id })}
            />
          )) : (
            <CommunityEmptyState text={t("community.noMyPosts", { defaultValue: "You have not posted yet. Share a recipe, workout win, or motivation note with the community." })} />
          )
        ) : null}

        {activeHubTab === "chat" ? (
          <CommunityMessagesPreview
            onOpenThread={(threadId, name, group) => group
              ? navigation.navigate("CommunityChat", { channelId: threadId })
              : navigation.navigate("ChatDetail", { threadId, recipientName: name })}
          />
        ) : null}

        {activeHubTab === "channels" ? (
          <ChannelsPreview
            userId={user?.id ?? "local-user"}
            onOpenChannel={(channelId) => navigation.navigate("ChannelDetail", { channelId })}
            onOpenChannels={() => navigation.navigate("Channels")}
            onCreateChannel={() => navigation.navigate("CreateChannel")}
            onOpenRequests={(channelId) => navigation.navigate("ChannelRequests", { channelId })}
            onOpenDashboard={(channelId) => navigation.navigate("ChannelOwnerDashboard", { channelId })}
          />
        ) : null}

        {hubRelease.live && activeHubTab === "live" ? (
          <CommunityCompactPanel
            title="Live Now: Sarah's HIIT Class"
            subtitle="1.2k members watching a 30-minute burn session."
            icon={<Radio color="#EF4444" size={24} strokeWidth={2.6} />}
            primaryLabel="Watch"
            secondaryLabel="Creator"
            onPrimary={() => Alert.alert("No active broadcast", "Choose an active live session from the current HUB screen.")}
            onSecondary={() => navigation.navigate("CreatorProfile", { creatorId: "sarah-fit" })}
            stats={[["1.2k", "watching"], ["24", "new"], ["30m", "class"]]}
          />
        ) : null}

        {hubRelease.creators && activeHubTab === "creators" ? (
          <CommunityCompactPanel
            title="Featured Creators"
            subtitle="Follow trainers, unlock premium posts, and message coaches."
            icon={<UsersRound color="#8B5CF6" size={24} strokeWidth={2.6} />}
            primaryLabel="Open Sarah"
            secondaryLabel="Messages"
            onPrimary={() => navigation.navigate("CreatorProfile", { creatorId: "sarah-fit" })}
            onSecondary={() => navigation.navigate("DirectMessages")}
            stats={[["12.4k", "members"], ["847", "premium"], ["142", "VIP"]]}
          />
        ) : null}

      </ScrollView>

      {activeHubTab === "feed" ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t("community.createPost", { defaultValue: "Create Post" })} onPress={() => setComposerOpen(true)} style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabGradient}>
            <Plus color="#ffffff" size={24} strokeWidth={2.7} />
          </LinearGradient>
        </Pressable>
      ) : null}

      <CreatePostModal visible={composerOpen} authorName={authorName} onClose={() => setComposerOpen(false)} onCreate={handleCreatePost} />
      <SavedDetailModal item={selectedSavedItem} onClose={() => setSelectedSavedItem(null)} />
      <PostActionsSheet
        post={postMenuPost}
        onClose={() => setPostMenuPost(null)}
        onViewCreator={(post) => {
          setPostMenuPost(null);
          navigation.navigate("UserProfile", { userId: post.userId ?? post.id });
        }}
        onRepost={handleRepostPost}
        onToggleSave={async (post) => {
          await handleSave(post.id);
          setPostMenuPost(null);
        }}
        onExternalShare={async (post) => {
          setPostMenuPost(null);
          await handleExternalSharePost(post);
        }}
        onReport={(post) => {
          setPostMenuPost(null);
          setStatus(t("community.reportedPost", { defaultValue: "Thanks. We will review this post." }));
        }}
      />
    </SafeAreaView>
  );
}

function CommunityHubTabs({ activeTab, onSelect }: { activeTab: CommunityHubTab; onSelect: (tab: CommunityHubTab) => void }) {
  return (
    <View style={styles.hubTabRow}>
      {communityHubTabs.filter(tab => hubFeatureVisible(tab.id)).map((tab) => {
        const selected = activeTab === tab.id;
        const Icon = tab.icon;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(tab.id)}
            style={({ pressed }) => [styles.hubTabPill, selected && styles.hubTabPillActive, pressed && styles.pressed]}
          >
            <Icon color={selected ? "#FFFFFF" : "#64748B"} size={16} strokeWidth={2.6} />
            <Text style={[styles.hubTabText, selected && styles.hubTabTextActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function CommunityMessagesPreview({ onOpenThread }: { onOpenThread: (threadId: string, name: string, group?: boolean) => void }) {
  const [activeInbox, setActiveInbox] = useState<"private" | "groups" | "archived">("private");
  const visibleThreads = communityMessageThreads.filter((thread) => {
    if (activeInbox === "groups") {
      return thread.group;
    }
    if (activeInbox === "archived") {
      return thread.archived;
    }

    return !thread.group && !thread.archived;
  });

  return (
    <View style={styles.inboxSurface}>
      <View style={styles.inboxSegments}>
        {[
          { id: "private", label: "Private", icon: MessageCircle },
          { id: "groups", label: "Groups", icon: UsersRound },
          { id: "archived", label: "Archived", icon: Archive }
        ].map((tab) => {
          const selected = activeInbox === tab.id;
          const Icon = tab.icon;
          return (
            <Pressable key={tab.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setActiveInbox(tab.id as "private" | "groups" | "archived")} style={({ pressed }) => [styles.inboxSegment, selected && styles.inboxSegmentActive, pressed && styles.pressed]}>
              <Icon color={selected ? "#FFFFFF" : "#64748B"} size={14} strokeWidth={2.5} />
              <Text style={[styles.inboxSegmentText, selected && styles.inboxSegmentTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.previewThreadList}>
        {visibleThreads.length ? visibleThreads.map((thread) => (
          <Pressable key={thread.id} accessibilityRole="button" onPress={() => onOpenThread(thread.id, thread.name, thread.group)} style={({ pressed }) => [styles.previewThreadRow, pressed && styles.pressed]}>
            <Image source={{ uri: thread.avatar }} style={styles.previewAvatar} />
            <View style={styles.previewThreadCopy}>
              <View style={styles.previewThreadNameRow}>
                <Text style={styles.previewThreadName} numberOfLines={1}>{thread.name}</Text>
                {thread.verified ? (
                  <View style={styles.smallVerifiedBadge}>
                    <BadgeCheck color="#FFFFFF" size={10} strokeWidth={3} />
                  </View>
                ) : null}
              </View>
              <Text style={styles.previewThreadRole}>{thread.role}</Text>
              <Text style={styles.previewThreadMessage} numberOfLines={1}>{thread.message}</Text>
            </View>
            {thread.unread ? <View style={styles.previewUnread}><Text style={styles.previewUnreadText}>{thread.unread}</Text></View> : null}
          </Pressable>
        )) : (
          <View style={styles.emptyInboxPreview}>
            <Text style={styles.emptyInboxTitle}>No archived chats yet</Text>
            <Text style={styles.emptyInboxText}>Older or muted conversations will appear here.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function ChannelsPreview({
  userId,
  onOpenChannel,
  onOpenChannels,
  onCreateChannel,
  onOpenRequests,
  onOpenDashboard
}: {
  userId: string;
  onOpenChannel: (channelId: string) => void;
  onOpenChannels: () => void;
  onCreateChannel: () => void;
  onOpenRequests: (channelId: string) => void;
  onOpenDashboard: (channelId: string) => void;
}) {
  const [channels, setChannels] = useState<Channel[]>([]);

  useEffect(() => {
    let mounted = true;

    void loadChannels(userId).then((nextChannels) => {
      if (mounted) {
        setChannels(nextChannels);
      }
    });

    return () => {
      mounted = false;
    };
  }, [userId]);

  const ownedChannels = channels.filter((channel) => channel.isOwner);
  const joinedChannels = channels.filter((channel) => channel.isJoined || channel.isOwner).slice(0, 3);
  const trendingChannels = [...channels].sort((a, b) => b.memberCount - a.memberCount).slice(0, 3);

  return (
    <View style={styles.channelsSurface}>
      <View style={styles.channelsHero}>
        <View style={styles.channelsHeroIcon}>
          <BookOpen color="#3B82F6" size={22} strokeWidth={2.6} />
        </View>
        <View style={styles.hubPanelCopy}>
          <Text style={styles.hubPanelTitle}>Peefit Channels</Text>
          <Text style={styles.hubPanelSubtitle}>Owner-led education spaces for nutrition, movement, recovery, and challenges.</Text>
        </View>
      </View>

      <View style={styles.hubPreviewStats}>
        <View style={styles.hubStatPill}>
          <Text style={styles.hubStatValue}>{channels.length}</Text>
          <Text style={styles.hubStatLabel}>channels</Text>
        </View>
        <View style={styles.hubStatPill}>
          <Text style={styles.hubStatValue}>{ownedChannels.length}</Text>
          <Text style={styles.hubStatLabel}>owned</Text>
        </View>
        <View style={styles.hubStatPill}>
          <Text style={styles.hubStatValue}>1k</Text>
          <Text style={styles.hubStatLabel}>educator</Text>
        </View>
      </View>

      <View style={styles.channelsActions}>
        <Pressable accessibilityRole="button" onPress={onCreateChannel} style={({ pressed }) => [styles.channelCreateButton, pressed && styles.pressed]}>
          <Plus color="#FFFFFF" size={16} strokeWidth={3} />
          <Text style={styles.channelCreateText}>Create</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onOpenChannels} style={({ pressed }) => [styles.channelBrowseButton, pressed && styles.pressed]}>
          <Text style={styles.channelBrowseText}>Browse All</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Joined</Text>
        <Text style={styles.sectionMeta}>{joinedChannels.length}</Text>
      </View>
      {joinedChannels.map((channel) => (
        <CommunityChannelRow
          key={channel.id}
          channel={channel}
          onPress={() => onOpenChannel(channel.id)}
          onOwnerAction={() => onOpenDashboard(channel.id)}
        />
      ))}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Trending</Text>
        <Text style={styles.sectionMeta}>Discover</Text>
      </View>
      {trendingChannels.map((channel) => (
        <CommunityChannelRow
          key={`trending-${channel.id}`}
          channel={channel}
          onPress={() => onOpenChannel(channel.id)}
          onOwnerAction={() => channel.isOwner ? onOpenRequests(channel.id) : onOpenChannel(channel.id)}
        />
      ))}
    </View>
  );
}

function CommunityChannelRow({ channel, onPress, onOwnerAction }: { channel: Channel; onPress: () => void; onOwnerAction: () => void }) {
  const level = getEducatorLevel(channel.memberCount);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.communityChannelRow, pressed && styles.pressed]}>
      <Image source={{ uri: channel.avatarImage }} style={styles.communityChannelAvatar} />
      <View style={styles.previewThreadCopy}>
        <View style={styles.previewThreadNameRow}>
          <Text style={styles.previewThreadName} numberOfLines={1}>{channel.title}</Text>
          {channel.educatorEligible ? <ShieldCheck color="#3B82F6" size={14} strokeWidth={2.6} /> : channel.isVerified ? <BadgeCheck color="#3B82F6" size={14} strokeWidth={2.6} /> : null}
        </View>
        <Text style={styles.previewThreadRole}>{channel.handle} - {formatChannelCount(channel.memberCount)} members</Text>
        <Text style={styles.previewThreadMessage} numberOfLines={1}>{level.name} - {channel.category}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={(event) => {
        event.stopPropagation();
        onOwnerAction();
      }} style={styles.channelMiniButton}>
        <Text style={styles.channelMiniButtonText}>{channel.isOwner ? "Tools" : channel.isJoined ? "Open" : "Join"}</Text>
      </Pressable>
    </Pressable>
  );
}

function CommunityCompactPanel({
  title,
  subtitle,
  icon,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  stats
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  primaryLabel: string;
  secondaryLabel: string;
  onPrimary: () => void;
  onSecondary: () => void;
  stats: Array<[string, string]>;
}) {
  return (
    <View style={styles.hubPanel}>
      <View style={styles.hubPanelHeader}>
        <View style={styles.hubPanelIcon}>{icon}</View>
        <View style={styles.hubPanelCopy}>
          <Text style={styles.hubPanelTitle}>{title}</Text>
          <Text style={styles.hubPanelSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <View style={styles.hubPreviewStats}>
        {stats.map(([value, label]) => (
          <View key={label} style={styles.hubStatPill}>
            <Text style={styles.hubStatValue}>{value}</Text>
            <Text style={styles.hubStatLabel}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.hubPanelActions}>
        <Pressable accessibilityRole="button" onPress={onSecondary} style={({ pressed }) => [styles.hubSecondaryButton, pressed && styles.pressed]}>
          <Text style={styles.hubSecondaryText}>{secondaryLabel}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onPrimary} style={({ pressed }) => [styles.hubPrimaryButton, pressed && styles.fabPressed]}>
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hubPrimaryGradient}>
            <Text style={styles.hubPrimaryText}>{primaryLabel}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

function CommunityPostCard({
  post,
  commentDraft,
  onCommentDraftChange,
  onLike,
  onSave,
  onShare,
  onAddComment,
  onMore,
  onAuthorPress
}: {
  post: CommunityPost;
  commentDraft: string;
  onCommentDraftChange: (text: string) => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onAddComment: () => void;
  onMore: () => void;
  onAuthorPress: () => void;
}) {
  const { t } = useTranslation();
  const commentInputRef = useRef<TextInput>(null);
  const categories = post.categories?.length ? post.categories : [post.category];
  const category = categories.map((item) => t(categoryKeys[item], { defaultValue: item })).join(" + ");
  const latestComment = post.comments.at(-1);
  const quotePost = post.category === "Motivation";

  return (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <Pressable accessibilityRole="button" onPress={onAuthorPress} style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
          {post.avatarUrl ? <Image source={{ uri: post.avatarUrl }} style={styles.avatarImage} /> : <Text style={styles.avatarEmoji}>{getFruitEmoji(post.authorName)}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onAuthorPress} style={({ pressed }) => [styles.authorInfo, pressed && styles.pressed]}>
          <Text numberOfLines={1} style={styles.authorName}>{post.authorName}</Text>
          <Text style={styles.postMeta}>
            {t("community.timeAgo", { time: formatCommunityTime(post.createdAt), defaultValue: `${formatCommunityTime(post.createdAt)} ago` })} <Text style={styles.metaDot}>-</Text> <Text style={styles.categoryText}>{category}</Text>
          </Text>
          {post.repostedFrom ? <Text style={styles.repostMeta}>Reposted from {post.repostedFrom}</Text> : null}
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onMore} style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}>
          <MoreHorizontal color="#64748B" size={21} strokeWidth={2.4} />
        </Pressable>
      </View>

      <View style={styles.postBody}>
        {quotePost ? <Text style={styles.quoteTitle}>"{post.title}"</Text> : <Text style={styles.postTitle}>{post.title}</Text>}
        <Text style={styles.postText}>{post.body}</Text>
      </View>

      {post.imageUrl ? (
        <View style={styles.mediaFrame}>
          <Image source={{ uri: post.imageUrl }} style={styles.mediaImage} />
        </View>
      ) : null}

      {latestComment ? (
        <View style={styles.commentPreview}>
          <Text style={styles.commentAuthor}>{latestComment.authorName}</Text>
          <Text numberOfLines={2} style={styles.commentText}>{latestComment.text}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.actionLeft}>
          <Pressable accessibilityRole="button" onPress={onLike} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
            <Heart color={post.liked ? "#EF4444" : "#64748B"} fill={post.liked ? "#EF4444" : "transparent"} size={20} strokeWidth={2.4} />
            <Text style={[styles.actionText, post.liked && styles.actionTextLiked]}>{formatCount(post.likes)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => commentInputRef.current?.focus()} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
            <MessageCircle color="#64748B" size={20} strokeWidth={2.4} />
            <Text style={styles.actionText}>{post.comments.length}</Text>
          </Pressable>
        </View>
        <View style={styles.actionRight}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("community.repostToFeed", { defaultValue: "Repost to your feed" })} onPress={onShare} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
            <Repeat2 color="#64748B" size={20} strokeWidth={2.4} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onSave} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
            <Bookmark color={post.saved ? "#3B82F6" : "#64748B"} fill={post.saved ? "#3B82F6" : "transparent"} size={20} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>

      <View style={styles.commentComposer}>
        <TextInput ref={commentInputRef} value={commentDraft} onChangeText={onCommentDraftChange} placeholder={t("community.addSupportiveComment", { defaultValue: "Add a supportive comment..." })} placeholderTextColor="#94A3B8" style={styles.commentInput} />
        <Pressable accessibilityRole="button" onPress={onAddComment} style={({ pressed }) => [styles.commentSend, pressed && styles.pressed]}>
          <Send color="#ffffff" size={15} strokeWidth={2.6} />
        </Pressable>
      </View>
    </View>
  );
}

function QuoteHeroCard({ quote, liked, saved, onLike, onSave, onShare }: QuoteCardProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.quoteHero}>
      <Image source={{ uri: quote.image }} style={styles.quoteHeroImage} />
      <LinearGradient colors={["rgba(10,30,61,0.08)", "rgba(10,30,61,0.72)"]} style={styles.quoteOverlay} />
      <View style={styles.quoteHeroContent}>
        <Text style={styles.quoteBadge}>{t("community.quoteOfTheDay", { defaultValue: "Quote of the Day" })}</Text>
        <Text style={styles.quoteHeroText}>"{t(`quotes.${quote.id}`, { defaultValue: quote.text })}"</Text>
        <Text style={styles.quoteAuthor}>- {quote.author}</Text>
        <QuoteActions liked={liked} saved={saved} onLike={onLike} onSave={onSave} onShare={onShare} light />
      </View>
    </View>
  );
}

type QuoteCardProps = {
  quote: MotivationQuote;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
};

function QuoteCard({ quote, liked, saved, onLike, onSave, onShare }: QuoteCardProps) {
  const { t } = useTranslation();
  const category = quoteCategories.find((item) => item.id === quote.category);

  return (
    <View style={styles.quoteCard}>
      <Image source={{ uri: quote.image }} style={styles.quoteCardImage} />
      <View style={styles.quoteCardContent}>
        <Text style={styles.quoteCardCategory}>{t(`community.quoteCategories.${category?.id ?? quote.category}`, { defaultValue: category?.label ?? quote.category })}</Text>
        <Text style={styles.quoteCardText}>"{t(`quotes.${quote.id}`, { defaultValue: quote.text })}"</Text>
        <Text style={styles.quoteCardAuthor}>- {quote.author}</Text>
      </View>
      <QuoteActions liked={liked} saved={saved} onLike={onLike} onSave={onSave} onShare={onShare} />
    </View>
  );
}

function QuoteActions({ liked, saved, onLike, onSave, onShare, light = false }: Omit<QuoteCardProps, "quote"> & { light?: boolean }) {
  const iconColor = light ? "rgba(255,255,255,0.82)" : "#64748B";
  const textColor = light ? "#FFFFFF" : "#64748B";

  return (
    <View style={styles.quoteActions}>
      <View style={styles.actionLeft}>
        <Pressable accessibilityRole="button" onPress={onLike} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
          <Heart color={liked ? "#EF4444" : iconColor} fill={liked ? "#EF4444" : "transparent"} size={18} strokeWidth={2.4} />
          <Text style={[styles.actionText, { color: liked ? "#EF4444" : textColor }]}>{liked ? "Liked" : "Like"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onShare} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
          <Share2 color={iconColor} size={18} strokeWidth={2.4} />
          <Text style={[styles.actionText, { color: textColor }]}>Share</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={onSave} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
        <Bookmark color={saved ? "#3B82F6" : iconColor} fill={saved ? "#3B82F6" : "transparent"} size={19} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

function SavedItemsView({
  items,
  likedQuoteIds,
  onOpen,
  onPostLike,
  onPostSave,
  onPostShare,
  onAuthorPress,
  onQuoteLike,
  onQuoteSave,
  onQuoteShare
}: {
  items: SavedCommunityItem[];
  likedQuoteIds: number[];
  onOpen: (item: SavedCommunityItem) => void;
  onPostLike: (postId: string) => void;
  onPostSave: (postId: string) => void;
  onPostShare: (post: CommunityPost) => void;
  onAuthorPress: (post: CommunityPost) => void;
  onQuoteLike: (quoteId: number) => void;
  onQuoteSave: (quoteId: number) => void;
  onQuoteShare: (quote: MotivationQuote) => void;
}) {
  const { t } = useTranslation();

  if (!items.length) {
    return <CommunityEmptyState text={t("community.savedEmpty", { defaultValue: "Save posts and quotes you love. They will appear here." })} />;
  }

  return (
    <View>
      {items.map((item) => item.type === "post" ? (
        <Pressable key={item.id} accessibilityRole="button" onPress={() => onOpen(item)} style={({ pressed }) => [pressed && styles.pressed]}>
          <CommunityPostCard
            post={item.post}
            commentDraft=""
            onCommentDraftChange={() => undefined}
            onLike={() => onPostLike(item.post.id)}
            onSave={() => onPostSave(item.post.id)}
            onShare={() => onPostShare(item.post)}
            onAddComment={() => undefined}
            onMore={() => onOpen(item)}
            onAuthorPress={() => onAuthorPress(item.post)}
          />
        </Pressable>
      ) : (
        <Pressable key={item.id} accessibilityRole="button" onPress={() => onOpen(item)} style={({ pressed }) => [pressed && styles.pressed]}>
          <QuoteCard quote={item.quote} liked={likedQuoteIds.includes(item.quote.id)} saved onLike={() => onQuoteLike(item.quote.id)} onSave={() => onQuoteSave(item.quote.id)} onShare={() => onQuoteShare(item.quote)} />
        </Pressable>
      ))}
    </View>
  );
}

function CommunityEmptyState({ text }: { text: string }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>Nothing here yet</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

function SavedDetailModal({ item, onClose }: { item: SavedCommunityItem | null; onClose: () => void }) {
  const { t } = useTranslation();
  const title = item?.type === "quote" ? t(`quotes.${item.quote.id}`, { defaultValue: item.quote.text }) : item?.post.title;
  const body = item?.type === "quote" ? `- ${item.quote.author}` : item?.post.body;
  const image = item?.type === "quote" ? item.quote.image : item?.post.imageUrl;

  return (
    <Modal visible={Boolean(item)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{item?.type === "quote" ? t("community.savedQuote", { defaultValue: "Saved Quote" }) : t("community.savedPost", { defaultValue: "Saved Post" })}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}>
              <X color="#64748B" size={20} strokeWidth={2.6} />
            </Pressable>
          </View>
          {image ? <Image source={{ uri: image }} style={styles.detailImage} /> : null}
          <Text style={styles.detailTitle}>{item?.type === "quote" ? `"${title}"` : title}</Text>
          <Text style={styles.detailBody}>{body}</Text>
        </View>
      </View>
    </Modal>
  );
}

function PostActionsSheet({
  post,
  onClose,
  onViewCreator,
  onRepost,
  onToggleSave,
  onExternalShare,
  onReport
}: {
  post: CommunityPost | null;
  onClose: () => void;
  onViewCreator: (post: CommunityPost) => void;
  onRepost: (post: CommunityPost) => void;
  onToggleSave: (post: CommunityPost) => void;
  onExternalShare: (post: CommunityPost) => void;
  onReport: (post: CommunityPost) => void;
}) {
  const { t } = useTranslation();

  return (
    <Modal visible={Boolean(post)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.actionSheetOverlay} onPress={onClose}>
        <Pressable style={styles.actionSheetCard} onPress={(event) => event.stopPropagation()}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleWrap}>
              <Text style={styles.modalTitle}>{t("community.postActions", { defaultValue: "Post Actions" })}</Text>
              <Text numberOfLines={1} style={styles.modalSubtitle}>{post?.title}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}>
              <X color="#64748B" size={20} strokeWidth={2.6} />
            </Pressable>
          </View>

          {post ? (
            <View style={styles.actionSheetList}>
              <PostActionRow icon={<UsersRound color="#3B82F6" size={21} strokeWidth={2.5} />} title={t("community.viewCreator", { defaultValue: "View Creator" })} subtitle={post.authorName} onPress={() => onViewCreator(post)} />
              <PostActionRow icon={<Repeat2 color="#10B981" size={21} strokeWidth={2.5} />} title={t("community.repostToFeed", { defaultValue: "Repost to your feed" })} subtitle={t("community.repostHint", { defaultValue: "Share this post with your followers inside Peefit." })} onPress={() => onRepost(post)} />
              <PostActionRow icon={<Bookmark color="#8B5CF6" size={21} strokeWidth={2.5} />} title={post.saved ? t("community.unsavePost", { defaultValue: "Unsave Post" }) : t("community.savePost", { defaultValue: "Save Post" })} subtitle={t("community.savePostHint", { defaultValue: "Keep this post in your saved collection." })} onPress={() => onToggleSave(post)} />
              <PostActionRow icon={<Share2 color="#64748B" size={21} strokeWidth={2.5} />} title={t("common.share", { defaultValue: "Share outside Peefit" })} subtitle={t("community.externalShareHint", { defaultValue: "Use your phone share sheet." })} onPress={() => onExternalShare(post)} />
              <PostActionRow icon={<Flag color="#EF4444" size={21} strokeWidth={2.5} />} title={t("community.reportPost", { defaultValue: "Report Post" })} subtitle={t("community.reportPostHint", { defaultValue: "Tell us if something feels unsafe or misleading." })} onPress={() => onReport(post)} danger />
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PostActionRow({ icon, title, subtitle, onPress, danger = false }: { icon: ReactNode; title: string; subtitle: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionSheetRow, pressed && styles.pressed]}>
      <View style={[styles.actionSheetIcon, danger && styles.actionSheetIconDanger]}>{icon}</View>
      <View style={styles.actionSheetCopy}>
        <Text style={[styles.actionSheetTitle, danger && styles.actionSheetTitleDanger]}>{title}</Text>
        <Text numberOfLines={1} style={styles.actionSheetSubtitle}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

function CreatePostModal({
  visible,
  authorName,
  onClose,
  onCreate
}: {
  visible: boolean;
  authorName: string;
  onClose: () => void;
  onCreate: (input: ComposerInput) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [categories, setCategories] = useState<Array<Exclude<CommunityCategory, "All">>>(["Motivation"]);
  const [media, setMedia] = useState<ComposerMedia[]>([]);
  const publication = usePostPublicationProgress();
  const submitLock = useRef(false);
  const [saving, setSaving] = useState(false);
  const { profile: currentProfile } = useProfile();
  const { settings: privacySettings } = usePrivacySettings(currentProfile.id);
  const [audience, setAudience] = useState<AudienceSelection>(privacySettings.defaultPostAudience);
  const [audiencePickerOpen, setAudiencePickerOpen] = useState(false);

  async function addImage() {
    if (submitLock.current || media.length >= MAX_POST_MEDIA) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_POST_MEDIA - media.length,
      quality: 0.82
    });

    if (!result.canceled) {
      setMedia((current) => [...current, ...result.assets.map((asset) => ({ uri: asset.uri, type: "image" as const }))].slice(0, MAX_POST_MEDIA));
    }
  }

  async function addVideo() {
    if (submitLock.current || media.length >= MAX_POST_MEDIA) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("fuel.photoPermissionTitle", { defaultValue: "Photo access needed" }), t("fuel.photoPermissionMessage", { defaultValue: "Please allow photo access to choose meal images." }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_POST_MEDIA - media.length,
      quality: 0.8
    });

    if (!result.canceled) {
      setMedia(current => [...current, ...result.assets.map(asset => ({ uri: asset.uri, type: "video" as const }))].slice(0, MAX_POST_MEDIA));
    }
  }

  function applyIdea(idea: string) {
    setTitle((current) => current || idea);
    setBody((current) => current || `Sharing a quick ${idea.toLowerCase()} with the Peefit community.`);
  }

  function toggleCategory(category: Exclude<CommunityCategory, "All">) {
    setCategories((current) => {
      if (current.includes(category)) {
        const nextCategories = current.filter((item) => item !== category);
        return nextCategories.length ? nextCategories : current;
      }

      return [...current, category];
    });
  }

  async function submit() {
    if (submitLock.current || !title.trim() || !body.trim()) {
      return;
    }

    submitLock.current = true;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        body: body.trim(),
        categories,
        media,
        ...publication.start(),
        audience
      });
      setTitle("");
      setBody("");
      setCategories(["Motivation"]);
      setMedia([]);
    } catch (error) {
      Alert.alert(chatT("postPublishTitle"), postPublicationErrorMessage(error));
    } finally {
      submitLock.current = false;
      publication.finish();
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={saving ? () => undefined : onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={saving ? undefined : onClose} style={styles.modalOverlay}>
        <Pressable style={styles.modalCard}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleWrap}>
              <Text style={styles.modalTitle}>{t("community.createPost", { defaultValue: "Create Post" })}</Text>
              <Text style={styles.modalSubtitle}>{authorName}</Text>
            </View>
            <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}>
              <X color="#64748B" size={20} strokeWidth={2.6} />
            </Pressable>
          </View>

          <View style={styles.modalCategoryGrid}>
            {postCategories.map((item) => {
              const selected = categories.includes(item);
              return (
                <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => toggleCategory(item)} style={[styles.modalCategoryPill, selected && styles.modalCategoryPillActive]}>
                  <Text style={[styles.modalCategoryText, selected && styles.modalCategoryTextActive]}>{t(categoryKeys[item], { defaultValue: item })}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.ideaGrid}>
            {postIdeas.map((idea) => (
              <Pressable key={idea} accessibilityRole="button" onPress={() => applyIdea(idea)} style={styles.ideaPill}>
                <Text style={styles.ideaText}>{idea}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput editable={!saving} value={title} onChangeText={setTitle} placeholder={t("community.postTitlePlaceholder", { defaultValue: "Post title" })} placeholderTextColor="#94A3B8" style={styles.input} />
          <TextInput editable={!saving} value={body} onChangeText={setBody} placeholder={t("community.postPlaceholder", { defaultValue: "Share a recipe, workout win, or motivation note..." })} placeholderTextColor="#94A3B8" multiline style={[styles.input, styles.bodyInput]} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}><Text style={{ color: "#475569", fontWeight: "700" }}>Who can see this?</Text><AudienceChip value={audience} onPress={() => setAudiencePickerOpen(true)} /></View>

          <PostPublicationProgress status={publication.status} cancel={publication.cancel} />
          {media.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imagePreviewRow}>
              {media.map((item, index) => (
                <View key={item.uri + index} style={styles.imagePreview}>
                  {item.type === "image" ? <Image source={{ uri: item.uri }} style={styles.imagePreviewImage} /> : <Video color="#7035D6" size={32} />}
                  <Pressable accessibilityRole="button" disabled={saving} onPress={() => setMedia((current) => current.filter((_, i) => i !== index))} style={styles.imageRemove}>
                    <X color="#ffffff" size={13} strokeWidth={3} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable accessibilityRole="button" disabled={saving || media.length >= MAX_POST_MEDIA} onPress={addImage} style={({ pressed }) => [styles.addImageButton, pressed && styles.pressed]}>
              <ImagePlus color="#3B82F6" size={18} strokeWidth={2.4} />
              <Text style={styles.addImageText}>{t("community.addImages", { defaultValue: "Images" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving || media.length >= MAX_POST_MEDIA} onPress={addVideo} style={({ pressed }) => [styles.addImageButton, pressed && styles.pressed]}>
              <Video color="#3B82F6" size={18} strokeWidth={2.4} />
              <Text style={styles.addImageText}>{t("community.addVideo", { defaultValue: "Video" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving || !title.trim() || !body.trim()} onPress={submit} style={({ pressed }) => [styles.submitButton, (!title.trim() || !body.trim()) && styles.submitButtonDisabled, pressed && styles.pressed]}>
              <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.submitGradient}>
                {saving ? <Text style={styles.submitText}>{t("common.saving", { defaultValue: "Saving..." })}</Text> : (
                  <>
                    <Text style={styles.submitText}>{t("community.post", { defaultValue: "Post" })}</Text>
                    <Send color="#ffffff" size={15} strokeWidth={2.5} />
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
      <AudiencePickerSheet visible={audiencePickerOpen} value={audience} defaultValue={privacySettings.defaultPostAudience} onClose={() => setAudiencePickerOpen(false)} onChange={setAudience} />
    </Modal>
  );
}

function buildPostsWithInlineQuotes(posts: CommunityPost[], quotes: MotivationQuote[]): CommunityFeedItem[] {
  if (!posts.length) {
    return [];
  }

  const selectedQuotes = shuffleArray(quotes).slice(0, 3);
  const items: CommunityFeedItem[] = [];
  let quoteIndex = 0;

  posts.forEach((post, index) => {
    items.push({ id: `post-${post.id}`, type: "post", post });
    if ((index + 1) % 3 === 0 && quoteIndex < selectedQuotes.length) {
      const quote = selectedQuotes[quoteIndex];
      items.push({ id: `quote-${quote.id}-${quoteIndex}`, type: "quote", quote });
      quoteIndex += 1;
    }
  });

  return items;
}

function shuffleCommunityPosts(posts: CommunityPost[]) {
  return shuffleArray(posts);
}

function shuffleArray<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

function formatCount(value: number) {
  if (value >= 1000) {
    return `${Number.parseFloat((value / 1000).toFixed(1))}k`;
  }

  return `${value}`;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 64,
    position: "relative",
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  iconButtonActive: {
    backgroundColor: "#0A1E3D"
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sectionMenu: {
    position: "absolute",
    top: 58,
    right: 16,
    zIndex: 30,
    width: 174,
    overflow: "hidden",
    padding: 6,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.98)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 10
  },
  sectionMenuItem: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 13
  },
  sectionMenuItemActive: {
    backgroundColor: "#0A1E3D"
  },
  sectionMenuText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  sectionMenuTextActive: {
    color: "#FFFFFF"
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  headerTitleIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.76)"
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 230
  },
  hubTabRow: {
    flexDirection: "row",
    gap: 5,
    paddingBottom: 12
  },
  hubTabPill: {
    flex: 1,
    minWidth: 0,
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 3,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1
  },
  hubTabPillActive: {
    backgroundColor: "#0A1E3D",
    borderColor: "#0A1E3D"
  },
  hubTabText: {
    color: "#64748B",
    fontSize: 8.5,
    fontWeight: "900",
    lineHeight: 12,
    textAlign: "center"
  },
  hubTabTextActive: {
    color: "#FFFFFF"
  },
  hubPanel: {
    overflow: "hidden",
    padding: 16,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 6
  },
  channelsSurface: {
    gap: 10,
    padding: 14,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 5
  },
  channelsHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  channelsHeroIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  channelsActions: {
    flexDirection: "row",
    gap: 8
  },
  sectionHeader: {
    minHeight: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
    marginBottom: 4
  },
  sectionTitle: {
    color: "#0A1E3D",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  sectionMeta: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  channelCreateButton: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 14,
    backgroundColor: "#0A1E3D"
  },
  channelCreateText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  channelBrowseButton: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#F0F4F8"
  },
  channelBrowseText: {
    color: "#0A1E3D",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  communityChannelRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  communityChannelAvatar: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: "#E8EDF5"
  },
  channelMiniButton: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  channelMiniButtonText: {
    color: "#3B82F6",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  inboxSurface: {
    gap: 10
  },
  hubPanelHeader: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 14
  },
  hubPanelIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#F0F4F8"
  },
  hubPanelCopy: {
    flex: 1,
    minWidth: 0
  },
  hubPanelTitle: {
    color: "#0A1E3D",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  hubPanelSubtitle: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  inboxSegments: {
    flexDirection: "row",
    gap: 6,
    padding: 5,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  inboxSegment: {
    flex: 1,
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 14
  },
  inboxSegmentActive: {
    backgroundColor: "#0A1E3D"
  },
  inboxSegmentText: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  inboxSegmentTextActive: {
    color: "#FFFFFF"
  },
  previewThreadList: {
    overflow: "hidden",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)"
  },
  previewThreadRow: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  previewAvatar: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: "#E8EDF5"
  },
  previewThreadCopy: {
    flex: 1,
    minWidth: 0
  },
  previewThreadNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  previewThreadName: {
    color: "#0A1E3D",
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  smallVerifiedBadge: {
    width: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#3B82F6"
  },
  previewThreadRole: {
    color: "#3B82F6",
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  previewThreadMessage: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15
  },
  previewUnread: {
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#3B82F6"
  },
  previewUnreadText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900"
  },
  emptyInboxPreview: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 94,
    padding: 16
  },
  emptyInboxTitle: {
    color: "#0A1E3D",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  emptyInboxText: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15,
    textAlign: "center"
  },
  hubPreviewStack: {
    gap: 10,
    marginBottom: 14
  },
  hubPreviewCard: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)"
  },
  hubPreviewEyebrow: {
    color: "#3B82F6",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  hubPreviewTitle: {
    color: "#0A1E3D",
    marginTop: 5,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  hubPreviewStats: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14
  },
  hubStatPill: {
    flex: 1,
    minHeight: 60,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  hubStatValue: {
    color: "#0A1E3D",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21,
    textAlign: "center"
  },
  hubStatLabel: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 12,
    textAlign: "center",
    textTransform: "uppercase"
  },
  hubPanelActions: {
    flexDirection: "row",
    gap: 10
  },
  hubSecondaryButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "#F0F4F8"
  },
  hubSecondaryText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textAlign: "center"
  },
  hubPrimaryButton: {
    flex: 1,
    minHeight: 48,
    overflow: "hidden",
    borderRadius: 16
  },
  hubPrimaryGradient: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12
  },
  hubPrimaryText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textAlign: "center"
  },
  tabGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14
  },
  tabPill: {
    flexBasis: "48%",
    flexGrow: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  tabPillActive: {
    backgroundColor: "#0A1E3D",
    shadowOpacity: 0.2,
    shadowRadius: 24
  },
  tabText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  tabTextActive: {
    color: "#FFFFFF"
  },
  filterGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12
  },
  filterPill: {
    minHeight: 31,
    flexGrow: 1,
    flexBasis: "30%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 3
  },
  filterPillActive: {
    backgroundColor: "#0A1E3D"
  },
  filterText: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textAlign: "center"
  },
  filterTextActive: {
    color: "#FFFFFF"
  },
  statusText: {
    color: "#3B82F6",
    marginBottom: 12,
    paddingHorizontal: 4,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  loadingCard: {
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 16,
    backgroundColor: "#FFFFFF"
  },
  loadingText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  postCard: {
    overflow: "hidden",
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(59,130,246,0.1)",
    borderRadius: 22,
    backgroundColor: "#F8FAFC"
  },
  avatarImage: {
    width: "100%",
    height: "100%"
  },
  avatarEmoji: {
    fontSize: 24
  },
  authorInfo: {
    flex: 1,
    minWidth: 0
  },
  authorName: {
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  postMeta: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
  },
  repostMeta: {
    color: "#10B981",
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  metaDot: {
    color: "#94A3B8"
  },
  categoryText: {
    color: "#3B82F6",
    fontWeight: "900"
  },
  moreButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17
  },
  postBody: {
    marginBottom: 12
  },
  postTitle: {
    color: "#0A1E3D",
    marginBottom: 5,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  quoteTitle: {
    color: "#3B82F6",
    paddingVertical: 8,
    fontSize: 17,
    fontStyle: "italic",
    fontWeight: "900",
    lineHeight: 24,
    textAlign: "center"
  },
  postText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 22
  },
  mediaFrame: {
    width: "100%",
    aspectRatio: 16 / 10,
    overflow: "hidden",
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: "#E8EDF5"
  },
  mediaImage: {
    width: "100%",
    height: "100%"
  },
  commentPreview: {
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  commentAuthor: {
    color: "#0A1E3D",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  commentText: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(10,30,61,0.04)"
  },
  actionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  actionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  actionButton: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 5,
    borderRadius: 8
  },
  actionText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  actionTextLiked: {
    color: "#EF4444"
  },
  iconAction: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8
  },
  commentComposer: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12
  },
  commentInput: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: 13,
    borderRadius: 14,
    color: "#0A1E3D",
    backgroundColor: "#F8FAFC",
    fontSize: 12,
    fontWeight: "700"
  },
  commentSend: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#3B82F6"
  },
  quoteHero: {
    height: 236,
    overflow: "hidden",
    marginBottom: 14,
    borderRadius: 18,
    backgroundColor: "#0A1E3D"
  },
  quoteHeroImage: {
    width: "100%",
    height: "100%"
  },
  quoteOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  quoteHeroContent: {
    position: "absolute",
    right: 16,
    bottom: 16,
    left: 16
  },
  quoteBadge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    color: "#FFFFFF",
    backgroundColor: "rgba(255,255,255,0.16)",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  quoteHeroText: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 26
  },
  quoteAuthor: {
    color: "rgba(255,255,255,0.78)",
    marginTop: 5,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  quoteCard: {
    overflow: "hidden",
    marginBottom: 14,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  quoteCardImage: {
    width: "100%",
    height: 126
  },
  quoteCardContent: {
    padding: 16,
    paddingBottom: 8
  },
  quoteCardCategory: {
    color: "#3B82F6",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  quoteCardText: {
    color: "#0A1E3D",
    marginTop: 7,
    fontSize: 17,
    fontStyle: "italic",
    fontWeight: "900",
    lineHeight: 24
  },
  quoteCardAuthor: {
    color: "#64748B",
    marginTop: 6,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  quoteActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(10,30,61,0.04)"
  },
  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
    padding: 24,
    borderRadius: 16,
    backgroundColor: "#FFFFFF"
  },
  emptyTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23,
    textAlign: "center"
  },
  emptyText: {
    color: "#64748B",
    marginTop: 6,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    textAlign: "center"
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 22,
    width: 52,
    height: 52,
    overflow: "hidden",
    borderRadius: 16,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 6
  },
  fabGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  fabPressed: {
    transform: [{ scale: 0.94 }]
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.34)"
  },
  actionSheetOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.28)"
  },
  actionSheetCard: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 16,
    paddingTop: 10,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: "rgba(255,255,255,0.98)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: -12 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 12
  },
  actionSheetList: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    borderRadius: 18,
    backgroundColor: "#F8FAFC"
  },
  actionSheetRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)"
  },
  actionSheetIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#FFFFFF"
  },
  actionSheetIconDanger: {
    backgroundColor: "rgba(239,68,68,0.08)"
  },
  actionSheetCopy: {
    flex: 1,
    minWidth: 0
  },
  actionSheetTitle: {
    color: "#0A1E3D",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  actionSheetTitleDanger: {
    color: "#EF4444"
  },
  actionSheetSubtitle: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  modalCard: {
    width: "100%",
    maxWidth: 428,
    maxHeight: "88%",
    alignSelf: "center",
    padding: 16,
    paddingTop: 10,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: "#FFFFFF"
  },
  modalHandle: {
    width: 42,
    height: 4,
    alignSelf: "center",
    marginBottom: 14,
    borderRadius: 999,
    backgroundColor: "rgba(10,30,61,0.16)"
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },
  modalTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  modalTitle: {
    color: "#0A1E3D",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  modalSubtitle: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  modalClose: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  modalCategoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12
  },
  modalCategoryPill: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#F0F4F8"
  },
  modalCategoryPillActive: {
    backgroundColor: "#0A1E3D"
  },
  modalCategoryText: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textAlign: "center"
  },
  modalCategoryTextActive: {
    color: "#FFFFFF"
  },
  ideaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12
  },
  ideaPill: {
    flexGrow: 1,
    flexBasis: "46%",
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  ideaText: {
    color: "#3B82F6",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textAlign: "center"
  },
  input: {
    minHeight: 52,
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    color: "#0A1E3D",
    backgroundColor: "#F8FAFC",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  bodyInput: {
    minHeight: 118,
    textAlignVertical: "top"
  },
  imagePreviewRow: {
    gap: 10,
    paddingBottom: 12
  },
  imagePreview: {
    width: 84,
    height: 84,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#E8EDF5"
  },
  imagePreviewImage: {
    width: "100%",
    height: "100%"
  },
  imageRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "rgba(10,30,61,0.64)"
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  addImageButton: {
    minWidth: 82,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  addImageText: {
    color: "#3B82F6",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  submitButton: {
    flex: 1,
    minHeight: 42,
    overflow: "hidden",
    borderRadius: 14
  },
  submitButtonDisabled: {
    opacity: 0.45
  },
  submitGradient: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  detailImage: {
    width: "100%",
    height: 180,
    marginBottom: 14,
    borderRadius: 18
  },
  detailTitle: {
    color: "#0A1E3D",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 25
  },
  detailBody: {
    color: "#64748B",
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 21
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
