import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import {
  Bell,
  Camera,
  CalendarDays,
  ChevronRight,
  HeartPulse,
  MapPin,
  MessageCircle,
  Pencil,
  Scale,
  Settings,
  Sparkles
} from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useState } from "react";

import { AppScreen } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { healthService } from "../services/HealthService";
import { getFruitEmoji } from "../utils/avatar";
import { localizeWorkoutGoal } from "../utils/workoutLocalization";

export function ProfileMoreShellScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const auth = useAuth();
  const { profile, loading, error, refreshProfile, updateCachedProfile } = useProfile();
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [healthConnected, setHealthConnected] = useState(false);

  const accountName = profile.fullName || auth.user?.user_metadata?.full_name || auth.user?.email?.split("@")[0] || "FitAI Member";
  const accountEmail = profile.email || auth.user?.email || t("profile.noEmail", { defaultValue: "No email connected" });
  const goalText = profile.fitnessGoal
    ? localizeWorkoutGoal(i18n.language, profile.fitnessGoal).toUpperCase()
    : profile.onboardingSkipped
      ? t("profile.profileSkipped", { defaultValue: "PROFILE SKIPPED" })
      : t("profile.setYourGoal", { defaultValue: "SET YOUR GOAL" });
  const weight = profile.weightKg ? round(profile.weightKg) : undefined;
  const height = profile.heightCm ? round(profile.heightCm) : undefined;
  const goalWeight = weight ? Math.max(40, weight - (profile.fitnessGoal === "lose_fat" ? 4 : 0)) : undefined;
  const fruitEmoji = getFruitEmoji(accountName || accountEmail);

  useEffect(() => {
    if (!uploadingAvatar && profile.avatarUrl) {
      setAvatarUrl(appendAvatarCacheBust(profile.avatarUrl));
    }
  }, [profile.avatarUrl, uploadingAvatar]);

  useFocusEffect(
    useCallback(() => {
      void refreshProfile({ silent: true });
      void checkHealthConnection();
      return undefined;
    }, [refreshProfile])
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

  if (loading) {
    return (
      <AppScreen scroll={false} contentStyle={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6c3ce1" />
        <Text style={styles.loadingText}>{t("profile.loading", { defaultValue: "Loading profile..." })}</Text>
      </AppScreen>
    );
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t("appName")}</Text>
          <View style={styles.headerRight}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <Bell color="#948ea1" size={20} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("settings.title")} onPress={() => navigation.navigate("Settings")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <Settings color="#948ea1" size={20} />
            </Pressable>
          </View>
        </View>

        {error ? (
          <View style={styles.statusCard}>
            <Text style={styles.statusTitle}>{t("profile.syncNote", { defaultValue: "Profile sync note" })}</Text>
            <Text style={styles.statusText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.profileHero}>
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
          <Text style={styles.profileEmail}>{accountEmail}</Text>
          <View style={styles.goalBadge}>
            <View style={styles.goalDot} />
            <Text style={styles.goalText}>{goalText}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <ProfileStat label={t("profile.weight")} value={weight ? `${weight}` : "--"} unit={t("profile.kg", { defaultValue: "kg" })} />
          <ProfileStat label={t("profile.height")} value={height ? `${height}` : "--"} unit={t("profile.cm", { defaultValue: "cm" })} />
          <ProfileStat label={t("profile.goal")} value={goalWeight ? `${goalWeight}` : "--"} unit={t("profile.kg", { defaultValue: "kg" })} accent />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.tools", { defaultValue: "Tools" })}</Text>
          <MenuItem icon={<Pencil color="#cebdff" size={19} />} title={t("profile.editProfileInfo", { defaultValue: "Edit Profile Info" })} subtitle={t("profile.editProfileInfoSubtitle", { defaultValue: "Update your personal details and fitness preferences" })} onPress={() => navigation.navigate("EditProfile")} />
          <MenuItem icon={<Scale color="#cebdff" size={19} />} title={t("profile.bodyReport")} subtitle={t("profile.bodyReportSubtitle", { defaultValue: "BMI, BMR, TDEE, and wellness estimate" })} onPress={() => navigation.navigate("BodyReport")} />
          <MenuItem icon={<CalendarDays color="#cebdff" size={19} />} title={t("profile.calendar")} subtitle={t("profile.calendarSubtitle")} onPress={() => navigation.navigate("Calendar")} />
          <MenuItem icon={<MapPin color="#cebdff" size={19} />} title={t("profile.gymFinder")} subtitle={t("profile.gymSubtitle", { defaultValue: "Search nearby gyms and open directions" })} onPress={() => navigation.navigate("GymFinder")} />
          <MenuItem icon={<MessageCircle color="#cebdff" size={19} />} title={t("profile.community")} subtitle={t("profile.communitySubtitle", { defaultValue: "Wellness feed with recipes and motivation" })} onPress={() => navigation.navigate("Community")} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.connectedApps")}</Text>
          <StatusItem
            icon={<HeartPulse color="#cebdff" size={19} />}
            title={t("settings.healthConnect")}
            subtitle={healthConnected ? t("profile.healthConnectedStatus", { defaultValue: "Steps synced from your phone." }) : t("profile.healthDisconnectedStatus", { defaultValue: "Not connected. Enable phone permissions in Settings." })}
            status={healthConnected ? t("profile.connected", { defaultValue: "Connected" }) : t("profile.notConnected", { defaultValue: "Not Connected" })}
            connected={healthConnected}
          />
        </View>

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Pricing")} style={({ pressed }) => [styles.upgradeCard, pressed && styles.pressed]}>
          <LinearGradient colors={["rgba(108,60,225,0.16)", "rgba(108,60,225,0.04)"]} style={styles.upgradeGradient}>
            <View style={styles.upgradeHeader}>
              <Sparkles color="#cebdff" size={22} />
              <Text style={styles.upgradeTitle}>{t("profile.upgradePremium")}</Text>
            </View>
            <View style={styles.upgradeFeatures}>
              <UpgradeFeature text={t("profile.aiChat")} />
              <UpgradeFeature text={t("profile.advancedReports")} />
              <UpgradeFeature text={t("profile.pdfExport")} />
            </View>
            <View style={styles.upgradeButton}>
              <Text style={styles.upgradeButtonText}>{t("profile.getFullAccess")}</Text>
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </AppScreen>
  );
}

function ProfileStat({ label, value, unit, accent }: { label: string; value: string; unit: string; accent?: boolean }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={[styles.statBox, accent && styles.statBoxAccent]}>
        <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value}</Text>
        <Text style={styles.statUnit}>{unit}</Text>
      </View>
    </View>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  onPress
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
      <View style={styles.menuLeft}>
        <View style={styles.menuIcon}>{icon}</View>
        <View style={styles.menuCopy}>
          <Text style={styles.menuText}>{title}</Text>
          {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <ChevronRight color="rgba(255,255,255,0.22)" size={18} />
    </Pressable>
  );
}

function UpgradeFeature({ text }: { text: string }) {
  return (
    <View style={styles.upgradeFeature}>
      <View style={styles.upgradeFeatureDot} />
      <Text style={styles.upgradeFeatureText}>{text}</Text>
    </View>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#14121b",
    paddingHorizontal: 0
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 120
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#14121b"
  },
  loadingText: {
    color: "#948ea1",
    marginTop: 12,
    fontSize: 16
  },
  header: {
    minHeight: 52,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 0,
    color: "#e7e0ee"
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.035)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4
  },
  statusCard: {
    padding: 16,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginTop: 8
  },
  statusTitle: {
    color: "#cebdff",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  statusText: {
    color: "#948ea1",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4
  },
  profileHero: {
    alignItems: "center",
    paddingVertical: 24
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: 16
  },
  profileImageWrapper: {
    width: 140,
    height: 140,
    borderRadius: 70,
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.035)",
    shadowColor: "#000",
    shadowOffset: { width: 8, height: 8 },
    shadowOpacity: 0.42,
    shadowRadius: 16,
    elevation: 8
  },
  profileImageGlow: {
    position: "absolute",
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
    borderRadius: 90,
    backgroundColor: "rgba(108,60,225,0.07)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 40,
    elevation: 10
  },
  profileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 62
  },
  fruitAvatarContainer: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 62,
    backgroundColor: "rgba(108,60,225,0.15)"
  },
  fruitAvatarEmoji: {
    fontSize: 58,
    lineHeight: 68
  },
  editButton: {
    position: "absolute",
    bottom: 8,
    right: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#6c3ce1",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  profileName: {
    fontSize: 28,
    fontWeight: "800",
    color: "#e7e0ee",
    textAlign: "center"
  },
  profileEmail: {
    fontSize: 16,
    fontWeight: "400",
    color: "#948ea1",
    marginTop: 4,
    textAlign: "center"
  },
  goalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.035)",
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  goalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#6c3ce1"
  },
  goalText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#e7e0ee"
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 16
  },
  statItem: {
    flex: 1,
    alignItems: "center"
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    color: "#948ea1",
    marginBottom: 8
  },
  statBox: {
    width: "100%",
    minHeight: 80,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.035)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  statBoxAccent: {
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.35)"
  },
  statValue: {
    fontSize: 21,
    fontWeight: "800",
    color: "#e7e0ee"
  },
  statValueAccent: {
    color: "#8b5cf6"
  },
  statUnit: {
    fontSize: 10,
    color: "rgba(255,255,255,0.42)",
    marginTop: 2
  },
  section: {
    marginTop: 16,
    gap: 12
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#948ea1"
  },
  menuItem: {
    minHeight: 72,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.035)",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  statusItem: {
    minHeight: 72,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.12)",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  statusPill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.14)",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.24)"
  },
  statusPillDisconnected: {
    backgroundColor: "rgba(255,107,107,0.12)",
    borderColor: "rgba(255,107,107,0.28)"
  },
  statusPillText: {
    color: "#cebdff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  statusPillTextDisconnected: {
    color: "#ffb3b0"
  },
  menuLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  menuIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.035)"
  },
  menuCopy: {
    flex: 1
  },
  menuText: {
    fontSize: 17,
    fontWeight: "500",
    color: "#e7e0ee"
  },
  menuSubtitle: {
    marginTop: 2,
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    lineHeight: 17
  },
  upgradeCard: {
    marginTop: 18,
    borderRadius: 40,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  upgradeGradient: {
    padding: 30,
    backgroundColor: "rgba(255,255,255,0.035)"
  },
  upgradeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12
  },
  upgradeTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#e7e0ee"
  },
  upgradeFeatures: {
    gap: 8,
    marginBottom: 22
  },
  upgradeFeature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  upgradeFeatureDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#6c3ce1"
  },
  upgradeFeatureText: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(255,255,255,0.64)"
  },
  upgradeButton: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#6c3ce1",
    alignItems: "center",
    alignSelf: "flex-start",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10
  },
  upgradeButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  bottomSpacer: {
    height: 28
  }
});
