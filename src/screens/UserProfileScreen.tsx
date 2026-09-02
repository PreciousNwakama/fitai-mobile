import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { BadgeCheck, ChevronLeft, MessageCircle, Share2, UserPlus, UsersRound, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

const colors = {
  background: "#F0F4F8",
  surface: "#FFFFFF",
  primary: "#0A1E3D",
  secondary: "#3B82F6",
  tertiary: "#8B5CF6",
  success: "#10B981",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  border: "rgba(10,30,61,0.08)"
};

const fallbackAvatar = "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=420&q=80";

export function UserProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "UserProfile">>();
  const { t } = useTranslation();
  const userId = route.params?.userId ?? "fitai-member";
  const [following, setFollowing] = useState(false);
  const [friendAdded, setFriendAdded] = useState(false);

  const profile = useMemo(() => buildScannedProfile(userId), [userId]);

  function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Community" });
  }

  function toggleFollow() {
    HapticService.selection();
    setFollowing((current) => !current);
  }

  function addFriend() {
    HapticService.success();
    setFriendAdded(true);
    Alert.alert(
      t("newFeatures.userProfile.friendAddedTitle", { defaultValue: "Friend request ready" }),
      t("newFeatures.userProfile.friendAddedText", { defaultValue: "This profile is saved locally for now. Backend friend requests will sync when social accounts are connected." })
    );
  }

  async function shareProfile() {
    HapticService.selection();
    await Share.share({
      title: profile.name,
      message: t("newFeatures.userProfile.shareMessage", {
        defaultValue: "Connect with {{name}} on FitAI: {{link}}",
        name: profile.name,
        link: `https://fitai.app/profile/${userId}`
      })
    });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
            <ChevronLeft color={colors.primary} size={23} strokeWidth={2.8} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("newFeatures.userProfile.title", { defaultValue: "FitAI Profile" })}</Text>
          <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
            <X color={colors.primary} size={21} strokeWidth={2.8} />
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <LinearGradient colors={["#0A1E3D", "#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover} />
          <View style={styles.avatarWrap}>
            <Image source={{ uri: profile.avatar }} style={styles.avatar} />
          </View>
          <View style={styles.profileCopy}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{profile.name}</Text>
              {profile.verified ? <BadgeCheck color={colors.secondary} size={19} fill="rgba(59,130,246,0.12)" /> : null}
            </View>
            <Text style={styles.handle}>@{profile.handle}</Text>
            <Text style={styles.bio}>{profile.bio}</Text>
          </View>

          <View style={styles.statsRow}>
            <ProfileStat value={profile.stats.followers} label={t("newFeatures.userProfile.followers", { defaultValue: "Followers" })} />
            <ProfileStat value={profile.stats.following} label={t("newFeatures.userProfile.following", { defaultValue: "Following" })} />
            <ProfileStat value={profile.stats.workouts} label={t("newFeatures.userProfile.workouts", { defaultValue: "Workouts" })} />
          </View>

          <View style={styles.actionsRow}>
            <Pressable accessibilityRole="button" onPress={toggleFollow} style={({ pressed }) => [styles.primaryAction, following && styles.primaryActionActive, pressed && styles.pressed]}>
              <UsersRound color="#FFFFFF" size={17} strokeWidth={2.7} />
              <Text style={styles.primaryActionText}>{following ? t("newFeatures.userProfile.following", { defaultValue: "Following" }) : t("newFeatures.userProfile.follow", { defaultValue: "Follow" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={addFriend} style={({ pressed }) => [styles.secondaryAction, friendAdded && styles.secondaryActionActive, pressed && styles.pressed]}>
              <UserPlus color={friendAdded ? colors.success : colors.primary} size={17} strokeWidth={2.7} />
              <Text style={[styles.secondaryActionText, friendAdded && styles.secondaryActionTextActive]}>{friendAdded ? t("newFeatures.userProfile.added", { defaultValue: "Added" }) : t("newFeatures.userProfile.addFriend", { defaultValue: "Add Friend" })}</Text>
            </Pressable>
          </View>

          <View style={styles.utilityRow}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ChatDetail", { threadId: userId, recipientName: profile.name })} style={({ pressed }) => [styles.utilityButton, pressed && styles.pressed]}>
              <MessageCircle color={colors.primary} size={18} strokeWidth={2.6} />
              <Text style={styles.utilityText}>{t("newFeatures.userProfile.message", { defaultValue: "Message" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void shareProfile()} style={({ pressed }) => [styles.utilityButton, pressed && styles.pressed]}>
              <Share2 color={colors.primary} size={18} strokeWidth={2.6} />
              <Text style={styles.utilityText}>{t("common.share", { defaultValue: "Share" })}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>{t("newFeatures.userProfile.qrNoteTitle", { defaultValue: "Scanned from FitAI QR" })}</Text>
          <Text style={styles.noteText}>{t("newFeatures.userProfile.qrNoteText", { defaultValue: "This is the in-app landing page for profile QR codes. Follow, friend, and message actions are ready for backend sync in the final Supabase pass." })}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function buildScannedProfile(userId: string) {
  const shortId = userId.slice(0, 6).replace(/[^a-zA-Z0-9]/g, "") || "fitai";
  return {
    name: shortId === "fitai" ? "FitAI Member" : `FitAI ${shortId.toUpperCase()}`,
    handle: `fit_${shortId.toLowerCase()}`,
    bio: "Sharing workouts, food wins, and progress inside the FitAI community.",
    avatar: fallbackAvatar,
    verified: userId !== "fitai-member",
    stats: {
      followers: "128",
      following: "94",
      workouts: "36"
    }
  };
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  content: {
    padding: 14,
    paddingBottom: 230,
    maxWidth: 430,
    width: "100%",
    alignSelf: "center"
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  headerButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border
  },
  headerTitle: {
    color: colors.primary,
    fontSize: 17,
    fontWeight: "900"
  },
  heroCard: {
    overflow: "hidden",
    borderRadius: 26,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 8
  },
  cover: {
    height: 106
  },
  avatarWrap: {
    width: 88,
    height: 88,
    marginTop: -44,
    marginLeft: 18,
    borderRadius: 44,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    backgroundColor: "#FFFFFF",
    overflow: "hidden"
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  profileCopy: {
    paddingHorizontal: 18,
    paddingTop: 10
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  name: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  handle: {
    color: colors.textSecondary,
    marginTop: 2,
    fontSize: 13,
    fontWeight: "800"
  },
  bio: {
    color: colors.textSecondary,
    marginTop: 8,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 20
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 14
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: "#F8FAFC"
  },
  statValue: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: "900"
  },
  statLabel: {
    color: colors.textSecondary,
    marginTop: 2,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 14
  },
  primaryAction: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 14,
    backgroundColor: colors.primary
  },
  primaryActionActive: {
    backgroundColor: colors.secondary
  },
  primaryActionText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  secondaryAction: {
    flex: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F8FAFC"
  },
  secondaryActionActive: {
    borderColor: "rgba(16,185,129,0.22)",
    backgroundColor: "rgba(16,185,129,0.1)"
  },
  secondaryActionText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  secondaryActionTextActive: {
    color: colors.success
  },
  utilityRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18
  },
  utilityButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 14,
    backgroundColor: "#EEF2F7"
  },
  utilityText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  noteCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: colors.border
  },
  noteTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "900"
  },
  noteText: {
    color: colors.textSecondary,
    marginTop: 5,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }]
  }
});
