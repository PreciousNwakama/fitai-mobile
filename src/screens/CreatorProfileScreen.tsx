import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Bookmark, ChevronLeft, Heart, LockKeyhole, MessageCircle, MoreHorizontal, Play, Radio, Share2, ShoppingBag, Star, UsersRound, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Image, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import { usePremium } from "../data/premium";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { loadCreatorActiveLiveSession, type LiveSession } from "../services/LiveSessionService";

type CreatorTab = "feed" | "exclusive" | "shop" | "live" | "community";
type CreatorPostType = "free" | "exclusive" | "vip" | "shop" | "live";

type CreatorPost = {
  id: string;
  type: CreatorPostType;
  contentKey: string;
  image: string;
  likes: number;
  comments: number;
  shares: number;
  timestamp: string;
  locked?: boolean;
};

type CreatorStatKey = "members" | "premium" | "vip" | "sold";

const creatorColors = {
  background: "#F6FAFE",
  surface: "#FFFFFF",
  surfaceContainer: "#EAEEF2",
  surfaceContainerLow: "#F0F4F8",
  textPrimary: "#171C1F",
  textSecondary: "#44474E",
  textMuted: "rgba(23,28,31,0.48)",
  primary: "#000515",
  primaryContainer: "#0A1E3D",
  secondary: "#0058BE",
  tertiary: "#080022",
  outline: "#C5C6CF",
  success: "#0F9F6E",
  warning: "#F59E0B",
  danger: "#E5484D"
};

const creatorData = {
  id: "1",
  name: "Sarah Miller",
  handle: "@sarah_fit",
  avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=360&q=85",
  coverImage: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85",
  rating: 4.9,
  ratingCount: "2.3k",
  stats: {
    members: 12400,
    premium: 847,
    vip: 142,
    sold: 3200
  },
  isLive: true,
  posts: [
    {
      id: "mobility-flow",
      type: "free",
      contentKey: "newFeatures.creatorProfile.posts.mobility",
      image: "https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?auto=format&fit=crop&w=900&q=85",
      likes: 1200,
      comments: 48,
      shares: 31,
      timestamp: "2h ago"
    },
    {
      id: "vip-glutes",
      type: "vip",
      contentKey: "newFeatures.creatorProfile.posts.glutes",
      image: "https://images.unsplash.com/photo-1517963628607-235ccdd5476c?auto=format&fit=crop&w=900&q=85",
      likes: 500,
      comments: 20,
      shares: 12,
      timestamp: "5h ago",
      locked: true
    },
    {
      id: "meal-prep",
      type: "exclusive",
      contentKey: "newFeatures.creatorProfile.posts.mealPrep",
      image: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=85",
      likes: 942,
      comments: 64,
      shares: 45,
      timestamp: "Yesterday",
      locked: true
    },
    {
      id: "live-core",
      type: "live",
      contentKey: "newFeatures.creatorProfile.posts.core",
      image: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=85",
      likes: 2100,
      comments: 184,
      shares: 77,
      timestamp: "2d ago"
    },
    {
      id: "bands-shop",
      type: "shop",
      contentKey: "newFeatures.creatorProfile.posts.bands",
      image: "https://images.unsplash.com/photo-1576678927484-cc907957088c?auto=format&fit=crop&w=900&q=85",
      likes: 378,
      comments: 22,
      shares: 18,
      timestamp: "3d ago"
    }
  ] satisfies CreatorPost[]
};

const tabs: Array<{ id: CreatorTab; labelKey: string; icon: typeof UsersRound }> = [
  { id: "feed", labelKey: "newFeatures.creatorProfile.tabs.feed", icon: UsersRound },
  { id: "exclusive", labelKey: "newFeatures.creatorProfile.tabs.exclusive", icon: LockKeyhole },
  { id: "shop", labelKey: "newFeatures.creatorProfile.tabs.shop", icon: ShoppingBag },
  { id: "live", labelKey: "newFeatures.creatorProfile.tabs.live", icon: Radio },
  { id: "community", labelKey: "newFeatures.creatorProfile.tabs.community", icon: MessageCircle }
];

