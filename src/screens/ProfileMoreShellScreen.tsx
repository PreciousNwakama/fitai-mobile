import { hubRelease, hubFeatureVisible } from "../config/hubRelease";
import { chatT } from "../utils/chatLocalization";
import { useOpenNotifications } from "../hooks/useOpenNotifications";
import { DrawerCloseButton, DrawerResizeButton } from "../components/DrawerControls";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { MaterialIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Bell, BadgeCheck, Bookmark, Camera, CalendarDays, ChartNoAxesCombined, ChevronRight, Film, Gift, Grid3X3, HeartPulse, ImagePlus, MapPin, MessageCircle, Pencil, Radio, Scale, Settings, Sparkles, TrendingUp } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useState } from "react";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AppScreen } from "../components";
import { EducationInfoButton, type EducationTerm } from "../components/education";
import { useAuth } from "../data/auth";
import { loadSocialConnections } from "../services/SocialService";
import { useProfile } from "../data/profile";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { healthService } from "../services/HealthService";
import { createLiveSession } from "../services/LiveSessionService";
import { getFruitEmoji } from "../utils/avatar";
import { localizeWorkoutGoal } from "../utils/workoutLocalization";

const profileColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.88)",
  primary: "#1A1A2E",
  primaryLight: "#EEE7FF",
  accent: "#6B38D4",
  purple: "#A855F7",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  teal: "#006A61",
  textSecondary: "#494454",
  textMuted: "#8F8997",
  border: "rgba(255,255,255,0.72)"
};

