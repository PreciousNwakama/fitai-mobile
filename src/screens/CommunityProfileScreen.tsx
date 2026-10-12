import { mergePostLikes, subscribePostLikes } from "../services/PostLikeService";
import { PostDetailSheet } from "../components/PostDetailSheet";
import { SavedPostsCollection } from "../components/SavedPostsCollection";
import { useOpenNotifications } from "../hooks/useOpenNotifications";
import { DrawerCloseButton } from "../components/DrawerControls";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { BadgeCheck, Bell, Bookmark, ChevronLeft, Edit3, LockKeyhole, MessageCircle, Play, Repeat2, Share2, UserPlus, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { loadCommunityProfile, loadProfilePostPage, type CommunityProfile, type CommunityProfilePost } from "../data/communityProfiles";
import { useProfile } from "../data/profile";
import { getFruitEmoji } from "../utils/avatar";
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
  const { t, i18n } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale >= 1.3;
  const { profile: currentProfile } = useProfile();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const ownId = user?.id;
  const profileId = route.params?.creatorId ?? route.params?.userId ?? (ownId ?? "");
  const isSelf = Boolean(ownId && profileId === ownId);
  const [loadedProfile, setLoadedProfile] = useState<CommunityProfile | null>(null);
  const [loadedScope, setLoadedScope] = useState<{ owner?: string; target: string }>();
  const [loading, setLoading] = useState(true);
  const profileLoadGeneration = useRef(0);
  const accountId = useRef(user?.id); accountId.current = user?.id;
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [following, setFollowing] = useState(false);
  const [friendStatus, setFriendStatus] = useState<FriendRequestStatus>("none");
  const [friendRequestId, setFriendRequestId] = useState<string>();
  const [loadError, setLoadError] = useState<string>();
  const socialPending = useRef(false);
  const [savingSocial, setSavingSocial] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const alertsPending = useRef(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [, redrawLikes] = useState(0);
  useEffect(() => subscribePostLikes(owner => { if (owner === user?.id) redrawLikes(value => value + 1); }), [user?.id]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postsError, setPostsError] = useState(false);
  const paging = useRef(false);
  const [selectedPost, setSelectedPost] = useState<CommunityProfilePost | null>(null);
  const [qrVisible, setQrVisible] = useState(false);

  useEffect(() => {
    setFollowing(false); setFriendStatus("none"); setFriendRequestId(undefined);
    if (!user?.id || !isValidProfileId(profileId)) return;
    let mounted = true;
    void getSocialState(user.id, profileId).then((state) => {
      if (mounted) { setFollowing(state.following); setFriendStatus(state.friendStatus); setFriendRequestId(state.friendRequestId); }
    }).catch(() => undefined);
    return () => { mounted = false; };
  }, [profileId, user?.id]);

  const handleFollow = useCallback(async () => {
    if (socialPending.current || !user?.id || !isValidProfileId(profileId)) return;
    const owner = user.id, generation = profileLoadGeneration.current;
    socialPending.current = true; setSavingSocial(true);
    try { const next = await toggleFollow(owner, profileId); if (accountId.current === owner && generation === profileLoadGeneration.current) { setFollowing(next); void reload(); } } catch { if (accountId.current === owner) Alert.alert(t("common.error"), t("chatUi.tryAgain")); } finally { socialPending.current = false; setSavingSocial(false); }
  }, [profileId, user?.id, t]);

  const handleFriendRequest = useCallback(async () => {
    if (socialPending.current || !user?.id || !isValidProfileId(profileId)) return;
    const owner = user.id, generation = profileLoadGeneration.current;
    socialPending.current = true; setSavingSocial(true);
    try {
      if (friendStatus === "pending_received" && friendRequestId) {
        await respondFriendRequest(friendRequestId, user.id, "accepted");
        if (accountId.current === owner && generation === profileLoadGeneration.current) setFriendStatus("accepted");
      } else if (friendStatus === "none" || friendStatus === "declined") {
        await sendFriendRequest(user.id, profileId);
        if (accountId.current === owner && generation === profileLoadGeneration.current) setFriendStatus("pending_sent");
      }
    } catch { if (accountId.current === owner) Alert.alert(t("common.error"), t("chatUi.tryAgain")); } finally { socialPending.current = false; setSavingSocial(false); }
  }, [friendRequestId, friendStatus, profileId, user?.id, t]);

  const reload = useCallback(async () => {
    const generation = ++profileLoadGeneration.current;
    const owner = user?.id;
    setLoading(true);
    setLoadedProfile(null); setLoadedScope(undefined);
    setLoadError(undefined);
    try {
      const next = await loadCommunityProfile(profileId, isSelf ? currentProfile.fullName : undefined);
      if (generation !== profileLoadGeneration.current || accountId.current !== owner) return;
      setLoadedScope({ owner, target: profileId });
      setLoadedProfile(next);
      if (!next) setLoadError(t("profileCleanup.unavailable"));
    } catch {
      if (generation !== profileLoadGeneration.current) return;
      setLoadedProfile(null);
      setLoadError(t("profileCleanup.loadError"));
    } finally { if (generation === profileLoadGeneration.current) setLoading(false); }
  }, [currentProfile.fullName, isSelf, profileId, t, user?.id]);

  useFocusEffect(useCallback(() => { void reload(); return () => { profileLoadGeneration.current++; }; }, [reload]));

  const profile = useMemo(() => {
    if (!loadedProfile || loadedScope?.owner !== user?.id || loadedScope?.target !== profileId) return null;
    if (!isSelf || currentProfile.id !== user?.id) return loadedProfile;
    const name = currentProfile.fullName || user?.user_metadata?.full_name || loadedProfile.name;
    return { ...loadedProfile, id: profileId, name, handle: currentProfile.handle ? (currentProfile.handle.startsWith("@") ? currentProfile.handle : `@${currentProfile.handle}`) : loadedProfile.handle, bio: currentProfile.bio ?? loadedProfile.bio, avatar: currentProfile.avatarUrl || loadedProfile.avatar };
  }, [currentProfile.avatarUrl, currentProfile.bio, currentProfile.fullName, currentProfile.handle, isSelf, loadedProfile, loadedScope, profileId, user?.id, user?.user_metadata?.full_name]);

  const creator = Boolean(profile?.isCreator);
  const tabs = isSelf ? [profileTabs[0], { id: "saved" as const, labelKey: "savedPosts.title", icon: Bookmark }, profileTabs[1]] : profileTabs;
  const visiblePosts = (profile?.posts ?? []).map(post => user ? { ...post, ...mergePostLikes(user.id, [{ id: post.originalPostId ?? post.id, liked: post.liked, likes: post.likes }])[0], id: post.id } : post);
  useEffect(() => { setActiveTab("posts"); setSelectedPost(null); setQrVisible(false); }, [profileId, user?.id]);

  const loadMorePosts = async () => {
    if (paging.current || !loadedProfile?.nextPosts) return;
    paging.current = true; setLoadingPosts(true); setPostsError(false);
    const generation = profileLoadGeneration.current, owner = user?.id;
    try {
      const page = await loadProfilePostPage(profileId, loadedProfile.nextPosts);
      if (generation !== profileLoadGeneration.current || accountId.current !== owner) return;
      setLoadedProfile(current => current ? { ...current, posts: [...current.posts, ...page.posts.filter(post => !current.posts.some(previous => previous.id === post.id))], nextPosts: page.next } : current);
    } catch { if (generation === profileLoadGeneration.current) setPostsError(true); }
    finally { paging.current = false; setLoadingPosts(false); }
  };

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Community");
  }, [navigation]);

  const shareProfile = useCallback(async () => {
    if (!profile) return;
    try { await Share.share({ title: profile.name, message: `${profile.name}
${buildProfileUrl(profile.handle || profile.id)}` }); } catch { Alert.alert(t("common.error"), t("chatUi.tryAgain")); }
  }, [profile, t]);

  useEffect(() => {
    let current = true;
    setAlertsEnabled(false); setSavingAlerts(true);
    if (!supabase || !user?.id || !creator || isSelf) { setSavingAlerts(false); return; }
    void supabase.from("creator_notification_preferences").select("enabled").eq("user_id", user.id).eq("creator_id", profileId).maybeSingle().then(({ data, error }) => {
      if (!current) return;
      if (error) { setSavingAlerts(false); Alert.alert(t("notifications.title"), t("notifications.preferenceFailed")); return; }
      setAlertsEnabled(data?.enabled ?? true); setSavingAlerts(false);
    });
    return () => { current = false; };
  }, [creator, isSelf, profileId, t, user?.id]);

  const toggleAlerts = useCallback(async (value: boolean) => {
    if (alertsPending.current || !supabase || !user || !creator || !isValidProfileId(profileId)) return;
    alertsPending.current = true;
    setSavingAlerts(true);
    const owner = user.id, generation = profileLoadGeneration.current;
    const previous = alertsEnabled;
    setAlertsEnabled(value);
    try {
      const { error } = await supabase.from("creator_notification_preferences").upsert({ user_id: user.id, creator_id: profileId, enabled: value, updated_at: new Date().toISOString() }, { onConflict: "user_id,creator_id" });
      if (error) throw error;
    } catch {
      if (accountId.current !== owner || generation !== profileLoadGeneration.current) return;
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
          <IconButton label={t("chatUi.back")} onPress={goBack}><ChevronLeft color={colors.white} size={23} strokeWidth={2.8} /></IconButton>
          <View style={styles.coverActions}>
            <IconButton label={t("notifications.title")} onPress={openNotifications}><Bell color={colors.white} size={19} /></IconButton>
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(100).duration(500)} style={styles.profileCard}>
        <View style={styles.identityRow}><View style={styles.avatarWrap}>{profile.avatar ? <Image source={{ uri: profile.avatar }} style={styles.avatar} /> : <Text style={[styles.avatarFallback, { fontSize: 42 }]}>{getFruitEmoji(profile.name || profile.handle)}</Text>}</View><View style={styles.identityCopy}><View style={styles.nameRow}><Text style={styles.name}>{profile.name}</Text>{profile.isVerified ? <BadgeCheck color={colors.secondary} size={20} /> : null}</View><View style={styles.handleRow}>{profile.handle ? <Text style={styles.handle}>{profile.handle}</Text> : null}{creator ? <View style={styles.creatorBadge}><Text style={styles.creatorBadgeText}>{t("newFeatures.common.creator")}</Text></View> : null}</View></View></View>
        {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
        <View style={[styles.statsRow, compact && styles.stacked]}>{[{ label: t("newFeatures.directMessages.followers"), value: profile.stats.followerCount }, { label: t("chatUi.following"), value: profile.stats.followingCount }, { label: t("profilePolish.postsReposts"), value: profile.stats.postCount }].map(item => <View key={item.label} style={styles.statItem}><Text style={styles.statValue}>{new Intl.NumberFormat(i18n.language).format(item.value ?? 0)}</Text><Text style={styles.statLabel}>{item.label}</Text></View>)}</View>
        {isSelf ? <><View style={[styles.actionRow, compact && styles.stacked]}><ActionButton icon={<Edit3 color={colors.white} size={17} />} title={t("profile.editProfile")} primary onPress={() => navigation.navigate("EditProfile")} /><ActionButton icon={<Share2 color={colors.primary} size={17} />} title={t("community.share")} onPress={() => void shareProfile()} /></View><Pressable accessibilityRole="button" onPress={() => setQrVisible(true)} style={({ pressed }) => [styles.qrLink, pressed && styles.pressed]}><Text style={styles.qrLinkText}>{t("profilePolish.showQr")}</Text></Pressable></> : <View style={[styles.actionRow, compact && styles.stacked]}><ActionButton icon={<UsersRound color={following ? colors.primary : colors.white} size={17} />} disabled={savingSocial} title={following ? t("chatUi.following") : t("newFeatures.common.follow")} primary={!following} onPress={() => void handleFollow()} /><ActionButton icon={<UserPlus color={friendStatus === "accepted" ? colors.success : colors.primary} size={17} />} disabled={savingSocial || friendStatus === "accepted" || friendStatus === "pending_sent"} title={friendStatus === "accepted" ? t("chatUi.friend") : friendStatus === "pending_sent" ? t("chatUi.requestSent") : friendStatus === "pending_received" ? t("profilePolish.acceptFriend") : t("profilePolish.addFriend")} onPress={() => void handleFriendRequest()} /></View>}
        {!isSelf ? <View style={[styles.utilityRow, compact && styles.stacked]}><ActionButton icon={<MessageCircle color={colors.primary} size={17} />} title={t("newFeatures.common.message")} onPress={() => navigation.navigate("ChatDetail", { recipientUserId: profile.id, recipientName: profile.name })} /><ActionButton icon={<Share2 color={colors.primary} size={17} />} title={t("community.share")} onPress={() => void shareProfile()} /></View> : null}
        {creator && !isSelf ? <View style={styles.alertRow}><View style={{ flex: 1 }}><Text style={styles.alertTitle}>{t("newFeatures.creatorProfile.creatorAlerts")}</Text><Text style={styles.alertText}>{alertsEnabled ? t("profilePolish.alertsOn") : t("newFeatures.creatorProfile.alertsMuted")}</Text></View><Switch accessibilityLabel={t("newFeatures.creatorProfile.creatorAlerts")} disabled={savingAlerts} accessibilityState={{ busy: savingAlerts, disabled: savingAlerts }} value={alertsEnabled} onValueChange={(value) => void toggleAlerts(value)} trackColor={{ false: "#DDD7E2", true: colors.secondary }} thumbColor={colors.white} /></View> : null}
      </Animated.View>


      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRail}>{tabs.map(({ id, labelKey, icon: Icon }) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: activeTab === id }} onPress={() => setActiveTab(id)} style={({ pressed }) => [styles.tab, activeTab === id && styles.tabActive, pressed && styles.pressed]}><Icon color={activeTab === id ? colors.white : colors.muted} size={16} /><Text style={[styles.tabText, activeTab === id && styles.tabTextActive]}>{t(labelKey)}</Text></Pressable>)}</ScrollView>

      {activeTab === "saved" && isSelf && user ? <SavedPostsCollection key={user.id} userId={user.id} /> : activeTab === "about" ? <Animated.View entering={FadeInUp.duration(450)} style={styles.aboutCard}><Text style={styles.sectionTitle}>{t("profileCleanup.about")}</Text><Text style={styles.bodyText}>{profile.bio || t("profilePolish.noBio")}</Text></Animated.View> : <><View style={styles.feedHeader}><Text style={styles.sectionTitle}>{t("profileCleanup.posts")}</Text><Text style={styles.feedCount}>{new Intl.NumberFormat(i18n.language).format(profile.stats.postCount ?? 0)}</Text></View>{visiblePosts.length ? <View style={styles.postGrid}>{visiblePosts.map((post, index) => <ProfilePostTile key={post.id} post={post} onOpen={() => setSelectedPost(post)} index={index} compact={compact} />)}</View> : <View style={styles.emptyCard}><Text style={styles.sectionTitle}>{t("community.noPosts")}</Text><Text style={styles.bodyText}>{t("profileCleanup.emptyPosts")}</Text></View>}</>}
      {activeTab === "posts" && loadedProfile?.nextPosts ? <Pressable accessibilityRole="button" disabled={loadingPosts} onPress={() => void loadMorePosts()} style={styles.qrLink}>{loadingPosts ? <ActivityIndicator /> : <Text style={styles.qrLinkText}>{postsError ? t("common.retry") : t("savedPosts.more")}</Text>}{postsError ? <Text>{t("common.error")}</Text> : null}</Pressable> : null}
      <View style={{ height: 130 }} />
    </ScrollView>
    <PostDetailSheet postId={selectedPost?.originalPostId ?? selectedPost?.id} onClose={() => setSelectedPost(null)} onDeleted={() => void reload()} />
    <Modal transparent visible={qrVisible} animationType="fade" onRequestClose={() => setQrVisible(false)}><View style={styles.modalBackdrop}><Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={() => setQrVisible(false)} style={StyleSheet.absoluteFill} /><ScrollView contentContainerStyle={styles.qrCard} style={{ flexGrow: 0, maxHeight: "90%" }}><View style={styles.previewHeader}><Text style={styles.sectionTitle}>{t("newFeatures.creatorProfile.shareProfile")}</Text><DrawerCloseButton accessibilityLabel={t("common.close")} onPress={() => setQrVisible(false)} style={styles.closeButton} /></View><QRCode value={buildProfileUrl(profile.handle || profile.id)} size={190} color={colors.primary} backgroundColor="#FFFFFF" /><Text style={styles.qrHandle}>{profile.handle || profile.name}</Text><Text style={styles.bodyText}>{t("profilePolish.scanHelp")}</Text><Pressable accessibilityRole="button" onPress={() => { setQrVisible(false); navigation.navigate("ProfileScanner"); }} style={styles.qrScanButton}><Text style={styles.subscribeCtaText}>{t("profilePolish.scanProfile")}</Text></Pressable></ScrollView></View></Modal>
  </SafeAreaView>;
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>{children}</Pressable>;
}

