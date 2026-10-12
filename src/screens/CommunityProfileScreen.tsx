import { SavedPostsCollection } from "../components/SavedPostsCollection";
import { loadSavedPostIds, savedPostState, setSavedPost, subscribeSavedPosts } from "../services/SavedPostService";
import { useOpenNotifications } from "../hooks/useOpenNotifications";
import { DrawerCloseButton, DrawerResizeButton } from "../components/DrawerControls";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { BadgeCheck, Bell, Bookmark, ChevronLeft, Edit3, Heart, LockKeyhole, MessageCircle, Play, Repeat2, Send, Share2, Star, Trash2, UserPlus, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { deleteCommunityPost, repostCommunityPost } from "../data/community";
import { loadCommunityProfile, type CommunityProfile, type CommunityProfilePost } from "../data/communityProfiles";
import { useProfile } from "../data/profile";
import { getFruitEmoji } from "../utils/avatar";
import { usePremium } from "../data/premium";
import type { RootStackParamList } from "../navigation";
import { supabase } from "../lib/supabase";
import { getSocialState, respondFriendRequest, sendFriendRequest, toggleFollow, type FriendRequestStatus } from "../services/SocialService";
import { buildProfileUrl, isValidProfileId } from "../services/ProfileLinkService";
import { VideoThumbnailPreview } from "../components/VideoThumbnailPreview";

const colors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.9)",
  primary: "#6B38D4",
  primarySoft: "#EEE7FF",
  secondary: "#006A61",
  orange: "#F97316",
  warning: "#F5B83D",
  success: "#34D399",
  text: "#1A1A2E",
  muted: "#494454",
  quiet: "#8F8997",
  line: "#E8E1EB",
  white: "#FFFFFF"
};

type ProfileTab = "posts" | "saved" | "about";
const profileTabs: Array<{ id: ProfileTab; labelKey: string; icon: typeof UsersRound }> = [
  { id: "posts", labelKey: "profileCleanup.posts", icon: UsersRound },
  { id: "about", labelKey: "profileCleanup.about", icon: BadgeCheck }
];