export function ProfileMoreShellScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const openNotifications = useOpenNotifications();
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const auth = useAuth();
  const { profile, loading, error, refreshProfile, updateCachedProfile } = useProfile();
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [healthConnected, setHealthConnected] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [mediaComposer, setMediaComposer] = useState<{ type: "reel" | "story" | "highlight"; assets: Array<{ uri: string; type?: string }> } | null>(null);
  const [mediaComposerExpanded, setMediaComposerExpanded] = useState(true);
  const [connectionCounts, setConnectionCounts] = useState({ followers: 0, following: 0, subscribers: 0 });

  const accountName = profile.fullName || auth.user?.user_metadata?.full_name || auth.user?.email?.split("@")[0] || "Peefit Member";
  const accountHandle = profile.handle?.startsWith("@") ? profile.handle : profile.handle ? `@${profile.handle}` : `@${(accountName || "peefit_member").toLowerCase().replace(/[^a-z0-9_]+/g, "_")}`;
  const goalText = profile.fitnessGoal
    ? profile.fitnessGoal === "maintain" ? t("profile.maintainWeight", { defaultValue: "Maintain weight" }) : localizeWorkoutGoal(i18n.language, profile.fitnessGoal)
    : profile.onboardingSkipped
      ? t("profile.profileSkipped", { defaultValue: "Profile Skipped" })
      : t("profile.setYourGoal", { defaultValue: "Set Your Goal" });
  const weight = profile.weightKg ? round(profile.weightKg) : undefined;
  const height = profile.heightCm ? round(profile.heightCm) : undefined;
  const goalWeight = weight ? Math.max(40, weight - (profile.fitnessGoal === "lose_fat" ? 4 : 0)) : undefined;
  const fruitEmoji = getFruitEmoji(accountName || accountHandle);

  useEffect(() => {
    if (!uploadingAvatar && profile.avatarUrl) {
      setAvatarUrl(appendAvatarCacheBust(profile.avatarUrl));
    }
  }, [profile.avatarUrl, uploadingAvatar]);

  useFocusEffect(
    useCallback(() => {
      void refreshProfile({ silent: true });
      void checkHealthConnection();
      if (auth.user?.id) void loadSocialConnections(auth.user.id).then((connections) => setConnectionCounts({ followers: connections.followers.length, following: connections.following.length, subscribers: connections.subscribers.length })).catch(() => undefined);
      return undefined;
    }, [auth.user?.id, refreshProfile])
  );

  async function checkHealthConnection() {
    setHealthConnected(await healthService.isConnected());
  }

  async function handleAvatarPress() {
    if (!auth.user) {
      Alert.alert(t("auth.signIn", { defaultValue: "Sign in" }), t("profile.signInToUploadAvatar", { defaultValue: "Please sign in to upload a profile photo." }));
      return;
    }

    if (!supabase) {
      Alert.alert(t("settings.syncUnavailable", { defaultValue: "Sync unavailable" }), t("profile.avatarSupabaseRequired", { defaultValue: "Supabase must be configured before profile photos can upload." }));
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.photoPermissionTitle", { defaultValue: "Permission needed" }), t("profile.photoPermissionMessage", { defaultValue: "Please allow photo access to change your profile picture." }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82
    });

    if (result.canceled || !result.assets[0]?.uri) {
      return;
    }

    const nextLocalAvatarUri = result.assets[0].uri;
    const previousAvatarUrl = avatarUrl;
    setAvatarUrl(nextLocalAvatarUri);
    setUploadingAvatar(true);
    try {
      const uploadedAvatarUrl = await uploadAvatar(nextLocalAvatarUri, auth.user.id);
      updateCachedProfile({ avatarUrl: uploadedAvatarUrl });
      setAvatarUrl(appendAvatarCacheBust(uploadedAvatarUrl));
      void refreshProfile({ silent: true }).catch(() => {
        setAvatarUrl(appendAvatarCacheBust(uploadedAvatarUrl));
      });
    } catch (uploadError) {
      setAvatarUrl(previousAvatarUrl);
      Alert.alert(t("common.error", { defaultValue: "Error" }), uploadError instanceof Error ? uploadError.message : t("profile.avatarUploadFailed", { defaultValue: "Failed to upload avatar. Please try again." }));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleCreateAction(type: "reel" | "post" | "story" | "highlight" | "live") {
    setCreateSheetOpen(false);
    if (!hubFeatureVisible(type)) return;

    if (type === "live") {
      if (!hubRelease.live) return;
      try {
        const access = await createLiveSession({ title: `${accountName}'s live session`, description: "Join me live on Peefit." });
        navigation.navigate("LiveWorkout", { streamId: access.session.id });
      } catch (reason) {
        Alert.alert("Live session unavailable", reason instanceof Error ? reason.message : "Peefit could not start the live session.");
      }
      return;
    }

    if (type === "post" || type === "story") {
      navigation.navigate("Community", { create: type });
      return;
    }

    setMediaComposer({ type, assets: [] });
    setMediaComposerExpanded(true);
  }

  async function chooseComposerMedia() {
    if (!mediaComposer) {
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.photoPermissionTitle", { defaultValue: "Permission needed" }), t("profile.photoPermissionMessage", { defaultValue: "Please allow photo access to choose media." }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: mediaComposer.type !== "story",
      quality: 0.85
    });

    if (!result.canceled) {
      setMediaComposer((current) => current ? {
        ...current,
        assets: result.assets.map((asset) => ({ uri: asset.uri, type: asset.type ?? undefined }))
      } : current);
    }
  }

  async function uploadAvatar(uri: string, userId: string) {
    if (!supabase) {
      throw new Error(t("profile.avatarSupabaseRequired", { defaultValue: "Supabase must be configured before profile photos can upload." }));
    }

    const extension = getImageExtension(uri);
    const fileBody = decode(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }));
    const filePath = `${userId}/avatar.${extension}`;

    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, fileBody, {
      cacheControl: "3600",
      contentType: getImageMimeType(extension),
      upsert: true
    });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const nextAvatarUrl = data.publicUrl;

    const { error: updateError } = await supabase.from("profiles").update({ avatar_url: nextAvatarUrl, updated_at: new Date().toISOString() }).eq("id", userId);
    if (updateError) {
      throw updateError;
    }

    return nextAvatarUrl;
  }

  if (!fontsLoaded || loading) {
    return (
      <AppScreen scroll={false} contentStyle={styles.loadingContainer}>
        <ActivityIndicator size="large" color={profileColors.accent} />
        <Text style={styles.loadingText}>{t("profile.loading", { defaultValue: "Loading profile..." })}</Text>
      </AppScreen>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <View style={styles.screenInner}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Animated.View entering={FadeInDown.duration(450)} style={[styles.header, styles.headerCompact]}>
          <View style={styles.headerRight}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={openNotifications} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <Bell color={profileColors.textSecondary} size={20} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("settings.title")} onPress={() => navigation.navigate("Settings")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <Settings color={profileColors.textSecondary} size={20} />
            </Pressable>
          </View>
        </Animated.View>

        {error ? (
          <View style={styles.statusCard}>
            <Text style={styles.statusTitle}>{t("profile.syncNote", { defaultValue: "Profile sync note" })}</Text>
            <Text style={styles.statusText}>{error}</Text>
          </View>
        ) : null}

        <Animated.View entering={FadeInUp.delay(80).duration(500)} style={styles.profileHero}>
          <Pressable accessibilityRole="imagebutton" accessibilityLabel={t("profile.changePhoto", { defaultValue: "Change profile photo" })} disabled={uploadingAvatar} onPress={handleAvatarPress} style={styles.profileImageContainer}>
            <View style={styles.profileImageWrapper}>
              <View style={styles.profileImageGlow} />
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.profileImage} />
              ) : (
                <View style={styles.fruitAvatarContainer}>
                  <Text style={styles.fruitAvatarEmoji}>{fruitEmoji}</Text>
                </View>
              )}
            </View>
            <View style={styles.editButton}>
              {uploadingAvatar ? <ActivityIndicator color="#ffffff" size="small" /> : <Camera color="#ffffff" size={15} />}
            </View>
          </Pressable>
          <Text style={styles.profileName}>{accountName}</Text>
          <Text style={styles.profileEmail}>{accountHandle}</Text>
          <View style={styles.goalBadge}>
            <View style={styles.goalDot} />
            <Text style={styles.goalText}>{goalText}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View public profile"
            onPress={() => navigation.navigate("UserProfile", { userId: profile.id ?? auth.user?.id ?? "peefit-member" })}
            style={({ pressed }) => [styles.viewProfileButton, pressed && styles.pressed]}
          >
            <Text style={styles.viewProfileText}>View profile</Text>
            <ChevronRight color={profileColors.accent} size={16} />
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(150).duration(500)} style={styles.socialStatsRow}>
          <ProfileSocialStat
            label={t("newFeatures.directMessages.followers", { defaultValue: "Followers" })}
            value={String(connectionCounts.followers)}
            onPress={() => navigation.navigate("ProfileConnections", { initialTab: "followers" })}
          />
          <View style={styles.socialDivider} />
          <ProfileSocialStat
            label={t("newFeatures.profileConnections.following", { defaultValue: "Following" })}
            value={String(connectionCounts.following)}
            onPress={() => navigation.navigate("ProfileConnections", { initialTab: "following" })}
          />
          <View style={styles.socialDivider} />
          <ProfileSocialStat
            label={t("newFeatures.profileConnections.subscribers", { defaultValue: "Subscribers" })}
            value={String(connectionCounts.subscribers)}
            onPress={() => navigation.navigate("ProfileConnections", { initialTab: "subscribers" })}
          />
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(220).duration(500)} style={styles.statsRow}>
          <ProfileStat label={t("profile.weight")} value={weight ? `${weight}` : "--"} unit={t("profile.kg", { defaultValue: "kg" })} educationTerm="weight" />
          <ProfileStat label={t("profile.height")} value={height ? `${height}` : "--"} unit={t("profile.cm", { defaultValue: "cm" })} educationTerm="height" />
          <ProfileStat label={t("profile.goal")} value={goalWeight ? `${goalWeight}` : "--"} unit={t("profile.kg", { defaultValue: "kg" })} accent educationTerm="goalWeight" />
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(290).duration(500)}>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Pricing")} style={({ pressed }) => [styles.upgradeCard, pressed && styles.pressed]}>
          <LinearGradient colors={[profileColors.accent, profileColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.upgradeGradient}>
            <View style={styles.upgradeOrb} />
            <View style={styles.upgradeHeader}>
              <Text style={styles.upgradeTitle}>{t("profile.upgradePremium")}</Text>
              <Sparkles color="#ffffff" size={28} />
            </View>
            <Text style={styles.upgradeSubtitle}>{t("profile.premiumSubtitle", { defaultValue: "Unlock personalized AI coaching and advanced analytics" })}</Text>
            <View style={styles.upgradeButton}>
              <Text style={styles.upgradeButtonText}>{t("profile.getFullAccess")}</Text>
              <ChevronRight color="#ffffff" size={16} />
            </View>
          </LinearGradient>
        </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(360).duration(500)} style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.tools", { defaultValue: "Tools" })}</Text>
          <View style={styles.menuCard}>
            <MenuItem tone="purple" icon={<Sparkles color={profileColors.purple} size={19} />} title={chatT("manageInterests")} onPress={() => navigation.navigate("ManageInterests")} />
            <MenuItem tone="blue" icon={<Pencil color={profileColors.accent} size={19} />} title={t("profile.editProfileInfo", { defaultValue: "Edit Profile Info" })} subtitle={t("profile.editProfileInfoSubtitle", { defaultValue: "Update your personal details and fitness preferences" })} onPress={() => navigation.navigate("EditProfile")} />
            <MenuItem tone="purple" icon={<Sparkles color={profileColors.purple} size={19} />} title={t("profile.previewOnboarding", { defaultValue: "Preview Onboarding" })} subtitle={t("profile.previewOnboardingSubtitle", { defaultValue: "Review the personalization questions and plan preview" })} onPress={() => navigation.navigate("EditOnboarding")} />
            <MenuItem tone="purple" icon={<Scale color={profileColors.purple} size={19} />} title={t("profile.bodyReport")} subtitle={t("profile.bodyReportSubtitle", { defaultValue: "BMI, BMR, TDEE, and wellness estimate" })} onPress={() => navigation.navigate("BodyReport")} />
            <MenuItem tone="orange" icon={<HeartPulse color={profileColors.danger} size={19} />} title={t("newFeatures.bloodPressure.title", { defaultValue: "Blood Pressure Check" })} subtitle={t("newFeatures.bloodPressure.profileSubtitle", { defaultValue: "Use camera light for an experimental wellness estimate" })} onPress={() => navigation.navigate("BloodPressureCamera")} />
            <MenuItem tone="green" icon={<CalendarDays color={profileColors.success} size={19} />} title={t("profile.calendar")} subtitle={t("profile.calendarSubtitle")} onPress={() => navigation.navigate("Calendar")} />
            <MenuItem tone="orange" icon={<MapPin color={profileColors.warning} size={19} />} title={t("profile.gymFinder")} subtitle={t("profile.gymSubtitle", { defaultValue: "Search nearby gyms and open directions" })} onPress={() => navigation.navigate("GymFinder")} />
            <MenuItem tone="teal" icon={<MessageCircle color={profileColors.teal} size={19} />} title={t("profile.community")} subtitle={t("profile.communitySubtitle", { defaultValue: "Feed, chat, live workouts, and creators" })} onPress={() => navigation.navigate("Community")} />
            <MenuItem tone="purple" icon={<Gift color={profileColors.purple} size={19} />} title={t("profile.rewards", { defaultValue: "Rewards" })} subtitle={t("profile.rewardsSubtitle", { defaultValue: "Invite friends and unlock premium perks" })} onPress={() => navigation.navigate("Referral")} />
            <MenuItem tone="blue" icon={<BadgeCheck color={profileColors.accent} size={19} />} title={t("profile.verification", { defaultValue: "Verification" })} subtitle={t("profile.verificationSubtitle", { defaultValue: "Request a creator or verified account badge" })} onPress={() => navigation.navigate("Verification")} />
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(430).duration(500)} style={styles.section}>
          <Text style={styles.sectionTitle}>{t("progress.analytics", { defaultValue: "Analytics & Trends" })}</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Progress")} style={({ pressed }) => [styles.progressCard, pressed && styles.pressed]}>
            <View style={styles.progressCardHeader}>
              <View>
                <Text style={styles.progressCardTitle}>{t("progress.analytics", { defaultValue: "Analytics & Trends" })}</Text>
                <Text style={styles.progressCardSubtitle}>{t("profile.progressSubtitle", { defaultValue: "Steps, energy balance, workouts, and goal rings" })}</Text>
              </View>
              <View style={styles.progressIconBubble}>
                <ChartNoAxesCombined color="#FFFFFF" size={20} strokeWidth={2.6} />
              </View>
            </View>
            <View style={styles.progressMetricRow}>
              <ProgressMiniStat label={t("progress.totalSteps", { defaultValue: "Total Steps" })} value="12.2k" trend="up" educationTerm="steps" />
              <ProgressMiniStat label={t("progress.caloriesBurned", { defaultValue: "Calories Burned" })} value="774" trend="up" educationTerm="burned" />
              <ProgressMiniStat label={t("progress.workouts", { defaultValue: "Workouts" })} value="3" trend="flat" educationTerm="workouts" />
            </View>
            <ProgressPreviewChart />
            <View style={styles.progressOpenRow}>
              <Text style={styles.progressOpenText}>{t("profile.openProgress", { defaultValue: "Open full progress report" })}</Text>
              <ChevronRight color={profileColors.accent} size={18} />
            </View>
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(500).duration(500)} style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.connectedApps")}</Text>
          <StatusItem
            icon={<HeartPulse color={profileColors.danger} size={20} fill="rgba(239,68,68,0.08)" />}
            title={t("settings.healthConnect")}
            subtitle={healthConnected ? t("profile.healthConnectedStatus", { defaultValue: "Steps synced from your phone." }) : t("profile.healthDisconnectedStatus", { defaultValue: "Not connected. Enable phone permissions in Settings." })}
            status={healthConnected ? t("profile.connected", { defaultValue: "Connected" }) : t("profile.notConnected", { defaultValue: "Not Connected" })}
            connected={healthConnected}
          />
        </Animated.View>

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SavedPosts")} style={({ pressed }) => [styles.progressCard, pressed && styles.pressed]}><View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Bookmark color={profileColors.accent} size={22} /><Text style={styles.sectionTitle}>{t("savedPosts.pageTitle")}</Text><ChevronRight color={profileColors.accent} size={20} /></View></Pressable>
        <View style={styles.bottomSpacer} />
      </ScrollView>
      <ProfileBottomNav bottomOffset={Math.max(insets.bottom + 16, 40)} />
      <ProfileCreateSheet visible={createSheetOpen} onClose={() => setCreateSheetOpen(false)} onSelect={handleCreateAction} />
      <ProfileMediaComposer
        composer={mediaComposer && hubFeatureVisible(mediaComposer.type) ? mediaComposer : null}
        expanded={mediaComposerExpanded}
        onToggle={() => setMediaComposerExpanded((current) => !current)}
        onClose={() => setMediaComposer(null)}
        onChooseMedia={() => void chooseComposerMedia()}
        onPublish={() => {
          if (!mediaComposer?.assets.length) {
            return;
          }
          Alert.alert("Ready to publish", `${mediaComposer.assets.length} item${mediaComposer.assets.length === 1 ? "" : "s"} selected. Publishing will sync when media storage is connected.`);
          setMediaComposer(null);
        }}
      />
      </View>
    </SafeAreaView>
  );
}