function ActionButton({ icon, title, primary, onPress, disabled }: { icon: React.ReactNode; title: string; primary?: boolean; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionButton, disabled && { opacity: 0.65 }, primary && styles.actionButtonPrimary, pressed && styles.pressed]}>{icon}<Text style={[styles.actionText, primary && styles.actionTextPrimary]}>{title}</Text></Pressable>;
}

function ProfilePostTile({ post, onOpen, index, compact }: { post: CommunityProfilePost; onOpen: () => void; index: number; compact: boolean }) {
  const { t } = useTranslation();
  const label = post.title || post.body || t("profileCleanup.posts");
  return <Animated.View entering={FadeInUp.delay(180 + Math.min(index, 12) * 35).duration(300)} style={[styles.postTileWrap, compact && { width: "50%" }]}><Pressable accessibilityRole="button" accessibilityLabel={`${t("savedPosts.openPost")}: ${label}`} onPress={onOpen} style={({ pressed }) => [styles.postTile, pressed && styles.pressed]}>{post.imageUrl && post.mediaType === "video" ? <ProfileVideoTile uri={post.imageUrl} /> : post.imageUrl ? <Image source={{ uri: post.imageUrl }} style={styles.postTileImage} /> : <LinearGradient colors={[colors.primary, "#A855F7", colors.orange]} style={styles.postTileImage}><Text numberOfLines={4} style={styles.textTileCopy}>{post.body}</Text></LinearGradient>}{post.mediaType === "video" ? <View style={styles.tileVideoBadge}><Play color={colors.white} size={15} fill={colors.white} /></View> : null}{post.originalPostId ? <View style={styles.tileRepostBadge}><Repeat2 color={colors.white} size={13} /><Text numberOfLines={1} style={styles.tileRepostText}>{post.originalAuthorName}</Text></View> : null}</Pressable></Animated.View>;
}

