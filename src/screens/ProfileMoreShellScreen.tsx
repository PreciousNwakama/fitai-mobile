import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import {
  Bell,
  Bot,
  CalendarDays,
  ChevronRight,
  Globe2,
  HelpCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  Pencil,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2
} from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen, PrimaryButton, SecondaryButton } from "../components";
import { useAuth } from "../data/auth";
import { getProfileCompletion, useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { useFitAITheme } from "../theme/ThemeProvider";
import { localizeWorkoutGoal } from "../utils/workoutLocalization";

const headerAvatarUrl =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCzX1h7KWmSd6fKBYrPSGQZ44eRlX87rK0GtOKjHBJfFT2FNSz7MDY7TvW3GRy3JeV68RaxX23nqOPiVephUOLWMcONdAROJ-4Hvm9H1m5RhJcJMrafV9M9rTPCqqREnxYFOUD11Ytup9aWLc7KQe3OyKApp0CNMSDO2V2pmMvPJCKZCS-gL9LQbus9TYvNY3go4o1JvHpmS_4LXT9fhmhMoZ-9YhjP5FDdy5JUsTnFAPJseCTnEzQD0RTXp5FcDgsK2LV0alsRjQk";

const profileAvatarUrl =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCaimJnbxOZ2udbkDmlflRqPl6yWHcQh_iRRSuPfNQD0TvOf2WgjfsBNrcYCypMies8OjKS8x6HEVdktm8ZBG4CSFg_ZNuFqQgfz4_frkOuuzhR6FCJOKcf6wnzYeaPGiutvIJH_3ji1dRqjpoCy3M2z0UrZf7Xq71UeIToRcDMrB0p7Im7GxeqjFkBv5KneDish7Jw866M5KISRJLvOEoybvSmzz5TGnH89bu8ltIOloHCwJJQAUicxXJiORcCdebhgc28Dxh-9mk";

export function ProfileMoreShellScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const auth = useAuth();
  const { profile, loading, error } = useProfile();
  const { isDark, toggleTheme } = useFitAITheme();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [signOutModalVisible, setSignOutModalVisible] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [signOutSubmitting, setSignOutSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();

  const completion = getProfileCompletion(profile);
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

  async function handleDeleteAccount() {
    setDeleteSubmitting(true);
    setDeleteError(undefined);

    try {
      await auth.deleteAccount();
      setDeleteModalVisible(false);
    } catch (accountError) {
      setDeleteError(accountError instanceof Error ? accountError.message : t("common.error"));
    } finally {
      setDeleteSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSignOutSubmitting(true);

    try {
      await auth.signOut();
      setSignOutModalVisible(false);
    } finally {
      setSignOutSubmitting(false);
    }
  }

  function toggleNotifications() {
    HapticService.selection();
    setNotificationsEnabled((current) => !current);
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
          <Text style={styles.headerTitle}>{t("profile.title")}</Text>
          <View style={styles.headerRight}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SettingsLanguage")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
              <Bell color="#948ea1" size={20} />
            </Pressable>
            <View style={styles.headerAvatar}>
              <Image source={{ uri: headerAvatarUrl }} style={styles.headerAvatarImage} />
            </View>
          </View>
        </View>

        {error ? (
          <View style={styles.statusCard}>
            <Text style={styles.statusTitle}>{t("profile.syncNote", { defaultValue: "Profile sync note" })}</Text>
            <Text style={styles.statusText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.profileHero}>
          <View style={styles.profileImageContainer}>
            <View style={styles.profileImageWrapper}>
              <View style={styles.profileImageGlow} />
              <Image source={{ uri: profileAvatarUrl }} style={styles.profileImage} />
            </View>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("EditOnboarding")} style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
              <Pencil color="#ffffff" size={16} />
            </Pressable>
          </View>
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
          <Text style={styles.sectionTitle}>{t("profile.account")}</Text>
          <MenuItem icon={<LockKeyhole color="#948ea1" size={19} />} title={t("profile.changePassword")} onPress={() => navigation.navigate("SettingsLanguage")} />
          <MenuItem icon={<Mail color="#948ea1" size={19} />} title={t("profile.emailPreferences")} onPress={() => navigation.navigate("SettingsLanguage")} />
          <MenuItem icon={<Pencil color="#948ea1" size={19} />} title={t("profile.editOnboarding")} subtitle={t("profile.completion", { completed: completion.completed, total: completion.total, defaultValue: `${completion.completed}/${completion.total} profile fields complete` })} onPress={() => navigation.navigate("EditOnboarding")} />
          <MenuItem danger icon={<Trash2 color="#ff6b6b" size={19} />} title={t("profile.deleteAccount")} onPress={() => setDeleteModalVisible(true)} />
        </View>

        <View style={styles.preferencesSection}>
          <PreferenceRow label={t("profile.language")} value="EN" onPress={() => navigation.navigate("SettingsLanguage")} />
          <View style={styles.preferenceItem}>
            <Text style={styles.preferenceLabel}>{t("profile.notifications")}</Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: "rgba(255,255,255,0.12)", true: "#6c3ce1" }}
              thumbColor="#ffffff"
            />
          </View>
          <View style={styles.preferenceItem}>
            <Text style={styles.preferenceLabel}>{t("profile.appearance")}</Text>
            <View style={styles.themeToggle}>
              <Pressable accessibilityRole="button" onPress={() => !isDark ? undefined : void toggleTheme()} style={({ pressed }) => [styles.themeOption, !isDark && styles.themeOptionActive, pressed && styles.pressed]}>
                <Sun color={!isDark ? "#ffffff" : "#948ea1"} size={16} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => isDark ? undefined : void toggleTheme()} style={({ pressed }) => [styles.themeOption, isDark && styles.themeOptionActive, pressed && styles.pressed]}>
                <Moon color={isDark ? "#ffffff" : "#948ea1"} size={16} />
              </Pressable>
            </View>
          </View>
          <View style={styles.preferenceItem}>
            <Text style={styles.preferenceLabel}>{t("profile.units")}</Text>
            <View style={styles.unitToggle}>
              <Text style={[styles.unitText, profile.units !== "imperial" && styles.unitTextActive]}>{t("profile.metric")}</Text>
              <Text style={[styles.unitText, profile.units === "imperial" && styles.unitTextActive]}>{t("profile.imperial")}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.tools", { defaultValue: "Tools" })}</Text>
          <MenuItem icon={<Scale color="#cebdff" size={19} />} title={t("profile.bodyReport")} subtitle={t("profile.bodyReportSubtitle", { defaultValue: "BMI, BMR, TDEE, and wellness estimate" })} onPress={() => navigation.navigate("BodyReport")} />
          <MenuItem icon={<CalendarDays color="#cebdff" size={19} />} title={t("profile.calendar")} subtitle={t("profile.calendarSubtitle")} onPress={() => navigation.navigate("ActivityCalendar")} />
          <MenuItem icon={<MapPin color="#cebdff" size={19} />} title={t("profile.gymFinder")} subtitle={t("profile.gymSubtitle", { defaultValue: "Search nearby gyms and open directions" })} onPress={() => navigation.navigate("GymFinder")} />
          <MenuItem icon={<MessageCircle color="#cebdff" size={19} />} title={t("profile.community")} subtitle={t("profile.communitySubtitle", { defaultValue: "Wellness feed with recipes and motivation" })} onPress={() => navigation.navigate("CommunityFeed")} />
          <MenuItem icon={<Settings color="#cebdff" size={19} />} title={t("profile.connectedApps")} subtitle={t("profile.connectedAppsSubtitle", { defaultValue: "Health sync, language, reminders, and units" })} onPress={() => navigation.navigate("SettingsLanguage")} />
        </View>

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("AICoachChat")} style={({ pressed }) => [styles.upgradeCard, pressed && styles.pressed]}>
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

        <View style={styles.footer}>
          <View style={styles.footerLinks}>
            <FooterLink icon={<HelpCircle color="rgba(255,255,255,0.36)" size={16} />} label={t("profile.help")} />
            <FooterLink icon={<ShieldCheck color="rgba(255,255,255,0.36)" size={16} />} label={t("profile.privacy")} />
            <FooterLink icon={<Globe2 color="rgba(255,255,255,0.36)" size={16} />} label={t("profile.terms")} />
          </View>
          <Text style={styles.footerVersion}>{t("profile.version", { version: "1.0.0" })}</Text>
          <Pressable accessibilityRole="button" onPress={() => setSignOutModalVisible(true)} style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}>
            <LogOut color="rgba(255,107,107,0.8)" size={17} />
            <Text style={styles.signOutText}>{t("profile.signOut")}</Text>
          </Pressable>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <Pressable accessibilityRole="button" accessibilityLabel={t("chat.coach")} onPress={() => navigation.navigate("AICoachChat")} style={({ pressed }) => [styles.aiOrb, pressed && styles.pressed]}>
        <View style={styles.aiOrbGlow} />
        <View style={styles.aiOrbInner}>
          <Bot color="#6c3ce1" size={27} />
        </View>
      </Pressable>

      <ConfirmModal
        visible={deleteModalVisible}
        title={t("profile.deleteAccount")}
        message={t("profile.deleteAccountConfirm")}
        confirmLabel={deleteSubmitting ? t("settings.deleting") : t("common.delete")}
        destructive
        loading={deleteSubmitting}
        error={deleteError}
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={handleDeleteAccount}
      />

      <ConfirmModal
        visible={signOutModalVisible}
        title={t("profile.signOut")}
        message={t("profile.signOutConfirm")}
        confirmLabel={signOutSubmitting ? t("settings.signingOut") : t("profile.signOut")}
        destructive
        loading={signOutSubmitting}
        onCancel={() => setSignOutModalVisible(false)}
        onConfirm={handleSignOut}
      />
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
  danger,
  onPress
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, danger && styles.menuItemDanger, pressed && styles.pressed]}>
      <View style={styles.menuLeft}>
        <View style={styles.menuIcon}>{icon}</View>
        <View style={styles.menuCopy}>
          <Text style={[styles.menuText, danger && styles.menuTextDanger]}>{title}</Text>
          {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <ChevronRight color={danger ? "rgba(255,107,107,0.55)" : "rgba(255,255,255,0.22)"} size={18} />
    </Pressable>
  );
}