const profileTabs = [
  { label: "Today", icon: "today", target: "Today" },
  { label: "Fuel", icon: "restaurant", target: "Fuel" },
  { label: "Move", icon: "directions-run", target: "Move" },
  { label: "HUB", icon: "groups", target: "Community" },
  { label: "Me", icon: "person-outline", target: "Profile" }
] as const;

function ProfileBottomNav({ bottomOffset }: { bottomOffset: number }) {
  const navigation = useNavigation<any>();
  return (
    <View style={[styles.bottomNav, { bottom: bottomOffset }]}>
      {profileTabs.map((tab) => {
        const active = tab.label === "Me";
        return (
          <Pressable
            key={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => !active && navigation.navigate("Main", { screen: tab.target })}
            style={({ pressed }) => [styles.bottomNavItem, active && styles.bottomNavItemActive, pressed && styles.pressed]}
          >
            <MaterialIcons name={tab.icon as never} size={22} color={active ? profileColors.accent : profileColors.textMuted} />
            <Text style={[styles.bottomNavLabel, active && styles.bottomNavLabelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ProfileCreateSheet({
  visible,
  onClose,
  onSelect
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (type: "reel" | "post" | "story" | "highlight" | "live") => void;
}) {
  const { t } = useTranslation();
  const options = [
    { id: "reel" as const, label: t("profile.createReel", { defaultValue: "Reel" }), icon: <Film color={profileColors.primary} size={22} strokeWidth={2.5} /> },
    { id: "post" as const, label: t("profile.createPost", { defaultValue: "Post" }), icon: <Grid3X3 color={profileColors.primary} size={22} strokeWidth={2.5} /> },
    { id: "story" as const, label: t("profile.createStory", { defaultValue: "Story" }), icon: <ImagePlus color={profileColors.primary} size={22} strokeWidth={2.5} /> },
    { id: "highlight" as const, label: t("profile.createHighlight", { defaultValue: "Highlight" }), icon: <Sparkles color={profileColors.primary} size={22} strokeWidth={2.5} /> },
    { id: "live" as const, label: t("profile.createLive", { defaultValue: "Live" }), icon: <Radio color={profileColors.primary} size={22} strokeWidth={2.5} /> }
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={styles.createOverlay}>
        <Pressable onPress={(event) => event.stopPropagation()} style={styles.createSheet}>
          <View style={styles.createHandle} />
          <View style={styles.createHeader}>
            <View style={styles.createHeaderCopy}>
              <Text style={styles.createTitle}>{t("profile.create", { defaultValue: "Create" })}</Text>
              <Text style={styles.createSubtitle}>Share a moment with your Peefit community</Text>
            </View>
            <DrawerCloseButton accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={({ pressed }) => [styles.createClose, pressed && styles.pressed]} />
          </View>
          <View style={styles.createList}>
            {options.filter(option => hubFeatureVisible(option.id)).map((option) => (
              <Pressable key={option.id} accessibilityRole="button" onPress={() => onSelect(option.id)} style={({ pressed }) => [styles.createOption, pressed && styles.pressed]}>
                <View style={styles.createIconWrap}>{option.icon}</View>
                <Text style={styles.createOptionText}>{option.label}</Text>
                {option.id === "reel" ? (
                  <View style={styles.createNewBadge}>
                    <Text style={styles.createNewText}>{t("common.new", { defaultValue: "New" })}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ProfileMediaComposer({
  composer,
  expanded,
  onToggle,
  onClose,
  onChooseMedia,
  onPublish
}: {
  composer: { type: "reel" | "story" | "highlight"; assets: Array<{ uri: string; type?: string }> } | null;
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChooseMedia: () => void;
  onPublish: () => void;
}) {
  const title = composer?.type === "reel" ? "Create a reel" : composer?.type === "story" ? "Create a story" : "Create a highlight";
  const subtitle = composer?.type === "reel" ? "Select a few moments to share" : "Choose media for your community";

  return (
    <Modal visible={Boolean(composer)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close media composer" onPress={onClose} style={styles.mediaOverlay}>
        <Pressable onPress={(event) => event.stopPropagation()} style={[styles.mediaSheet, !expanded && styles.mediaSheetCollapsed]}>
          <View style={styles.createHandle} />
          <View style={styles.mediaHeader}>
            <View style={styles.createHeaderCopy}>
              <Text style={styles.createTitle}>{title}</Text>
              <Text style={styles.createSubtitle}>{subtitle}</Text>
            </View>
            <View style={styles.mediaHeaderActions}>
              <DrawerResizeButton expanded={expanded} accessibilityLabel={expanded ? "Collapse media composer" : "Expand media composer"} onPress={onToggle} style={({ pressed }) => [styles.createClose, pressed && styles.pressed]} />
              <DrawerCloseButton accessibilityLabel="Close media composer" onPress={onClose} style={({ pressed }) => [styles.createClose, pressed && styles.pressed]} />
            </View>
          </View>

          {expanded ? (
            <View style={styles.mediaBody}>
              {composer?.assets.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaPreviewRow}>
                  {composer.assets.map((asset) => <Image key={asset.uri} source={{ uri: asset.uri }} style={styles.mediaPreview} />)}
                </ScrollView>
              ) : (
                <View style={styles.mediaEmpty}>
                  <View style={styles.mediaEmptyIcon}><ImagePlus color={profileColors.accent} size={28} strokeWidth={2.3} /></View>
                  <Text style={styles.mediaEmptyTitle}>Add photos or videos</Text>
                  <Text style={styles.mediaEmptyText}>Pick from your library. You can review your selection before publishing.</Text>
                </View>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel="Choose photos or videos" onPress={onChooseMedia} style={({ pressed }) => [styles.mediaChooseButton, pressed && styles.pressed]}>
                <ImagePlus color="#FFFFFF" size={18} strokeWidth={2.5} />
                <Text style={styles.mediaChooseText}>{composer?.assets.length ? "Change selection" : "Choose media"}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Publish media" disabled={!composer?.assets.length} onPress={onPublish} style={({ pressed }) => [styles.mediaPublishButton, !composer?.assets.length && styles.mediaPublishDisabled, pressed && composer?.assets.length ? styles.pressed : null]}>
                <Text style={styles.mediaPublishText}>Continue</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.mediaCollapsedText}>{composer?.assets.length ? `${composer.assets.length} media item${composer.assets.length === 1 ? "" : "s"} selected` : "Choose media to get started"}</Text>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ProfileStat({ label, value, unit, accent, educationTerm }: { label: string; value: string; unit: string; accent?: boolean; educationTerm?: EducationTerm }) {
  return (
    <View style={styles.statItem}>
      <View style={[styles.statBox, accent && styles.statBoxAccent]}>
        <View style={styles.educationLabelRow}>
          <Text style={styles.statLabel}>{label}</Text>
          {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
        </View>
        <View style={styles.statValueRow}>
          <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value}</Text>
          <Text style={styles.statUnit}>{unit}</Text>
        </View>
      </View>
    </View>
  );
}

function ProfileSocialStat({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.socialStatItem, pressed && styles.pressed]}>
      <Text style={styles.socialStatValue}>{value}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.socialStatLabel}>{label}</Text>
    </Pressable>
  );
}

function ProgressMiniStat({ label, value, trend, educationTerm }: { label: string; value: string; trend: "up" | "flat"; educationTerm?: EducationTerm }) {
  return (
    <View style={styles.progressMiniStat}>
      <View style={styles.educationLabelRow}>
        <Text style={styles.progressMiniLabel} numberOfLines={2}>{label}</Text>
        {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
      </View>
      <View style={styles.progressMiniValueRow}>
        <Text style={styles.progressMiniValue}>{value}</Text>
        {trend === "up" ? <TrendingUp color={profileColors.success} size={14} strokeWidth={3} /> : <View style={styles.progressFlatDot} />}
      </View>
    </View>
  );
}

function ProgressPreviewChart() {
  const { t } = useTranslation();
  const bars = [42, 58, 76, 55, 82, 69, 88];
  const activeEnergy = [30, 44, 62, 49, 70, 58, 74];
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <View style={styles.miniChartCard}>
      <View style={styles.chartHeaderRow}>
        <View>
          <Text style={styles.chartPreviewTitle}>{t("profile.weeklyMomentum", { defaultValue: "Weekly Momentum" })}</Text>
          <Text style={styles.chartPreviewSubtitle}>{t("profile.stepsAndActiveEnergy", { defaultValue: "Steps and active energy" })}</Text>
        </View>
        <View style={styles.chartPreviewBadge}>
          <TrendingUp color={profileColors.success} size={13} strokeWidth={3} />
          <Text style={styles.chartPreviewBadgeText}>+18%</Text>
        </View>
      </View>
      <View style={styles.chartPlotArea}>
        <View style={styles.chartScaleLabels}>
          <Text style={styles.chartScaleText}>12k</Text>
          <Text style={styles.chartScaleText}>0</Text>
        </View>
        <View style={styles.chartGridLine} />
        <View style={styles.chartBarsRow}>
          {bars.map((height, index) => (
            <View key={`${labels[index]}-${height}`} style={styles.chartColumn}>
              <View style={styles.chartBarTrack}>
                <View style={[styles.chartEnergyLine, { bottom: `${Math.min(activeEnergy[index] ?? 0, 88)}%` }]} />
                <LinearGradient
                  colors={index === 4 || index === 6 ? [profileColors.teal, profileColors.success] : [profileColors.accent, "#9CC3FF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={[styles.chartBar, { height }]}
                />
              </View>
              <Text style={styles.chartDayLabel}>{labels[index].slice(0, 1)}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.chartLegendRow}>
        <View style={styles.chartLegendItem}>
          <View style={[styles.chartLegendDot, { backgroundColor: profileColors.accent }]} />
          <Text style={styles.chartLegendText}>12.2k / 14k steps</Text>
        </View>
        <View style={styles.chartLegendItem}>
          <View style={[styles.chartLegendDot, { backgroundColor: profileColors.teal }]} />
          <Text style={styles.chartLegendText}>{t("progress.activeEnergy", { defaultValue: "Active energy" })}</Text>
        </View>
      </View>
    </View>
  );
}

function MenuItem({
  tone,
  icon,
  title,
  subtitle,
  onPress
}: {
  tone: "blue" | "purple" | "green" | "orange" | "teal";
  icon: ReactNode;
  title: string;
  subtitle?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
      <View style={styles.menuLeft}>
        <View style={[styles.menuIcon, getMenuIconToneStyle(tone)]}>{icon}</View>
        <View style={styles.menuCopy}>
          <Text style={styles.menuText}>{title}</Text>
          {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <ChevronRight color={profileColors.textSecondary} size={18} />
    </Pressable>
  );
}

function StatusItem({ icon, title, subtitle, status, connected }: { icon: ReactNode; title: string; subtitle: string; status: string; connected?: boolean }) {
  return (
    <View style={styles.statusItem}>
      <View style={styles.menuLeft}>
        <View style={styles.menuIcon}>{icon}</View>
        <View style={styles.menuCopy}>
          <Text style={styles.menuText}>{title}</Text>
          <Text style={styles.menuSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <View style={[styles.statusPill, connected === false && styles.statusPillDisconnected]}>
        <Text style={[styles.statusPillText, connected === false && styles.statusPillTextDisconnected]}>{status}</Text>
      </View>
    </View>
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function getImageExtension(uri: string, mimeType?: string) {
  const fromUri = uri.split("?")[0]?.split(".").pop()?.toLowerCase();
  if (fromUri && ["jpg", "jpeg", "png", "webp"].includes(fromUri)) {
    return fromUri === "jpg" ? "jpeg" : fromUri;
  }

  if (mimeType?.includes("png")) {
    return "png";
  }

  if (mimeType?.includes("webp")) {
    return "webp";
  }

  return "jpeg";
}

function getImageMimeType(extension: string) {
  if (extension === "png") {
    return "image/png";
  }

  if (extension === "webp") {
    return "image/webp";
  }

  return "image/jpeg";
}

function appendAvatarCacheBust(url: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${Date.now()}`;
}

function getMenuIconToneStyle(tone: "blue" | "purple" | "green" | "orange" | "teal") {
  switch (tone) {
    case "purple":
      return styles.menuIconPurple;
    case "green":
      return styles.menuIconGreen;
    case "orange":
      return styles.menuIconOrange;
    case "teal":
      return styles.menuIconTeal;
    case "blue":
    default:
      return styles.menuIconBlue;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: profileColors.background,
    paddingHorizontal: 0
  },
  screenInner: {
    flex: 1,
    backgroundColor: profileColors.background
  },
  scrollContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 180
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: profileColors.background
  },
  loadingText: {
    color: profileColors.textSecondary,
    marginTop: 12,
    fontSize: 16,
    fontFamily: "BeVietnamPro"
  },
  header: {
    minHeight: 70,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
    gap: 10
  },
  headerCompact: {
    justifyContent: "flex-end"
  },
  headerBrandRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  headerBrandIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: profileColors.accent,
    shadowColor: profileColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5
  },
  headerBrandCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    fontSize: 28,
    lineHeight: 32,
    fontFamily: "ManropeExtraBold",
    letterSpacing: -0.2,
    color: profileColors.primary,
  },
  headerSubtitle: {
    marginTop: 2,
    color: profileColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: "BeVietnamPro"
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.86)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: profileColors.border,
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  statusCard: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: "rgba(107,56,212,0.08)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    marginTop: 8
  },
  statusTitle: {
    color: profileColors.accent,
    fontSize: 13,
    fontFamily: "ManropeBold"
  },
  statusText: {
    color: profileColors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    fontFamily: "BeVietnamPro"
  },
  profileHero: {
    alignItems: "center",
    paddingTop: 14,
    paddingBottom: 24
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: 12
  },
  profileImageWrapper: {
    width: 104,
    height: 104,
    borderRadius: 52,
    padding: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 22,
    elevation: 6
  },
  profileImageGlow: {
    position: "absolute",
    top: 8,
    left: 8,
    right: 8,
    bottom: 8,
    borderRadius: 44,
    backgroundColor: "rgba(107,56,212,0.10)",
    shadowColor: profileColors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4
  },
  profileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 48
  },
  fruitAvatarContainer: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 48,
    backgroundColor: "rgba(107,56,212,0.11)"
  },
  fruitAvatarEmoji: {
    fontSize: 46,
    lineHeight: 56
  },
  editButton: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: profileColors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    shadowColor: profileColors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4
  },
  profileName: {
    fontSize: 24,
    fontFamily: "ManropeExtraBold",
    color: profileColors.primary,
    textAlign: "center"
  },
  profileEmail: {
    fontSize: 14,
    fontFamily: "BeVietnamPro",
    color: profileColors.textSecondary,
    marginTop: 2,
    textAlign: "center"
  },
  goalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(107,56,212,0.10)",
    marginTop: 10
  },
  goalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: profileColors.accent
  },
  goalText: {
    fontSize: 13,
    fontFamily: "BeVietnamProBold",
    color: profileColors.accent
  },
  viewProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 11,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)"
  },
  viewProfileText: {
    color: profileColors.accent,
    fontFamily: "BeVietnamProBold",
    fontSize: 12
  },
  socialStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.88)",
    borderWidth: 1,
    borderColor: profileColors.border,
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginBottom: 16,
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.07,
    shadowRadius: 26,
    elevation: 4
  },
  socialStatItem: {
    flex: 1,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18
  },
  socialDivider: {
    width: 1,
    height: 36,
    borderRadius: 1,
    backgroundColor: "rgba(73,68,84,0.14)"
  },
  socialStatValue: {
    fontSize: 18,
    fontFamily: "ManropeExtraBold",
    color: profileColors.primary,
    letterSpacing: -0.4
  },
  socialStatLabel: {
    maxWidth: "92%",
    marginTop: 0,
    fontSize: 9.5,
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase",
    letterSpacing: 0.18,
    color: profileColors.textSecondary,
    textAlign: "center"
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 20
  },
  statItem: {
    flex: 1
  },
  statBox: {
    width: "100%",
    minHeight: 82,
    borderRadius: 16,
    backgroundColor: profileColors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: profileColors.border,
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  statLabel: {
    fontSize: 9,
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    color: profileColors.textSecondary
  },
  educationLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 5,
    marginBottom: 4
  },
  statValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 4
  },
  statBoxAccent: {
    borderColor: "rgba(107,56,212,0.2)"
  },
  statValue: {
    fontSize: 19,
    fontFamily: "ManropeBold",
    color: profileColors.primary
  },
  statValueAccent: {
    color: profileColors.primary
  },
  statUnit: {
    fontSize: 11,
    fontFamily: "BeVietnamPro",
    color: profileColors.textSecondary,
    marginTop: 2
  },
  section: {
    marginTop: 20
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    color: profileColors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    paddingHorizontal: 4
  },
  menuCard: {
    borderRadius: 16,
    backgroundColor: profileColors.card,
    borderWidth: 1,
    borderColor: profileColors.border,
    overflow: "hidden",
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  menuItem: {
    minHeight: 66,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(73,68,84,0.08)"
  },
  statusItem: {
    minHeight: 76,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: profileColors.card,
    borderWidth: 1,
    borderColor: profileColors.border,
    borderLeftWidth: 4,
    borderLeftColor: profileColors.success,
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  statusPill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(52,211,153,0.14)"
  },
  statusPillDisconnected: {
    backgroundColor: "rgba(248,113,113,0.14)"
  },
  statusPillText: {
    color: profileColors.success,
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  statusPillTextDisconnected: {
    color: profileColors.danger
  },
  menuLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  menuIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "rgba(107,56,212,0.10)"
  },
  menuIconBlue: {
    backgroundColor: "rgba(107,56,212,0.10)"
  },
  menuIconPurple: {
    backgroundColor: "rgba(168,85,247,0.12)"
  },
  menuIconGreen: {
    backgroundColor: "rgba(52,211,153,0.14)"
  },
  menuIconOrange: {
    backgroundColor: "rgba(251,191,36,0.16)"
  },
  menuIconTeal: {
    backgroundColor: "rgba(0,106,97,0.11)"
  },
  menuCopy: {
    flex: 1
  },
  menuText: {
    fontSize: 14,
    fontFamily: "BeVietnamProBold",
    color: profileColors.primary
  },
  menuSubtitle: {
    marginTop: 2,
    color: profileColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: "BeVietnamPro"
  },
  progressCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: profileColors.card,
    borderWidth: 1,
    borderColor: profileColors.border,
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  progressCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },
  progressCardTitle: {
    color: profileColors.primary,
    fontSize: 17,
    fontFamily: "ManropeBold",
    lineHeight: 22
  },
  progressCardSubtitle: {
    color: profileColors.textSecondary,
    maxWidth: 250,
    marginTop: 3,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 17
  },
  progressIconBubble: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: profileColors.accent
  },
  progressMetricRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12
  },
  progressMiniStat: {
    flex: 1,
    minHeight: 76,
    justifyContent: "space-between",
    padding: 10,
    borderRadius: 15,
    backgroundColor: "rgba(247,243,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.08)"
  },
  progressMiniLabel: {
    color: profileColors.textSecondary,
    fontSize: 9,
    fontFamily: "BeVietnamProBold",
    lineHeight: 12,
    textTransform: "uppercase"
  },
  progressMiniValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  progressMiniValue: {
    color: profileColors.primary,
    fontSize: 18,
    fontFamily: "ManropeBold",
    lineHeight: 22
  },
  progressFlatDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: profileColors.textMuted
  },
  miniChartCard: {
    overflow: "hidden",
    minHeight: 148,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.08)",
    backgroundColor: "rgba(247,243,255,0.72)",
    marginBottom: 12
  },
  chartHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 10
  },
  chartPreviewTitle: {
    color: profileColors.primary,
    fontSize: 13,
    fontFamily: "ManropeBold",
    lineHeight: 17
  },
  chartPreviewSubtitle: {
    color: profileColors.textSecondary,
    marginTop: 2,
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    lineHeight: 13
  },
  chartPreviewBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(52,211,153,0.14)"
  },
  chartPreviewBadgeText: {
    color: profileColors.success,
    fontSize: 10,
    fontFamily: "BeVietnamProBold"
  },
  chartPlotArea: {
    position: "relative",
    minHeight: 82,
    justifyContent: "flex-end",
    paddingLeft: 24
  },
  chartScaleLabels: {
    position: "absolute",
    left: 0,
    top: 2,
    bottom: 16,
    justifyContent: "space-between"
  },
  chartScaleText: {
    color: profileColors.textMuted,
    fontSize: 8,
    fontFamily: "BeVietnamProBold"
  },
  chartGridLine: {
    position: "absolute",
    left: 24,
    right: 0,
    top: 34,
    height: 1,
    backgroundColor: "rgba(73,68,84,0.12)"
  },
  chartEnergyLine: {
    position: "absolute",
    left: 3,
    right: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(0,106,97,0.54)"
  },
  chartBarsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 7
  },
  chartColumn: {
    flex: 1,
    alignItems: "center",
    gap: 6
  },
  chartBarTrack: {
    width: "76%",
    height: 78,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: 8,
    backgroundColor: "rgba(226,232,240,0.76)"
  },
  chartBar: {
    width: "100%",
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8
  },
  chartDayLabel: {
    color: profileColors.textMuted,
    fontSize: 9,
    fontFamily: "BeVietnamProBold",
    lineHeight: 11
  },
  chartLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 18,
    marginTop: 8,
    paddingLeft: 24,
    paddingRight: 8
  },
  chartLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  chartLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  chartLegendText: {
    color: profileColors.textSecondary,
    fontSize: 9,
    fontFamily: "BeVietnamProBold"
  },
  progressOpenRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4
  },
  progressOpenText: {
    color: profileColors.accent,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16
  },
  upgradeCard: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
    shadowColor: profileColors.accent,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 7
  },
  upgradeGradient: {
    padding: 20,
    minHeight: 148
  },
  upgradeOrb: {
    position: "absolute",
    top: -44,
    right: -38,
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  upgradeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4
  },
  upgradeTitle: {
    fontSize: 18,
    fontFamily: "ManropeBold",
    color: "#ffffff"
  },
  upgradeSubtitle: {
    maxWidth: "82%",
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.86)",
    marginBottom: 14,
    fontFamily: "BeVietnamPro"
  },
  upgradeButton: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)"
  },
  upgradeButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontFamily: "BeVietnamProBold"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }]
  },
  bottomSpacer: {
    height: 84,
    backgroundColor: profileColors.background
  },
  bottomNav: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 72,
    borderRadius: 28,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.90)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.78)",
    shadowColor: profileColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.13,
    shadowRadius: 24,
    elevation: 10
  },
  bottomNavItem: {
    flex: 1,
    height: 58,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    gap: 2
  },
  bottomNavItemActive: {
    backgroundColor: "#EEE7FF"
  },
  bottomNavLabel: {
    color: profileColors.textMuted,
    fontSize: 10,
    fontFamily: "BeVietnamProBold"
  },
  bottomNavLabelActive: {
    color: profileColors.accent
  },
  createOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(26,26,46,0.28)"
  },
  createSheet: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingTop: 10,
    paddingBottom: 26,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: profileColors.border,
    backgroundColor: "rgba(255,255,255,0.94)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: -16 },
    shadowOpacity: 0.16,
    shadowRadius: 30,
    elevation: 12
  },
  createHandle: {
    width: 42,
    height: 4,
    alignSelf: "center",
    borderRadius: 999,
    backgroundColor: "#D8D1E0",
    marginBottom: 14
  },
  createHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 20,
    marginBottom: 14
  },
  createHeaderCopy: {
    flex: 1
  },
  createTitle: {
    color: profileColors.primary,
    fontSize: 21,
    fontFamily: "ManropeExtraBold",
    lineHeight: 27
  },
  createSubtitle: {
    color: profileColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    marginTop: 3
  },
  createClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F0EBF8",
    borderWidth: 1,
    borderColor: profileColors.border
  },
  createList: {
    borderTopWidth: 1,
    borderTopColor: "rgba(73,68,84,0.09)"
  },
  createOption: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(73,68,84,0.09)"
  },
  createIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFE8FF"
  },
  createOptionText: {
    flex: 1,
    color: profileColors.primary,
    fontSize: 15,
    fontFamily: "BeVietnamProBold",
    lineHeight: 23
  },
  createNewBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#EFE8FF"
  },
  createNewText: {
    color: profileColors.accent,
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    lineHeight: 14
  },
  mediaOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(26,26,46,0.34)"
  },
  mediaSheet: {
    width: "100%",
    maxWidth: 428,
    minHeight: "66%",
    alignSelf: "center",
    paddingTop: 10,
    paddingBottom: 24,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: profileColors.border,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: -16 },
    shadowOpacity: 0.16,
    shadowRadius: 30,
    elevation: 12
  },
  mediaSheetCollapsed: {
    minHeight: "30%"
  },
  mediaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 16
  },
  mediaHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  mediaBody: {
    flex: 1,
    paddingHorizontal: 20
  },
  mediaEmpty: {
    minHeight: 190,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(107,56,212,0.28)",
    backgroundColor: "#F8F5FC"
  },
  mediaEmptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEE7FF",
    marginBottom: 12
  },
  mediaEmptyTitle: {
    color: profileColors.primary,
    fontSize: 17,
    fontFamily: "ManropeBold"
  },
  mediaEmptyText: {
    maxWidth: 290,
    marginTop: 6,
    color: profileColors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    fontFamily: "BeVietnamPro"
  },
  mediaPreviewRow: {
    gap: 10,
    paddingVertical: 4
  },
  mediaPreview: {
    width: 118,
    height: 160,
    borderRadius: 18,
    backgroundColor: "#EEE7FF"
  },
  mediaChooseButton: {
    minHeight: 50,
    marginTop: 16,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: profileColors.accent
  },
  mediaChooseText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "BeVietnamProBold"
  },
  mediaPublishButton: {
    minHeight: 48,
    marginTop: 10,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8F7F3"
  },
  mediaPublishDisabled: {
    opacity: 0.48
  },
  mediaPublishText: {
    color: profileColors.teal,
    fontSize: 14,
    fontFamily: "BeVietnamProBold"
  },
  mediaCollapsedText: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    color: profileColors.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamPro"
  }
});