function ProfileVideoTile({ uri }: { uri: string }) {
  return <VideoThumbnailPreview uri={uri} style={styles.postTileImage} />;
}


const styles = StyleSheet.create({
  stacked: { flexDirection: "column" },
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 18, paddingBottom: 30 },
  unavailableCard: { margin: 24, marginTop: 120, borderRadius: 28, padding: 28, alignItems: "center", backgroundColor: colors.card, gap: 12 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.background },
  loadingText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 14 },
  coverWrap: { height: 185, marginHorizontal: -18, overflow: "hidden", backgroundColor: colors.primary },
  coverImage: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  coverTop: { paddingHorizontal: 18, paddingTop: 14, flexDirection: "row", justifyContent: "space-between" },
  coverActions: { flexDirection: "row", gap: 8 },
  iconButton: { width: 48, height: 48, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(26,26,46,0.33)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" },
  profileCard: { marginTop: -36, borderRadius: 28, padding: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)", shadowColor: "#3D3150", shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 13 },
  avatarWrap: { width: 82, height: 82, borderRadius: 41, padding: 3, marginTop: -38, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.primarySoft, overflow: "hidden" },
  avatar: { width: "100%", height: "100%", borderRadius: 38 },
  avatarFallback: { color: colors.primary, fontFamily: "ManropeExtraBold", fontSize: 22 },
  identityCopy: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  name: { flexShrink: 1, color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 22 },
  handleRow: { flexWrap: "wrap", flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  handle: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 13 },
  creatorBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: "#E8F1FF" },
  creatorBadgeText: { color: "#1769B0", fontFamily: "BeVietnamProBold", fontSize: 10 },
  bio: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 20, marginTop: 14 },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 15 },
  statItem: { flexGrow: 1, paddingVertical: 10, alignItems: "center", borderRadius: 15, backgroundColor: "#F8F5FA" },
  statValue: { color: colors.text, fontFamily: "ManropeExtraBold", fontSize: 17 },
  statLabel: { textAlign: "center", color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 12, marginTop: 3 },
  actionRow: { flexDirection: "row", gap: 9, marginTop: 15 },
  utilityRow: { flexDirection: "row", gap: 8, marginTop: 9 },
  actionButton: { flexGrow: 1, flexBasis: 0, minHeight: 48, paddingVertical: 10, borderRadius: 14, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: "rgba(107,56,212,0.14)" },
  actionButtonPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionText: { flexShrink: 1, textAlign: "center", color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 13 },
  actionTextPrimary: { color: colors.white },
  qrLink: { alignSelf: "center", marginTop: 10, paddingHorizontal: 12, paddingVertical: 12, minHeight: 48 },
  qrLinkText: { color: colors.primary, fontFamily: "BeVietnamProBold", fontSize: 11 },
  alertRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: "#F8F5FA" },
  alertTitle: { color: colors.text, fontFamily: "ManropeBold", fontSize: 12 },
  alertText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 10, marginTop: 3 },
  tabRail: { gap: 8, paddingVertical: 15 },
  tab: { minHeight: 48, paddingVertical: 10, borderRadius: 14, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.78)", borderWidth: 1, borderColor: colors.line },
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
  tileVideoBadge: { position: "absolute", top: 7, right: 7, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.42)" },
  tileRepostBadge: { position: "absolute", left: 5, right: 5, bottom: 5, minHeight: 25, borderRadius: 13, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(0,106,97,0.88)" },
  tileRepostText: { flex: 1, color: colors.white, fontSize: 9, fontFamily: "BeVietnamProBold" },
  textTileCopy: { color: colors.white, fontFamily: "ManropeBold", fontSize: 12, lineHeight: 16, padding: 10, textAlign: "center" },
  aboutCard: { padding: 17, borderRadius: 23, backgroundColor: colors.card, borderWidth: 1, borderColor: "rgba(255,255,255,0.78)" },
  bodyText: { color: colors.muted, fontFamily: "BeVietnamPro", fontSize: 13, lineHeight: 20, marginTop: 7 },
  emptyCard: { alignItems: "center", padding: 25, borderRadius: 23, backgroundColor: colors.card },
  modalBackdrop: { flex: 1, justifyContent: "center", padding: 18, backgroundColor: "rgba(26,26,46,0.45)" },
  qrCard: { alignItems: "center", padding: 20, borderRadius: 25, backgroundColor: "#FCFAFD" },
  qrHandle: { color: colors.primary, fontFamily: "ManropeBold", fontSize: 16, marginTop: 14 },
  previewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeButton: { width: 48, height: 48, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  subscribeCta: { alignItems: "center", paddingVertical: 12, borderRadius: 14, marginTop: 14, backgroundColor: colors.primary },
  qrScanButton: { alignSelf: "center", alignItems: "center", justifyContent: "center", minWidth: 168, minHeight: 52, paddingHorizontal: 26, paddingVertical: 14, borderRadius: 16, marginTop: 18, backgroundColor: colors.primary },
  subscribeCtaText: { color: colors.white, fontFamily: "BeVietnamProBold", fontSize: 12 },
});

export default CommunityProfileScreen;