export function CommunityProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const openNotifications = useOpenNotifications();
  const route = useRoute<any>();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { profile: currentProfile } = useProfile();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const isCreatorRoute = route.name === "CreatorProfile";
  const ownId = currentProfile.id ?? user?.id;
  const profileId = route.params?.creatorId ?? route.params?.userId ?? (isCreatorRoute ? "sarah-fit" : ownId ?? "peefit-member");
  const isSelf = Boolean(ownId && profileId === ownId);
  const [loadedProfile, setLoadedProfile] = useState<CommunityProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileLoadGeneration = useRef(0);
  const accountId = useRef(user?.id); accountId.current = user?.id;
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [following, setFollowing] = useState(false);
  const [friendStatus, setFriendStatus] = useState<FriendRequestStatus>("none");
  const [friendRequestId, setFriendRequestId] = useState<string>();
  const [loadError, setLoadError] = useState<string>();
  const premium = usePremium();
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const alertsPending = useRef(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [savedReady, setSavedReady] = useState(false);
  const [savedRetry, setSavedRetry] = useState(0);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [liked, setLiked] = useState<string[]>([]);
  const [selectedPost, setSelectedPost] = useState<CommunityProfilePost | null>(null);
  const [commentsPost, setCommentsPost] = useState<CommunityProfilePost | null>(null);
  const [qrVisible, setQrVisible] = useState(false);

  useEffect(() => {
    if (!user?.id || !isValidProfileId(profileId)) return;
    let mounted = true;
    void getSocialState(user.id, profileId).then((state) => {
      if (mounted) { setFollowing(state.following); setFriendStatus(state.friendStatus); setFriendRequestId(state.friendRequestId); }
    }).catch(() => undefined);
    return () => { mounted = false; };
  }, [profileId, user?.id]);

  const handleFollow = useCallback(async () => {
    if (!user?.id || !isValidProfileId(profileId)) return;
    try { setFollowing(await toggleFollow(user.id, profileId)); } catch { Alert.alert("Could not update follow", "Please try again when you are online."); }
  }, [profileId, user?.id]);

  const handleFriendRequest = useCallback(async () => {
    if (!user?.id || !isValidProfileId(profileId)) return;
    try {
      if (friendStatus === "pending_received" && friendRequestId) {
        await respondFriendRequest(friendRequestId, user.id, "accepted");
        setFriendStatus("accepted");
        Alert.alert("Friend added", "You can now connect as Peefit friends.");
      } else if (friendStatus === "none" || friendStatus === "declined") {
        await sendFriendRequest(user.id, profileId);
        setFriendStatus("pending_sent");
        Alert.alert("Friend request sent", "They will be notified of your request.");
      }
    } catch { Alert.alert("Could not update friendship", "Please try again when you are online."); }
  }, [friendRequestId, friendStatus, profileId, user?.id]);

  const reload = useCallback(async () => {
    const generation = ++profileLoadGeneration.current;
    setLoading(true);
    setLoadedProfile(null);
    setLoadError(undefined);
    try {
      const next = await loadCommunityProfile(profileId, isSelf ? currentProfile.fullName : undefined);
      if (generation !== profileLoadGeneration.current) return;
      setLoadedProfile(next);
      if (!next) setLoadError(t("profileCleanup.unavailable"));
    } catch {
      if (generation !== profileLoadGeneration.current) return;
      setLoadedProfile(null);
      setLoadError(t("profileCleanup.loadError"));
    } finally { if (generation === profileLoadGeneration.current) setLoading(false); }
  }, [currentProfile.fullName, isSelf, profileId, t]);

  useEffect(() => { void reload(); return () => { profileLoadGeneration.current++; }; }, [reload]);

  const profile = useMemo(() => {
    if (!loadedProfile) return null;
    if (!isSelf) return loadedProfile;
    const name = currentProfile.fullName || user?.user_metadata?.full_name || loadedProfile.name;
    const fallbackHandle = `@${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "peefit_member"}`;
    return { ...loadedProfile, id: profileId, name, handle: currentProfile.handle ? (currentProfile.handle.startsWith("@") ? currentProfile.handle : `@${currentProfile.handle}`) : (loadedProfile.handle === "@peefit_member" ? fallbackHandle : loadedProfile.handle), bio: currentProfile.bio || loadedProfile.bio, avatar: currentProfile.avatarUrl || loadedProfile.avatar };
  }, [currentProfile.avatarUrl, currentProfile.bio, currentProfile.fullName, currentProfile.handle, isSelf, loadedProfile, profileId, user?.user_metadata?.full_name]);

  const creator = Boolean(profile?.isCreator || (isCreatorRoute && !isValidProfileId(profileId)));
  const tabs = isSelf ? [profileTabs[0], { id: "saved" as const, labelKey: "savedPosts.title", icon: Bookmark }, profileTabs[1]] : profileTabs;
  const visiblePosts = profile?.posts ?? [];
  useEffect(() => { setActiveTab("posts"); setLiked([]); setSavedIds(new Set()); setSelectedPost(null); setCommentsPost(null); }, [profileId, user?.id]);

  useEffect(() => {
    const owner = user?.id;
    if (!owner || !profile) return;
    let active = true;
    const edits = new Map<string, boolean>();
    setSavedReady(false);
    void loadSavedPostIds(owner, profile.posts.map(post => post.originalPostId ?? post.id)).then(ids => { if (active) { edits.forEach((saved, id) => { if (saved) ids.add(id); else ids.delete(id); }); setSavedIds(ids); setSavedReady(true); } }).catch(() => { if (active) setSavedReady(false); });
    const unsubscribe = subscribeSavedPosts((accountId, postId, saved) => { if (active && owner === accountId) { edits.set(postId, saved); setSavedIds(current => { const next = new Set(current); if (saved) next.add(postId); else next.delete(postId); return next; }); } });
    return () => { active = false; unsubscribe(); };
  }, [profile, user?.id, savedRetry]);
  const savePreview = () => {
    const owner = user?.id, id = selectedPost?.originalPostId ?? selectedPost?.id;
    if (!owner || !id) return;
    const previous = savedPostState(owner, id, savedIds.has(id));
    void setSavedPost(owner, id, !previous, previous).catch(() => { if (accountId.current === owner) Alert.alert(t("savedPosts.title"), t("savedPosts.failed")); });
  };

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Community");
  }, [navigation]);

  const shareProfile = useCallback(async () => {
    if (!profile) return;
    await Share.share({ title: `${profile.name} on Peefit`, message: `Connect with ${profile.name} on Peefit: ${buildProfileUrl(profile.handle || profile.id)}` });
  }, [profile]);

  const confirmDeletePost = useCallback((post: CommunityProfilePost) => {
    if (!isSelf) return;
    Alert.alert(t("community.deletePost"), t("community.deletePostConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => {
        setSelectedPost(null);
        setCommentsPost((current) => current?.id === post.id ? null : current);
        setLoadedProfile((current) => current ? {
          ...current,
          posts: current.posts.filter((item) => item.id !== post.id),
          stats: {
            ...current.stats,
            posts: String(Math.max(0, (current.stats.postCount ?? current.posts.length) - 1)),
            postCount: Math.max(0, (current.stats.postCount ?? current.posts.length) - 1)
          }
        } : current);
        void deleteCommunityPost(post.id).catch(() => {
          void reload();
          Alert.alert(t("community.deletePost"), t("common.error"));
        });
      } }
    ]);
  }, [isSelf, reload, t]);

  const handleRepost = useCallback((post: CommunityProfilePost) => {
    const originalId = post.originalPostId ?? post.id;
    const update = async () => {
      try { await repostCommunityPost(originalId, currentProfile.fullName || "You"); setSelectedPost(null); await reload(); }
      catch { Alert.alert("Repost unavailable", "Please check your connection and try again."); }
    };
    if (!post.reposted) { void update(); return; }
    Alert.alert("Undo repost?", "This post will be removed from your profile and repost activity.", [
      { text: t("common.cancel"), style: "cancel" },
      { text: "Undo repost", style: "destructive", onPress: () => void update() }
    ]);
  }, [currentProfile.fullName, reload, t]);

  const toggleAlerts = useCallback(async (value: boolean) => {
    if (alertsPending.current || !supabase || !user || !creator || !isValidProfileId(profileId)) return;
    alertsPending.current = true;
    setSavingAlerts(true);
    const previous = alertsEnabled;
    setAlertsEnabled(value);
    try {
      const { error } = await supabase.from("creator_notification_preferences").upsert({ user_id: user.id, creator_id: profileId, enabled: value, updated_at: new Date().toISOString() }, { onConflict: "user_id,creator_id" });
      if (error) throw error;
    } catch {
      setAlertsEnabled(previous);
      Alert.alert(t("notifications.title"), t("notifications.preferenceFailed"));
    } finally { alertsPending.current = false; setSavingAlerts(false); }
  }, [alertsEnabled, creator, profileId, t, user]);

  if (!fontsLoaded || loading) {
    return <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>{t("profile.loading")}</Text></View>;
  }

  if (!profile) return <SafeAreaView style={styles.safeArea}><View style={styles.unavailableCard}><LockKeyhole color={colors.primary} size={36} /><Text style={styles.sectionTitle}>{t("profileCleanup.unavailable")}</Text><Text style={styles.bodyText}>{loadError ?? t("profileCleanup.unavailable")}</Text><Pressable accessibilityRole="button" onPress={() => void reload()} style={styles.subscribeCta}><Text style={styles.subscribeCtaText}>{t("common.retry")}</Text></Pressable><Pressable accessibilityRole="button" onPress={goBack} style={styles.subscribeCta}><Text style={styles.subscribeCtaText}>{t("profileCleanup.backHub")}</Text></Pressable></View></SafeAreaView>;

  return <SafeAreaView edges={["top"]} style={styles.safeArea}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <Animated.View entering={FadeInDown.duration(450)} style={styles.coverWrap}>
        {profile.coverImage ? <Image source={{ uri: profile.coverImage }} style={styles.coverImage} /> : <LinearGradient colors={[colors.primary, "#9B6BFF", colors.orange]} style={StyleSheet.absoluteFill} />}
        <LinearGradient colors={["rgba(26,26,46,0.05)", "rgba(26,26,46,0.62)"]} style={StyleSheet.absoluteFill} />
        <View style={styles.coverTop}>
          <IconButton label="Go back" onPress={goBack}><ChevronLeft color={colors.white} size={23} strokeWidth={2.8} /></IconButton>
          <View style={styles.coverActions}>
            <IconButton label="Notifications" onPress={openNotifications}><Bell color={colors.white} size={19} /></IconButton>
          </View>
        </View>
        {creator && profile.creatorCategory ? <View style={styles.coverBottom}><View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>CREATOR - {profile.creatorCategory.toUpperCase()}</Text></View><Text style={styles.coverName}>{profile.name}</Text><View style={styles.rating}><Star color={colors.warning} fill={colors.warning} size={15} /><Text style={styles.ratingText}>4.9 (2.3k)</Text></View></View> : null}
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(100).duration(500)} style={styles.profileCard}>
        <View style={styles.identityRow}><View style={styles.avatarWrap}>{profile.avatar ? <Image source={{ uri: profile.avatar }} style={styles.avatar} /> : <Text style={[styles.avatarFallback, { fontSize: 42 }]}>{getFruitEmoji(profile.name || profile.handle)}</Text>}</View><View style={styles.identityCopy}><View style={styles.nameRow}><Text numberOfLines={1} style={styles.name}>{profile.name}</Text>{profile.isVerified ? <BadgeCheck color={colors.secondary} size={20} /> : null}</View><View style={styles.handleRow}><Text style={styles.handle}>{profile.handle}</Text>{creator ? <View style={styles.creatorBadge}><Text style={styles.creatorBadgeText}>Creator</Text></View> : null}</View></View></View>
        <Text style={styles.bio}>{profile.bio}</Text>
        <View style={styles.statsRow}>{(creator && profile.creatorStats ? Object.entries(profile.creatorStats).map(([label, value]) => ({ label, value })) : [{ label: "followers", value: profile.stats.followers }, { label: "following", value: profile.stats.following }, { label: "posts", value: profile.stats.posts }]).map((item) => <View key={item.label} style={styles.statItem}><Text style={styles.statValue}>{item.value}</Text><Text style={styles.statLabel}>{item.label.toUpperCase()}</Text></View>)}</View>
        {isSelf ? <><View style={styles.actionRow}><ActionButton icon={<Edit3 color={colors.white} size={17} />} title="Edit profile" primary onPress={() => navigation.navigate("EditProfile")} /><ActionButton icon={<Share2 color={colors.primary} size={17} />} title="Share" onPress={() => void shareProfile()} /></View><Pressable accessibilityRole="button" onPress={() => setQrVisible(true)} style={({ pressed }) => [styles.qrLink, pressed && styles.pressed]}><Text style={styles.qrLinkText}>Show profile QR code</Text></Pressable></> : <View style={styles.actionRow}><ActionButton icon={<UsersRound color={following ? colors.primary : colors.white} size={17} />} title={following ? "Following" : "Follow"} primary={!following} onPress={() => void handleFollow()} /><ActionButton icon={<UserPlus color={friendStatus === "accepted" ? colors.success : colors.primary} size={17} />} title={friendStatus === "accepted" ? "Friends" : friendStatus === "pending_sent" ? "Request sent" : friendStatus === "pending_received" ? "Accept friend" : "Add friend"} onPress={() => void handleFriendRequest()} /></View>}
        {!isSelf ? <View style={styles.utilityRow}><ActionButton icon={<MessageCircle color={colors.primary} size={17} />} title="Message" onPress={() => navigation.navigate("ChatDetail", { recipientUserId: profile.id, recipientName: profile.name })} /><ActionButton icon={<Share2 color={colors.primary} size={17} />} title="Share" onPress={() => void shareProfile()} />{creator ? <ActionButton icon={<Star color={colors.primary} size={17} />} title={premium.isPremium ? "Premium" : "Unlock"} onPress={() => navigation.navigate("Pricing")} /> : null}</View> : null}
        {creator && !isSelf ? <View style={styles.alertRow}><View><Text style={styles.alertTitle}>Creator alerts</Text><Text style={styles.alertText}>{alertsEnabled ? "Posts, live sessions, and offers are on." : "Alerts are muted."}</Text></View><Switch accessibilityLabel="Creator alerts" disabled={savingAlerts} accessibilityState={{ busy: savingAlerts, disabled: savingAlerts }} value={alertsEnabled} onValueChange={(value) => void toggleAlerts(value)} trackColor={{ false: "#DDD7E2", true: colors.secondary }} thumbColor={colors.white} /></View> : null}
      </Animated.View>

      {creator && profile.creatorStats ? <View style={styles.creatorStatsRow}>{Object.entries(profile.creatorStats).map(([label, value]) => <View key={label} style={styles.creatorStat}><Text style={styles.creatorStatValue}>{value}</Text><Text style={styles.creatorStatLabel}>{label.toUpperCase()}</Text></View>)}</View> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRail}>{tabs.map(({ id, labelKey, icon: Icon }) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: activeTab === id }} onPress={() => setActiveTab(id)} style={({ pressed }) => [styles.tab, activeTab === id && styles.tabActive, pressed && styles.pressed]}><Icon color={activeTab === id ? colors.white : colors.muted} size={16} /><Text style={[styles.tabText, activeTab === id && styles.tabTextActive]}>{t(labelKey)}</Text></Pressable>)}</ScrollView>

      {activeTab === "saved" && isSelf && user ? <SavedPostsCollection key={user.id} userId={user.id} /> : activeTab === "about" ? <Animated.View entering={FadeInUp.duration(450)} style={styles.aboutCard}><Text style={styles.sectionTitle}>{t("profileCleanup.about")}</Text><Text style={styles.bodyText}>{profile.bio}</Text><View style={styles.aboutLine}><Text style={styles.aboutLabel}>Community posts</Text><Text style={styles.aboutValue}>{profile.stats.posts}</Text></View><View style={styles.aboutLine}><Text style={styles.aboutLabel}>Profile visibility</Text><Text style={styles.aboutValue}>Peefit community</Text></View></Animated.View> : <><View style={styles.feedHeader}><Text style={styles.sectionTitle}>{t("profileCleanup.posts")}</Text><Text style={styles.feedCount}>{visiblePosts.length}</Text></View>{visiblePosts.length ? <View style={styles.postGrid}>{visiblePosts.map((post, index) => <ProfilePostTile key={post.id} post={post} onOpen={() => setSelectedPost(post)} index={index} />)}</View> : <View style={styles.emptyCard}><Text style={styles.sectionTitle}>{t("community.noPosts")}</Text><Text style={styles.bodyText}>{t("profileCleanup.emptyPosts")}</Text></View>}</>}
      <View style={{ height: 130 }} />
    </ScrollView>
    <PostPreview post={selectedPost} creator={creator} subscribed={premium.isPremium} liked={Boolean(selectedPost && liked.includes(selectedPost.id))} savedReady={savedReady} onSaveRetry={() => setSavedRetry(value => value + 1)} saved={Boolean(selectedPost && savedIds.has(selectedPost.originalPostId ?? selectedPost.id))} onSave={savePreview} canDelete={isSelf && !selectedPost?.originalPostId} onDelete={() => selectedPost && confirmDeletePost(selectedPost)} onLike={() => selectedPost && setLiked((current) => current.includes(selectedPost.id) ? current.filter((id) => id !== selectedPost.id) : [...current, selectedPost.id])} onComments={() => { if (selectedPost) setCommentsPost(selectedPost); setSelectedPost(null); }} onRepost={() => selectedPost && handleRepost(selectedPost)} onShare={() => selectedPost && void Share.share({ title: selectedPost.title, message: selectedPost.body })} onSubscribe={() => { setSelectedPost(null); navigation.navigate("Pricing"); }} onClose={() => setSelectedPost(null)} />
    <ProfileCommentsModal post={commentsPost} onClose={() => setCommentsPost(null)} />
    <Modal transparent visible={qrVisible} animationType="fade" onRequestClose={() => setQrVisible(false)}><View style={styles.modalBackdrop}><Pressable accessibilityRole="button" accessibilityLabel="Close profile QR" onPress={() => setQrVisible(false)} style={StyleSheet.absoluteFill} /><View style={styles.qrCard}><View style={styles.previewHeader}><Text style={styles.sectionTitle}>Share profile</Text><DrawerCloseButton accessibilityLabel="Close profile QR" onPress={() => setQrVisible(false)} style={styles.closeButton} /></View><QRCode value={buildProfileUrl(profile.handle || profile.id)} size={190} color={colors.primary} backgroundColor="#FFFFFF" /><Text style={styles.qrHandle}>{profile.handle}</Text><Text style={styles.bodyText}>Scan to open this verified Peefit profile link.</Text><Pressable onPress={() => { setQrVisible(false); navigation.navigate("ProfileScanner"); }} style={styles.qrScanButton}><Text style={styles.subscribeCtaText}>Scan a profile</Text></Pressable></View></View></Modal>
  </SafeAreaView>;
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>{children}</Pressable>;
}