const statLabels: Record<CreatorStatKey, string> = {
  members: "newFeatures.creatorProfile.stats.members",
  premium: "newFeatures.creatorProfile.stats.premium",
  vip: "newFeatures.creatorProfile.stats.vip",
  sold: "newFeatures.creatorProfile.stats.sold"
};

export function CreatorProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "CreatorProfile">>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const premium = usePremium();
  const [activeTab, setActiveTab] = useState<CreatorTab>("feed");
  const [following, setFollowing] = useState(creatorData.isLive ? false : true);
  const subscribed = premium.isPremium;
  const [creatorNotificationsEnabled, setCreatorNotificationsEnabled] = useState(true);
  const [likedPostIds, setLikedPostIds] = useState<string[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [activeLiveSession, setActiveLiveSession] = useState<LiveSession | null>(null);
  const entrance = useRef(new Animated.Value(0)).current;
  const creator = creatorData;
  useEffect(() => {
    let active = true;
    const creatorId = route.params?.creatorId;
    if (!creatorId) return () => { active = false; };
    void loadCreatorActiveLiveSession(creatorId).then((session) => { if (active) setActiveLiveSession(session); }).catch(() => { if (active) setActiveLiveSession(null); });
    return () => { active = false; };
  }, [route.params?.creatorId]);

  const filteredPosts = useMemo(() => {
    switch (activeTab) {
      case "exclusive":
        return creator.posts.filter((post) => post.type === "exclusive" || post.type === "vip");
      case "shop":
        return creator.posts.filter((post) => post.type === "shop");
      case "live":
        return creator.posts.filter((post) => post.type === "live");
      case "community":
        return creator.posts.filter((post) => post.type === "free" || post.type === "live");
      default:
        return creator.posts;
    }
  }, [activeTab, creator.posts]);

  const animatedStyle = {
    opacity: entrance,
    transform: [
      {
        translateY: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0]
        })
      }
    ]
  };

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      tension: 68,
      friction: 10,
      useNativeDriver: true
    }).start();
  }, [entrance]);

  useEffect(() => {
    let mounted = true;

    async function loadCreatorNotificationPreference() {
      if (!supabase || !user) {
        return;
      }

      const { data } = await supabase
        .from("creator_notification_preferences")
        .select("enabled")
        .eq("user_id", user.id)
        .eq("creator_id", creator.id)
        .maybeSingle();

      if (mounted && typeof data?.enabled === "boolean") {
        setCreatorNotificationsEnabled(data.enabled);
      }
    }

    void loadCreatorNotificationPreference();

    return () => {
      mounted = false;
    };
  }, [creator.id, user]);

  function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Community");
  }

  function selectTab(tab: CreatorTab) {
    HapticService.selection();
    if (tab === "community") {
      navigation.navigate("CommunityChat", { channelId: "general" });
      return;
    }

    setActiveTab(tab);
  }

  function toggleFollow() {
    HapticService.selection();
    setFollowing((current) => !current);
  }

  function toggleSubscribe() {
    HapticService.success();
    navigation.navigate("Pricing");
  }

  async function toggleCreatorNotifications(value: boolean) {
    HapticService.selection();
    setCreatorNotificationsEnabled(value);

    if (!supabase || !user) {
      return;
    }

      const { error } = await supabase
      .from("creator_notification_preferences")
      .upsert({
        user_id: user.id,
        creator_id: creator.id,
        enabled: value,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id,creator_id" });

    if (error) {
      setCreatorNotificationsEnabled(!value);
      Alert.alert(t("newFeatures.creatorProfile.notificationPreference"), t("newFeatures.creatorProfile.notificationPreferenceError"));
    }
  }

  function toggleLike(postId: string) {
    HapticService.selection();
    setLikedPostIds((current) => current.includes(postId) ? current.filter((id) => id !== postId) : [...current, postId]);
  }

  function toggleSave(postId: string) {
    HapticService.selection();
    setSavedPostIds((current) => current.includes(postId) ? current.filter((id) => id !== postId) : [...current, postId]);
  }

  async function shareCreatorPost(post: CreatorPost) {
    HapticService.selection();
    await Share.share({
      title: `${creator.name} on Peefit`,
      message: t("newFeatures.creatorProfile.sharePostMessage", {
        name: creator.name,
        content: t(post.contentKey),
        suffix: route.params?.creatorId ? t("newFeatures.creatorProfile.sharedCreatorSuffix", { id: route.params.creatorId }) : ""
      })
    });
  }

  function openCreatorOptions() {
    HapticService.selection();
    Alert.alert(t("newFeatures.creatorProfile.creatorOptions"), t("newFeatures.common.chooseAction"), [
      {
        text: t("newFeatures.creatorProfile.shareProfile"),
        onPress: () => {
          void Share.share({
            title: `${creator.name} on Peefit`,
            message: t("newFeatures.creatorProfile.shareProfileMessage", { name: creator.name })
          });
        }
      },
      { text: t("newFeatures.creatorProfile.openCommunity"), onPress: () => navigation.navigate("CommunityChat", { channelId: "general" }) },
      { text: t("common.cancel"), style: "cancel" }
    ]);
  }

  function openPost(post: CreatorPost) {
    if (post.type === "live") {
      HapticService.selection();
      if (activeLiveSession) navigation.navigate("LiveWorkout", { streamId: activeLiveSession.id });
      else Alert.alert("Creator is offline", "This creator does not have an active live session right now.");
      return;
    }

    if (post.locked && !subscribed) {
      HapticService.warning();
      setSelectedPost(post);
      return;
    }

    HapticService.selection();
    setSelectedPost(post);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <Image source={{ uri: creator.coverImage }} style={styles.bannerImage} />
          <LinearGradient colors={["rgba(0,5,21,0.08)", "rgba(0,5,21,0.72)"]} style={styles.bannerOverlay} />
          <View style={styles.bannerTopRow}>
            <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <ChevronLeft color="#FFFFFF" size={23} strokeWidth={2.6} />
            </Pressable>
            <View style={styles.bannerActions}>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <Bell color="#FFFFFF" size={19} strokeWidth={2.4} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={openCreatorOptions} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <MoreHorizontal color="#FFFFFF" size={21} strokeWidth={2.6} />
              </Pressable>
            </View>
          </View>
          <View style={styles.bannerBottom}>
            {creator.isLive ? (
              <BlurView intensity={24} tint="dark" style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{t("newFeatures.creatorProfile.liveNow")}</Text>
              </BlurView>
            ) : null}
            <Text style={styles.channelName}>{creator.name}</Text>
            <View style={styles.ratingRow}>
              <Star color="#FBBF24" fill="#FBBF24" size={15} />
              <Text style={styles.ratingText}>{creator.rating} ({creator.ratingCount})</Text>
            </View>
          </View>
        </View>

        <Animated.View style={[styles.profileCard, animatedStyle]}>
          <View style={styles.profileHeader}>
            <View style={styles.avatarWrap}>
              <Image source={{ uri: creator.avatar }} style={styles.avatar} />
            </View>
            <View style={styles.profileIdentity}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={styles.creatorName}>{creator.name}</Text>
                <VerifiedBadge />
              </View>
              <View style={styles.handleRow}>
                <Text style={styles.creatorHandle}>{creator.handle}</Text>
                <View style={styles.creatorBadge}>
                  <Text style={styles.creatorBadgeText}>{t("newFeatures.common.creator")}</Text>
                </View>
              </View>
            </View>
          </View>

          <Text style={styles.bio}>{t("newFeatures.creatorProfile.bio")}</Text>

          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" onPress={toggleFollow} style={({ pressed }) => [styles.followButton, pressed && styles.buttonPressed]}>
              <LinearGradient colors={following ? ["#334155", "#0A1E3D"] : ["#0058BE", "#0A1E3D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.followGradient}>
                <Text style={styles.followText}>{following ? t("newFeatures.common.following") : t("newFeatures.common.follow")}</Text>
              </LinearGradient>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={toggleSubscribe} style={({ pressed }) => [styles.subscribeButton, subscribed && styles.subscribeButtonActive, pressed && styles.buttonPressed]}>
              <Text style={[styles.subscribeText, subscribed && styles.subscribeTextActive]}>{subscribed ? t("newFeatures.common.subscribed") : t("newFeatures.common.subscribe")}</Text>
            </Pressable>
          </View>

          <View style={styles.creatorNotificationRow}>
            <View style={styles.creatorNotificationCopy}>
              <Text style={styles.creatorNotificationTitle}>{t("newFeatures.creatorProfile.creatorAlerts")}</Text>
              <Text style={styles.creatorNotificationSubtitle}>{creatorNotificationsEnabled ? t("newFeatures.creatorProfile.alertsOn") : t("newFeatures.creatorProfile.alertsMuted")}</Text>
            </View>
            <Switch
              value={creatorNotificationsEnabled}
              onValueChange={(value) => void toggleCreatorNotifications(value)}
              trackColor={{ false: "#DFE3E7", true: creatorColors.secondary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#DFE3E7"
            />
          </View>
        </Animated.View>

        <Animated.View style={[styles.statsGrid, animatedStyle]}>
          {(Object.keys(creator.stats) as CreatorStatKey[]).map((key) => (
            <View key={key} style={styles.statCard}>
              <Text style={styles.statValue}>{formatCount(creator.stats[key])}</Text>
              <Text style={styles.statLabel}>{t(statLabels[key])}</Text>
            </View>
          ))}
        </Animated.View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <Pressable key={tab.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectTab(tab.id)} style={({ pressed }) => [styles.tabPill, selected && styles.tabPillActive, pressed && styles.pressed]}>
                <Icon color={selected ? "#FFFFFF" : creatorColors.textSecondary} size={15} strokeWidth={2.4} />
                <Text style={[styles.tabText, selected && styles.tabTextActive]}>{t(tab.labelKey)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.feedHeader}>
          <Text style={styles.feedTitle}>{t(tabs.find((tab) => tab.id === activeTab)?.labelKey ?? "newFeatures.creatorProfile.tabs.feed")}</Text>
          <Text style={styles.feedSubtitle}>{filteredPosts.length} {t("newFeatures.common.posts")}</Text>
        </View>

        {filteredPosts.map((post, index) => (
          <Animated.View key={post.id} style={[animatedStyle, { transform: [...animatedStyle.transform, { scale: 1 }] }]}>
            <CreatorPostCard
              creatorName={creator.name}
              creatorHandle={creator.handle}
              creatorAvatar={creator.avatar}
              post={post}
              index={index}
              liked={likedPostIds.includes(post.id)}
              saved={savedPostIds.includes(post.id)}
              subscribed={subscribed}
              content={t(post.contentKey)}
              onOpen={() => openPost(post)}
              onLike={() => toggleLike(post.id)}
              onSave={() => toggleSave(post.id)}
              onShare={() => void shareCreatorPost(post)}
            />
          </Animated.View>
        ))}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <PostDetailModal
        post={selectedPost}
        creatorName={creator.name}
        creatorAvatar={creator.avatar}
        subscribed={subscribed}
        content={selectedPost ? t(selectedPost.contentKey) : ""}
        timestamp={selectedPost?.timestamp ?? ""}
        onSubscribe={toggleSubscribe}
        onClose={() => setSelectedPost(null)}
      />
    </SafeAreaView>
  );
}

function VerifiedBadge() {
  return (
    <View style={styles.verifiedBadge}>
      <Text style={styles.verifiedText}>✓</Text>
    </View>
  );
}

function CreatorPostCard({
  creatorName,
  creatorHandle,
  creatorAvatar,
  post,
  content,
  index,
  liked,
  saved,
  subscribed,
  onOpen,
  onLike,
  onSave,
  onShare
}: {
  creatorName: string;
  creatorHandle: string;
  creatorAvatar: string;
  post: CreatorPost;
  content: string;
  index: number;
  liked: boolean;
  saved: boolean;
  subscribed: boolean;
  onOpen: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}) {
  const locked = Boolean(post.locked && !subscribed);

  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.postCard, pressed && styles.cardPressed, index === 0 && styles.firstPostCard]}>
      <View style={styles.postHeader}>
        <Image source={{ uri: creatorAvatar }} style={styles.postAvatar} />
        <View style={styles.postIdentity}>
          <View style={styles.postNameRow}>
            <Text numberOfLines={1} style={styles.postCreatorName}>{creatorName}</Text>
            <Text style={styles.postVerified}>v</Text>
          </View>
          <Text style={styles.postMeta}>{creatorHandle} - {post.timestamp}</Text>
        </View>
        <PostTypeTag type={post.type} locked={locked} />
      </View>

      <Text style={styles.postContent}>{content}</Text>

      <View style={styles.mediaWrap}>
        <Image source={{ uri: post.image }} style={[styles.postImage, locked && styles.postImageLocked]} />
        {post.type === "live" ? (
          <View style={styles.playButton}>
            <Play color="#FFFFFF" fill="#FFFFFF" size={18} />
          </View>
        ) : null}
        {locked ? (
          <BlurView intensity={20} tint="light" style={styles.lockOverlay}>
            <View style={styles.lockIconWrap}>
              <LockKeyhole color="#FFFFFF" size={22} strokeWidth={2.5} />
            </View>
            <LockCopy type={post.type} />
          </BlurView>
        ) : null}
      </View>

      <View style={styles.engagementRow}>
        <EngagementButton icon={Heart} label={formatCount(post.likes + (liked ? 1 : 0))} active={liked} activeColor={creatorColors.danger} onPress={onLike} />
        <EngagementButton icon={MessageCircle} label={formatCount(post.comments)} onPress={onOpen} />
        <EngagementButton icon={Share2} label={formatCount(post.shares)} onPress={onShare} />
        <EngagementButton icon={Bookmark} label="" active={saved} activeColor={creatorColors.secondary} onPress={onSave} />
      </View>
    </Pressable>
  );
}

function PostTypeTag({ type, locked }: { type: CreatorPostType; locked: boolean }) {
  const { t } = useTranslation();
  const label = type === "vip" ? t("newFeatures.common.vip") : type === "exclusive" ? t("newFeatures.common.exclusive") : type === "shop" ? t("newFeatures.common.shop") : type === "live" ? t("newFeatures.common.live") : t("newFeatures.common.free");
  const color = type === "vip" ? "#7C3AED" : type === "exclusive" ? "#0058BE" : type === "shop" ? "#0F9F6E" : type === "live" ? "#E5484D" : "#64748B";

  return (
    <View style={[styles.typeTag, { backgroundColor: `${color}18` }]}>
      {locked ? <LockKeyhole color={color} size={11} strokeWidth={2.6} /> : null}
      <Text style={[styles.typeTagText, { color }]}>{label}</Text>
    </View>
  );
}

function LockCopy({ type }: { type: CreatorPostType }) {
  const { t } = useTranslation();

  return (
    <>
      <Text style={styles.lockTitle}>{type === "vip" ? t("newFeatures.creatorProfile.vipContent") : t("newFeatures.creatorProfile.exclusiveContent")}</Text>
      <Text style={styles.lockText}>{t("newFeatures.creatorProfile.subscribeToUnlock")}</Text>
    </>
  );
}

function EngagementButton({
  icon: Icon,
  label,
  active,
  activeColor = creatorColors.primary,
  onPress
}: {
  icon: typeof Heart;
  label: string;
  active?: boolean;
  activeColor?: string;
  onPress: () => void;
}) {
  const color = active ? activeColor : creatorColors.textSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
      style={({ pressed }) => [styles.engagementButton, active && styles.engagementButtonActive, pressed && styles.pressed]}
    >
      <Icon color={color} fill={active && Icon === Heart ? color : "transparent"} size={19} strokeWidth={2.4} />
      {label ? <Text style={[styles.engagementText, active && { color }]}>{label}</Text> : null}
    </Pressable>
  );
}

function PostDetailModal({
  post,
  creatorName,
  creatorAvatar,
  subscribed,
  content,
  timestamp,
  onSubscribe,
  onClose
}: {
  post: CreatorPost | null;
  creatorName: string;
  creatorAvatar: string;
  subscribed: boolean;
  content: string;
  timestamp: string;
  onSubscribe: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  if (!post) {
    return null;
  }

  const locked = post.locked && !subscribed;

  return (
    <Modal transparent visible={Boolean(post)} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.detailSheet}>
          <View style={styles.detailHandle} />
          <View style={styles.detailHeader}>
            <Image source={{ uri: creatorAvatar }} style={styles.detailAvatar} />
            <View style={styles.detailIdentity}>
              <Text style={styles.detailTitle}>{creatorName}</Text>
              <Text style={styles.detailSubtitle}>{timestamp}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <X color={creatorColors.textSecondary} size={20} strokeWidth={2.6} />
            </Pressable>
          </View>

          <Image source={{ uri: post.image }} style={[styles.detailImage, locked && styles.detailImageLocked]} />
          <Text style={styles.detailContent}>{content}</Text>

          {locked ? (
            <View style={styles.unlockCard}>
              <LockKeyhole color={creatorColors.primaryContainer} size={22} />
              <View style={styles.unlockCopy}>
                <Text style={styles.unlockTitle}>{t("newFeatures.creatorProfile.unlockCreatorContent")}</Text>
                <Text style={styles.unlockText}>{t("newFeatures.creatorProfile.unlockCreatorText")}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={onSubscribe} style={({ pressed }) => [styles.unlockButton, pressed && styles.buttonPressed]}>
                <Text style={styles.unlockButtonText}>{t("newFeatures.common.subscribe")}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function formatCount(value: number) {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(value >= 10000000 ? 0 : 1)}M`;
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  }

  return String(value);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: creatorColors.background
  },
  content: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    paddingBottom: 34
  },
  banner: {
    height: 246,
    overflow: "hidden",
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 30,
    backgroundColor: creatorColors.surfaceContainer
  },
  bannerImage: {
    width: "100%",
    height: "100%"
  },
  bannerOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  bannerTopRow: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  bannerActions: {
    flexDirection: "row",
    gap: 8
  },
  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.26)",
    borderRadius: 21,
    backgroundColor: "rgba(0,5,21,0.28)"
  },
  bannerBottom: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 18
  },
  liveBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    overflow: "hidden",
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 999,
    backgroundColor: "rgba(229,72,77,0.22)"
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#FF4D5D"
  },
  liveText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 13
  },
  channelName: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5
  },
  ratingText: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  profileCard: {
    marginHorizontal: 14,
    marginTop: -24,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.56)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.94)",
    shadowColor: creatorColors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.1,
    shadowRadius: 32,
    elevation: 6
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13
  },
  avatarWrap: {
    width: 78,
    height: 78,
    overflow: "hidden",
    borderWidth: 4,
    borderColor: "#FFFFFF",
    borderRadius: 39,
    backgroundColor: creatorColors.surfaceContainer
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  profileIdentity: {
    flex: 1,
    minWidth: 0
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  creatorName: {
    flex: 1,
    minWidth: 0,
    color: creatorColors.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: creatorColors.secondary
  },
  verifiedText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14
  },
  creatorHandle: {
    color: creatorColors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  handleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 2
  },
  creatorBadge: {
    minHeight: 20,
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "rgba(0,88,190,0.1)"
  },
  creatorBadgeText: {
    color: creatorColors.secondary,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13
  },
  bio: {
    color: creatorColors.textSecondary,
    marginTop: 14,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 21
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 15
  },
  followButton: {
    flex: 1.05,
    height: 48,
    overflow: "hidden",
    borderRadius: 18
  },
  followGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  followText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  subscribeButton: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.12)",
    borderRadius: 18,
    backgroundColor: creatorColors.surfaceContainerLow
  },
  subscribeButtonActive: {
    backgroundColor: "#E7F0FF",
    borderColor: "rgba(0,88,190,0.24)"
  },
  subscribeText: {
    color: creatorColors.primaryContainer,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  subscribeTextActive: {
    color: creatorColors.secondary
  },
  creatorNotificationRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 18,
    backgroundColor: creatorColors.surfaceContainerLow
  },
  creatorNotificationCopy: {
    flex: 1,
    minWidth: 0
  },
  creatorNotificationTitle: {
    color: creatorColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  creatorNotificationSubtitle: {
    color: creatorColors.textSecondary,
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15
  },
  statsGrid: {
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 14,
    marginTop: 14
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    borderRadius: 18,
    backgroundColor: creatorColors.surface,
    shadowColor: creatorColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 3
  },
  statValue: {
    color: creatorColors.textPrimary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23
  },
  statLabel: {
    color: creatorColors.textMuted,
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.2,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  tabRow: {
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 10
  },
  tabPill: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: creatorColors.surfaceContainerLow
  },
  tabPillActive: {
    backgroundColor: creatorColors.primaryContainer
  },
  tabText: {
    color: creatorColors.textSecondary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  tabTextActive: {
    color: "#FFFFFF"
  },
  feedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 14,
    marginTop: 2,
    marginBottom: 10
  },
  feedTitle: {
    color: creatorColors.textPrimary,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  feedSubtitle: {
    color: creatorColors.textMuted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  postCard: {
    overflow: "hidden",
    marginHorizontal: 14,
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    borderRadius: 22,
    backgroundColor: creatorColors.surface,
    shadowColor: creatorColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 4
  },
  firstPostCard: {
    marginTop: 0
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  postAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: creatorColors.surfaceContainer
  },
  postIdentity: {
    flex: 1,
    minWidth: 0
  },
  postNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  postCreatorName: {
    color: creatorColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  postVerified: {
    color: creatorColors.secondary,
    fontSize: 12,
    fontWeight: "900"
  },
  postMeta: {
    color: creatorColors.textMuted,
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  typeTag: {
    minHeight: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 999
  },
  typeTagText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  postContent: {
    color: creatorColors.textSecondary,
    marginTop: 12,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 21
  },
  mediaWrap: {
    position: "relative",
    width: "100%",
    aspectRatio: 16 / 10,
    overflow: "hidden",
    marginTop: 12,
    borderRadius: 18,
    backgroundColor: creatorColors.surfaceContainer
  },
  postImage: {
    width: "100%",
    height: "100%"
  },
  postImageLocked: {
    opacity: 0.72
  },
  playButton: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -27,
    marginLeft: -27,
    borderRadius: 27,
    backgroundColor: "rgba(0,5,21,0.72)"
  },
  lockOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  lockIconWrap: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: creatorColors.primaryContainer
  },
  lockTitle: {
    color: creatorColors.textPrimary,
    marginTop: 9,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  lockText: {
    color: creatorColors.textSecondary,
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  engagementRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 13
  },
  engagementButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: creatorColors.surfaceContainerLow
  },
  engagementButtonActive: {
    backgroundColor: "#F8FBFF"
  },
  engagementText: {
    color: creatorColors.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,5,21,0.28)"
  },
  detailSheet: {
    maxHeight: "88%",
    padding: 18,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: creatorColors.surface
  },
  detailHandle: {
    width: 44,
    height: 4,
    alignSelf: "center",
    marginBottom: 16,
    borderRadius: 999,
    backgroundColor: "rgba(23,28,31,0.16)"
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14
  },
  detailAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21
  },
  detailIdentity: {
    flex: 1,
    minWidth: 0
  },
  detailTitle: {
    color: creatorColors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 20
  },
  detailSubtitle: {
    color: creatorColors.textMuted,
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: creatorColors.surfaceContainerLow
  },
  detailImage: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: 22,
    backgroundColor: creatorColors.surfaceContainer
  },
  detailImageLocked: {
    opacity: 0.58
  },
  detailContent: {
    color: creatorColors.textSecondary,
    marginTop: 14,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 23
  },
  unlockCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
    padding: 13,
    borderRadius: 18,
    backgroundColor: "#F0F4F8"
  },
  unlockCopy: {
    flex: 1,
    minWidth: 0
  },
  unlockTitle: {
    color: creatorColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  unlockText: {
    color: creatorColors.textSecondary,
    marginTop: 2,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15
  },
  unlockButton: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: creatorColors.primaryContainer
  },
  unlockButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  pressed: {
    opacity: 0.78
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  },
  cardPressed: {
    transform: [{ translateY: -2 }],
    shadowOpacity: 0.14
  },
  bottomSpacer: {
    height: 20
  }
});