function PreferenceRow({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.preferenceItem, pressed && styles.pressed]}>
      <Text style={styles.preferenceLabel}>{label}</Text>
      <Text style={styles.preferenceValue}>{value}</Text>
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

function FooterLink({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.footerLinkButton, pressed && styles.pressed]}>
      {icon}
      <Text style={styles.footerLink}>{label}</Text>
    </Pressable>
  );
}

function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  destructive,
  loading,
  error,
  onCancel,
  onConfirm
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={[styles.modalTitle, destructive && styles.modalTitleDanger]}>{title}</Text>
          <Text style={styles.modalText}>{message}</Text>
          {error ? <Text style={styles.modalError}>{error}</Text> : null}
          <View style={styles.modalActions}>
            <SecondaryButton disabled={loading} onPress={onCancel} style={styles.modalButton}>
              {t("common.cancel")}
            </SecondaryButton>
            <PrimaryButton disabled={loading} onPress={onConfirm} style={[styles.modalButton, destructive && styles.modalButtonDanger]}>
              {confirmLabel}
            </PrimaryButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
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
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.035)",
    padding: 4,
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4
  },
  headerAvatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 16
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
  menuItemDanger: {
    borderWidth: 1,
    borderColor: "rgba(255,107,107,0.22)"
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
  menuTextDanger: {
    color: "rgba(255,107,107,0.84)"
  },
  menuSubtitle: {
    marginTop: 2,
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    lineHeight: 17
  },
  preferencesSection: {
    marginTop: 16,
    padding: 24,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.035)",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  preferenceItem: {
    minHeight: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8
  },
  preferenceLabel: {
    fontSize: 17,
    fontWeight: "500",
    color: "#e7e0ee"
  },
  preferenceValue: {
    fontSize: 18,
    fontWeight: "900",
    color: "#6c3ce1"
  },
  themeToggle: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.035)",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  themeOption: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  themeOptionActive: {
    backgroundColor: "#6c3ce1"
  },
  unitToggle: {
    flexDirection: "row",
    gap: 10
  },
  unitText: {
    fontSize: 13,
    fontWeight: "900",
    color: "rgba(255,255,255,0.22)"
  },
  unitTextActive: {
    color: "#6c3ce1"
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
  footer: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 16
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 22
  },
  footerLinkButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  footerLink: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    color: "rgba(255,255,255,0.36)"
  },
  footerVersion: {
    fontSize: 10,
    letterSpacing: 0.5,
    color: "rgba(255,255,255,0.22)",
    textTransform: "uppercase"
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 999,
    backgroundColor: "rgba(255,107,107,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,107,107,0.22)"
  },
  signOutText: {
    color: "rgba(255,107,107,0.82)",
    fontSize: 14,
    fontWeight: "800"
  },
  aiOrb: {
    position: "absolute",
    bottom: 128,
    right: 32,
    zIndex: 60
  },
  aiOrbGlow: {
    position: "absolute",
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
    borderRadius: 36,
    backgroundColor: "rgba(108,60,225,0.12)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 30,
    elevation: 6
  },
  aiOrbInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(10,8,18,0.62)"
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    padding: 22,
    borderRadius: 28,
    backgroundColor: "#211e28",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)"
  },
  modalTitle: {
    color: "#e7e0ee",
    fontSize: 24,
    fontWeight: "900"
  },
  modalTitleDanger: {
    color: "#ff6b6b"
  },
  modalText: {
    marginTop: 10,
    color: "#cbc3d7",
    fontSize: 15,
    lineHeight: 22
  },
  modalError: {
    marginTop: 12,
    color: "#ff6b6b",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700"
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20
  },
  modalButton: {
    flex: 1
  },
  modalButtonDanger: {
    backgroundColor: "#ff6b6b"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  bottomSpacer: {
    height: 28
  }
});
