import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  Dumbbell,
  Globe2,
  LogOut,
  MapPin,
  MessageCircle,
  Pencil,
  Scale,
  Settings,
  ShieldCheck,
  Trash2
} from "lucide-react-native";
import { Modal, StyleSheet, Text, View } from "react-native";
import { useState } from "react";

import { AppScreen, Card, IconButton, ListRow, PrimaryButton, SecondaryButton, SectionHeader } from "../components";
import { useAuth } from "../data/auth";
import { getProfileCompletion, useProfile } from "../data/profile";
import { todaySummary } from "../data/mockHealth";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

export function ProfileMoreShellScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const auth = useAuth();
  const { profile, loading, error } = useProfile();
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();
  const accountLabel = profile.fullName || auth.user?.email?.split("@")[0] || "FitAI Member";
  const avatarInitial = accountLabel.slice(0, 1).toUpperCase();
  const completion = getProfileCompletion(profile);
  const status = profile.onboardingCompleted
    ? `${completion.percentage}% complete`
    : profile.onboardingSkipped
      ? "Skipped for now"
      : "Not started";

  async function deleteAccount() {
    setDeleteSubmitting(true);
    setDeleteError(undefined);

    try {
      await auth.deleteAccount();
      setDeleteModalVisible(false);
    } catch (accountError) {
      setDeleteError(accountError instanceof Error ? accountError.message : "Could not delete this account.");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Profile & More</Text>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{avatarInitial}</Text>
        </View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{accountLabel}</Text>
          <Text style={styles.meta}>
            {auth.user?.email ? auth.user.email : `Onboarding: ${status}`}
          </Text>
        </View>
        <View style={styles.streakPill}>
          <Text style={styles.streakText}>12 day streak</Text>
        </View>
      </Card>

      {loading || error ? (
        <Card style={styles.syncCard}>
          <Text style={styles.syncTitle}>{loading ? "Syncing profile" : "Profile sync note"}</Text>
          <Text style={styles.syncText}>{loading ? "Checking Supabase profile data..." : error}</Text>
        </Card>
      ) : null}

      <View style={styles.metricsGrid}>
        <ProfileMetric label="Weight" value={profile.weightKg ? `${profile.weightKg} kg` : todaySummary.currentWeight} />
        <ProfileMetric label="Height" value={profile.heightCm ? `${profile.heightCm} cm` : "Not set" } />
        <ProfileMetric label="Age" value={profile.age ? `${profile.age}` : "Not set" } />
        <ProfileMetric label="Gender" value={profile.gender || "Not set"} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Profile Setup" />
        <Card>
          <ListRow
            icon={Pencil}
            title="Edit onboarding info"
            subtitle="Age, gender, height, weight, goal, and activity"
            value={`${completion.completed}/${completion.total}`}
            onPress={() => navigation.navigate("Auth", { screen: "Onboarding" })}
          />
          <View style={styles.divider} />
          <ListRow
            icon={Dumbbell}
            title={profile.goal ?? "Fitness goal not set"}
            subtitle={profile.activityLabel ?? "Activity level not set"}
            value={profile.weightKg ? `${profile.weightKg} kg` : undefined}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="More" />
        <Card>
          <ListRow icon={Scale} title="Body Report" subtitle="BMI, BMR, TDEE, and wellness estimate" onPress={() => navigation.navigate("BodyReport")} />
          <View style={styles.divider} />
          <ListRow icon={CalendarDays} title="Activity Calendar" subtitle="Weekly logs and optional device calendar sync" onPress={() => navigation.navigate("ActivityCalendar")} />
          <View style={styles.divider} />
          <ListRow icon={MapPin} title="Gym Finder" subtitle="Search preview locations and open directions" onPress={() => navigation.navigate("GymFinder")} />
          <View style={styles.divider} />
          <ListRow icon={MessageCircle} title="Community" subtitle="Local wellness feed with posts and comments" onPress={() => navigation.navigate("CommunityFeed")} />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Settings" />
        <Card>
          <ListRow icon={Bell} title="Notifications" subtitle="Daily summaries and local reminders" onPress={() => navigation.navigate("SettingsLanguage")} />
          <View style={styles.divider} />
          <ListRow icon={Globe2} title="Language" subtitle="Language, units, and preferences" onPress={() => navigation.navigate("SettingsLanguage")} />
          <View style={styles.divider} />
          <ListRow icon={Settings} title="Connected Apps" subtitle="HealthKit and Google Fit preview controls" onPress={() => navigation.navigate("SettingsLanguage")} />
        </Card>
      </View>

      <Card>
        <ListRow icon={ShieldCheck} title="Privacy and safety" subtitle="Informational guidance, not medical advice" />
        <View style={styles.divider} />
        <ListRow
          icon={Trash2}
          title="Delete Account"
          subtitle="Permanently remove your account and FitAI data"
          color={theme.colors.error}
          onPress={() => setDeleteModalVisible(true)}
        />
        <View style={styles.divider} />
        <ListRow
          icon={LogOut}
          title="Logout"
          subtitle={auth.user ? "End the current Supabase session" : "No active session in preview mode"}
          color={theme.colors.error}
          onPress={async () => {
            await auth.signOut();
          }}
        />
      </Card>

      <Modal transparent animationType="fade" visible={deleteModalVisible} onRequestClose={() => setDeleteModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Account</Text>
            <Text style={styles.modalText}>
              Are you sure? This action is permanent and cannot be undone. FitAI will remove your account and connected profile data.
            </Text>
            {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
            <View style={styles.modalActions}>
              <SecondaryButton disabled={deleteSubmitting} onPress={() => setDeleteModalVisible(false)} style={styles.modalButton}>
                Cancel
              </SecondaryButton>
              <PrimaryButton disabled={deleteSubmitting} onPress={deleteAccount} style={[styles.modalButton, styles.deleteButton]}>
                {deleteSubmitting ? "Deleting..." : "Delete"}
              </PrimaryButton>
            </View>
          </Card>
        </View>
      </Modal>
    </AppScreen>
  );
}

function ProfileMetric({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  headerTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  avatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  avatarText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800"
  },
  profileCopy: {
    flex: 1
  },
  name: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  meta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  streakPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  streakText: {
    color: theme.colors.onPrimaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  syncCard: {
    gap: theme.spacing.xs,
    backgroundColor: "#eefaf8"
  },
  syncTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  syncText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  metricCard: {
    minWidth: "45%",
    flex: 1,
    gap: theme.spacing.xs
  },
  metricLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  metricValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.lg,
    backgroundColor: "rgba(10, 20, 22, 0.42)"
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    gap: theme.spacing.md
  },
  modalTitle: {
    color: theme.colors.error,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  modalText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  modalActions: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  modalButton: {
    flex: 1
  },
  deleteButton: {
    backgroundColor: theme.colors.error
  },
  errorText: {
    color: theme.colors.error,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