function ActionButton({ icon, title, primary, onPress }: { icon: React.ReactNode; title: string; primary?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionButton, primary && styles.actionButtonPrimary, pressed && styles.pressed]}>{icon}<Text style={[styles.actionText, primary && styles.actionTextPrimary]}>{title}</Text></Pressable>;
}

function ProfilePostTile({ post, onOpen, index }: { post: CommunityProfilePost; onOpen: () => void; index: number }) {
  const label = post.title || post.body || "post";
  return <Animated.View entering={FadeInUp.delay(180 + index * 35).duration(300)} style={styles.postTileWrap}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${label}`} onPress={onOpen} style={({ pressed }) => [styles.postTile, pressed && styles.pressed]}>{post.imageUrl && post.mediaType === "video" ? <ProfileVideoTile uri={post.imageUrl} /> : post.imageUrl ? <Image source={{ uri: post.imageUrl }} style={styles.postTileImage} /> : <LinearGradient colors={[colors.primary, "#A855F7", colors.orange]} style={styles.postTileImage}><Text numberOfLines={4} style={styles.textTileCopy}>{post.body}</Text></LinearGradient>}{post.mediaType === "video" ? <View style={styles.tileVideoBadge}><Play color={colors.white} size={15} fill={colors.white} /></View> : null}{post.originalPostId ? <View style={styles.tileRepostBadge}><Repeat2 color={colors.white} size={13} /><Text numberOfLines={1} style={styles.tileRepostText}>{post.originalAuthorName}</Text></View> : null}</Pressable></Animated.View>;
}

function ProfileVideoTile({ uri }: { uri: string }) {
  return <VideoThumbnailPreview uri={uri} style={styles.postTileImage} />;
}

type ProfileComment = { id: string; name: string; text: string; likes: number; liked: boolean; replyTo?: string };

function ProfileCommentsModal({ post, onClose }: { post: CommunityProfilePost | null; onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [comments, setComments] = useState<ProfileComment[]>([
    { id: "1", name: "Priya", text: "This looks so good!", likes: 9, liked: false },
    { id: "2", name: "Noah", text: "Saving this for my next session.", likes: 4, liked: false }
  ]);
  if (!post) return null;
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    setComments((current) => [...current, { id: String(Date.now()), name: "You", text, likes: 0, liked: false, replyTo: replyTo ?? undefined }]);
    setDraft("");
    setReplyTo(null);
  };
  return <Modal transparent visible animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.modalKeyboard} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}>
      <View style={styles.modalBackdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close comments" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.commentsCard}>
          <View style={styles.previewHeader}>
            <View><Text style={styles.sectionTitle}>Comments</Text><Text style={styles.bodyText}>{post.comments} people joined the conversation</Text></View>
            <DrawerCloseButton accessibilityLabel="Close comments" onPress={onClose} style={styles.closeButton} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" style={styles.commentsList}>
            {comments.map((comment) => <View key={comment.id} style={styles.commentRow}>
              <View style={styles.commentAvatar}><Text style={styles.avatarFallback}>{comment.name.slice(0, 1)}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.commentName}>{comment.name}</Text>
                {comment.replyTo ? <Text style={styles.commentReplyLabel}>Replying to @{comment.replyTo}</Text> : null}
                <Text style={styles.commentBody}>{comment.text}</Text>
                <View style={styles.commentActions}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Like ${comment.name}'s comment`} onPress={() => setComments((current) => current.map((item) => item.id === comment.id ? { ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) } : item))}><Heart color={comment.liked ? "#F87171" : colors.muted} fill={comment.liked ? "#F87171" : "transparent"} size={14} /></Pressable>
                  <Text style={styles.commentActionText}>{comment.likes}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Reply to ${comment.name}`} onPress={() => { setReplyTo(comment.name); setDraft(`@${comment.name} `); }}><Text style={styles.commentActionText}>Reply</Text></Pressable>
                </View>
              </View>
            </View>)}
          </ScrollView>
          {replyTo ? <View style={styles.replyBanner}><Text style={styles.replyBannerText}>Replying to @{replyTo}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cancel reply" onPress={() => { setReplyTo(null); setDraft(""); }}><Text style={styles.replyCancelText}>Cancel</Text></Pressable></View> : null}
          <View style={styles.commentInputRow}><TextInput value={draft} onChangeText={setDraft} onSubmitEditing={submit} returnKeyType="send" placeholder={replyTo ? `Reply to @${replyTo}` : "Add a comment..."} placeholderTextColor={colors.quiet} style={styles.commentInput} /><Pressable accessibilityRole="button" accessibilityLabel={replyTo ? "Post reply" : "Post comment"} onPress={submit} style={styles.commentSend}><Send color={colors.white} size={17} /></Pressable></View>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

function PostPreview({ post, creator, subscribed, liked, saved, savedReady, onSaveRetry, onSave, canDelete, onDelete, onLike, onComments, onRepost, onShare, onSubscribe, onClose }: { post: CommunityProfilePost | null; creator: boolean; subscribed: boolean; liked: boolean; saved: boolean; savedReady: boolean; onSaveRetry: () => void; onSave: () => void; canDelete: boolean; onDelete: () => void; onLike: () => void; onComments: () => void; onRepost: () => void; onShare: () => void; onSubscribe: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [post?.id]);
  if (!post) return null;
  return <Modal transparent visible animationType="fade" onRequestClose={onClose}><View style={styles.modalBackdrop}><Pressable accessibilityRole="button" accessibilityLabel="Close post preview" onPress={onClose} style={StyleSheet.absoluteFill} /><View style={[styles.previewCard, expanded && styles.previewCardExpanded]}><View style={styles.previewHeader}><Text style={styles.sectionTitle}>Post preview</Text><View style={styles.previewHeaderActions}>{canDelete ? <Pressable accessibilityRole="button" accessibilityLabel={t("community.deletePost")} onPress={onDelete} style={[styles.closeButton, styles.deleteButton]}><Trash2 color="#D14343" size={19} /></Pressable> : null}<DrawerResizeButton expanded={expanded} accessibilityLabel={expanded ? "Collapse post preview" : "Expand post preview"} onPress={() => setExpanded((value) => !value)} style={styles.closeButton} /><DrawerCloseButton accessibilityLabel="Close post preview" onPress={onClose} style={styles.closeButton} /></View></View>{post.originalPostId ? <Text style={styles.repostPreviewMeta}>Reposted from {post.originalAuthorName ?? "Peefit Member"}</Text> : null}{post.imageUrl && post.mediaType === "video" ? <ProfileVideoPlayer uri={post.imageUrl} expanded={expanded} /> : post.imageUrl ? <Image source={{ uri: post.imageUrl }} style={[styles.previewImage, expanded && styles.previewImageExpanded]} /> : null}{post.title ? <Text style={styles.previewTitle}>{post.title}</Text> : null}<Text style={styles.bodyText}>{post.body}</Text>{creator && post.locked && !subscribed ? <Pressable onPress={onSubscribe} style={styles.subscribeCta}><Text style={styles.subscribeCtaText}>Subscribe to unlock</Text></Pressable> : <><View style={styles.previewActions}><Pressable accessibilityRole="button" accessibilityLabel="Like post" onPress={onLike} style={styles.previewAction}><Heart color={liked ? "#F87171" : colors.muted} fill={liked ? "#F87171" : "transparent"} size={18} /><Text style={styles.postActionText}>{post.likes + (liked ? 1 : 0)}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Open comments" onPress={onComments} style={styles.previewAction}><MessageCircle color={colors.muted} size={18} /><Text style={styles.postActionText}>{post.comments}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={post.reposted ? "Undo repost" : "Repost post"} accessibilityState={{ selected: Boolean(post.reposted) }} onPress={onRepost} style={styles.previewAction}><Repeat2 color={post.reposted ? colors.secondary : colors.muted} size={18} /><Text style={[styles.postActionText, post.reposted && { color: colors.secondary }]}>{post.reposted ? "Reposted" : "Repost"}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={t(!savedReady ? "common.retry" : saved ? "savedPosts.remove" : "savedPosts.save")} accessibilityState={{ selected: saved }} onPress={savedReady ? onSave : onSaveRetry} style={styles.previewAction}><Bookmark color={colors.primary} fill={savedReady && saved ? colors.primary : "transparent"} size={18} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Share post" onPress={onShare} style={styles.previewAction}><Send color={colors.muted} size={18} /></Pressable></View></>}</View></View></Modal>;
}

function ProfileVideoPlayer({ uri, expanded }: { uri: string; expanded: boolean }) {
  const player = useVideoPlayer(uri, (instance) => { instance.loop = false; });
  return <VideoView player={player} nativeControls contentFit="contain" style={[styles.previewImage, expanded && styles.previewImageExpanded, styles.profileVideoPlayer]} />;
}
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 18, paddingBottom: 30 },
  unavailableCard: { margin: 24, marginTop: 120, borderRadius: 28, padding: 28, alignItems: "center", backgroundColor: colors.card, gap: 12 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.background },
  loadingText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 14 },
  coverWrap: { height: 278, marginHorizontal: -18, overflow: "hidden", backgroundColor: colors.primary },
  coverImage: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  coverTop: { paddingHorizontal: 18, paddingTop: 14, flexDirection: "row", justifyContent: "space-between" },
  coverActions: { flexDirection: "row", gap: 8 },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(26,26,46,0.33)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" },
  coverBottom: { position: "absolute", left: 20, right: 20, bottom: 18 },
  livePill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, backgroundColor: "rgba(248,113,113,0.74)" },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.white },
  liveText: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 10, letterSpacing: 0.5 },
  coverName: { color: colors.white, fontFamily: "ManropeExtraBold", fontSize: 27, marginTop: 10 },
  rating: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  ratingText: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 12 },
  profileCard: { marginTop: -36, borderRadius: 28, padding: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)", shadowColor: "#3D3150", shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 13 },
  avatarWrap: { width: 82, height: 82, borderRadius: 41, padding: 3, marginTop: -38, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.primarySoft, overflow: "hidden" },
  avatar: { width: "100%", height: "100%", borderRadius: 38 },
  avatarFallback: { color: colors.primary, fontFamily: "ManropeExtraBold", fontSize: 22 },
  identityCopy: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  name: { flexShrink: 1, color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 22 },
  handleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  handle: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 13 },
  creatorBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: "#E8F1FF" },
  creatorBadgeText: { color: "#1769B0", fontFamily: "BeVietnamProBold", fontSize: 10 },
  bio: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 20, marginTop: 14 },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 15 },
  statItem: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 15, backgroundColor: "#F8F5FA" },
  statValue: { color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 17 },
  statLabel: { color: colors.quiet, fontFamily: "BeVietnamProBold", fontSize: 9, marginTop: 3 },
  actionRow: { flexDirection: "row", gap: 9, marginTop: 15 },
  utilityRow: { flexDirection: "row", gap: 8, marginTop: 9 },
  actionButton: { flex: 1, minHeight: 42, borderRadius: 14, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: "rgba(107,56,212,0.14)" },
  actionButtonPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionText: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 11 },
  actionTextPrimary: { color: colors.white },
  qrLink: { alignSelf: "center", marginTop: 10, paddingHorizontal: 12, paddingVertical: 5 },
  qrLinkText: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 11 },
  alertRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: "#F8F5FA" },
  alertTitle: { color: colors.text, fontFamily: "ManropeBold", fontSize: 12 },
  alertText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 10, marginTop: 3 },
  creatorStatsRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  creatorStat: { flex: 1, paddingVertical: 12, alignItems: "center", borderRadius: 17, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)" },
  creatorStatValue: { color: colors.primary, fontFamily: "ManropeExtraBold", fontSize: 17 },
  creatorStatLabel: { color: colors.quiet, fontFamily: "BeVietnamProBold", fontSize: 8, marginTop: 3 },
  tabRail: { gap: 8, paddingVertical: 15 },
  tab: { minHeight: 41, borderRadius: 14, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.78)", borderWidth: 1, borderColor: colors.line },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 },
  tabTextActive: { color: colors.white },
  pressed: { transform: [{ scale: 0.97 }] },
  feedHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  sectionTitle: { color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 20 },
  feedCount: { color: colors.quiet, fontFamily: "BeVietnamProBold", fontSize: 11 },
  postGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", rowGap: 2 },
  postTileWrap: { width: "33.333333%", marginBottom: 0 },
  postTile: { width: "100%", aspectRatio: 0.75, borderRadius: 2, overflow: "hidden", backgroundColor: colors.primarySoft },
  postTileImage: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  postTileOverlay: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(26,26,46,0.48)" },
  tileMetric: { flexDirection: "row", alignItems: "center", gap: 3 },
  tileMetricText: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 9 },
  tileActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, paddingTop: 4, paddingRight: 3 },
  tileVideoBadge: { position: "absolute", top: 7, right: 7, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.42)" },
  tileRepostBadge: { position: "absolute", left: 5, right: 5, bottom: 5, minHeight: 25, borderRadius: 13, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(0,106,97,0.88)" },
  tileRepostText: { flex: 1, color: colors.white, fontSize: 9, fontFamily: "BeVietnamProBold" },
  repostPreviewMeta: { color: colors.secondary, fontSize: 12, fontFamily: "BeVietnamProBold", marginBottom: 10 },
  textTileCopy: { color: colors.white, fontFamily: "ManropeBold", fontSize: 12, lineHeight: 16, padding: 10, textAlign: "center" },
  postCard: { marginBottom: 13, padding: 16, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)", shadowColor: "#3D3150", shadowOpacity: 0.1, shadowRadius: 15, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  postMetaRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  postAvatar: { width: 37, height: 37, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  postAvatarImage: { width: "100%", height: "100%", borderRadius: 19 },
  postAuthor: { color: colors.text, fontFamily: "ManropeBold", fontSize: 12 },
  postTime: { color: colors.quiet, fontFamily: "BeVietnamPro", fontSize: 10, marginTop: 2 },
  postTag: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10, backgroundColor: "#E5F6EF" },
  postTagText: { color: colors.secondary, fontFamily: "BeVietnamProBold", fontSize: 9 },
  postTitle: { color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 17, marginTop: 13 },
  postBody: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 20, marginTop: 6 },
  postImage: { width: "100%", height: 190, borderRadius: 17, marginTop: 13 },
  videoPreview: { height: 190, borderRadius: 17, marginTop: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  videoPreviewExpanded: { height: 320 },
  videoLabel: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 11, marginTop: 7 },
  postActions: { flexDirection: "row", alignItems: "center", gap: 22, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 14, paddingTop: 11 },
  postAction: { flexDirection: "row", alignItems: "center", gap: 5 },
  postActionText: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 },
  aboutCard: { padding: 17, borderRadius: 23, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)" },
  bodyText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 20, marginTop: 7 },
  aboutLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  aboutLabel: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 },
  aboutValue: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 11 },
  emptyCard: { alignItems: "center", padding: 25, borderRadius: 23, backgroundColor: colors.card },
  modalKeyboard: { flex: 1 },
  modalBackdrop: { flex: 1, justifyContent: "center", padding: 18, backgroundColor: "rgba(26,26,46,0.45)" },
  previewCard: { maxHeight: "68%", padding: 18, borderRadius: 25, backgroundColor: "#FCFAFD" },
  previewCardExpanded: { maxHeight: "92%" },
  qrCard: { alignItems: "center", padding: 20, borderRadius: 25, backgroundColor: "#FCFAFD" },
  qrHandle: { color: colors.primary, fontFamily: "ManropeBold", fontSize: 16, marginTop: 14 },
  previewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  previewHeaderActions: { flexDirection: "row", alignItems: "center", gap: 7 },
  closeButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  deleteButton: { backgroundColor: "#FFF1F1" },
  previewImage: { width: "100%", height: 220, borderRadius: 17, marginTop: 14 },
  previewImageExpanded: { height: 360 },
  profileVideoPlayer: { backgroundColor: "#111018" },
  previewTitle: { color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 19, marginTop: 14 },
  previewMeta: { color: colors.quiet, fontFamily: "BeVietnamProBold", fontSize: 11, marginTop: 13 },
  previewActions: { flexDirection: "row", alignItems: "center", gap: 15, marginTop: 15, paddingTop: 11, borderTopWidth: 1, borderTopColor: colors.line },
  previewAction: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 5 },
  subscribeCta: { alignItems: "center", paddingVertical: 12, borderRadius: 14, marginTop: 14, backgroundColor: colors.primary },
  qrScanButton: { alignSelf: "center", alignItems: "center", justifyContent: "center", minWidth: 168, minHeight: 52, paddingHorizontal: 26, paddingVertical: 14, borderRadius: 16, marginTop: 18, backgroundColor: colors.primary },
  subscribeCtaText: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 12 },
  commentsCard: { width: "100%", maxHeight: "82%", padding: 18, borderRadius: 28, backgroundColor: "#FCFAFD" },
  commentsList: { marginTop: 14 },
  commentRow: { flexDirection: "row", gap: 10, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  commentAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  commentName: { color: colors.text, fontFamily: "ManropeBold", fontSize: 13 },
  commentBody: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, marginTop: 3 },
  commentActions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 7 },
  commentActionText: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 11 },
  commentReplyLabel: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 10, marginTop: 3 },
  replyBanner: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.primarySoft },
  replyBannerText: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 10 },
  replyCancelText: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 10 },
  commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, paddingBottom: 4, borderTopWidth: 1, borderTopColor: colors.line },
  commentInput: { flex: 1, minHeight: 44, paddingHorizontal: 13, borderRadius: 14, backgroundColor: "#F2EEF7", color: colors.text, fontFamily: "BeVietnamPro", fontSize: 13 },
  commentSend: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }
});

export default CommunityProfileScreen;
