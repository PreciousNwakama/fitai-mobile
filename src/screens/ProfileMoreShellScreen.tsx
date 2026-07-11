import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Bell, CalendarDays, ChevronLeft, Dumbbell, Globe2, MapPin, MessageCircle, Pencil, Scale, Settings } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, IconButton, ListRow, SectionHeader } from "../components";
import { getProfileCompletion, useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "ProfileMore">;

export function ProfileMoreShellScreen({ navigation }: Props) {
  const { profile } = useProfile();
  const completion = getProfileCompletion(profile);
  const status = profile.onboardingCompleted
    ? `${completion.percentage}% complete`
    : profile.onboardingSkipped
      ? "Skipped for now"
      : "Not started";

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Profile & More</Text>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>A</Text>
        </View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>Alex Rivera</Text>
          <Text style={styles.meta}>Onboarding: {status}</Text>
        </View>
      </Card>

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
            subtitle={profile.activityLevel ?? "Activity level not set"}
            value={profile.weightKg ? `${profile.weightKg} kg` : undefined}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="More" />
        <Card>
          <ListRow icon={Scale} title="Body Report" subtitle="Placeholder route in Milestone 6" onPress={() => undefined} />
          <View style={styles.divider} />
          <ListRow icon={CalendarDays} title="Activity Calendar" subtitle="Placeholder route in Milestone 6" onPress={() => undefined} />
          <View style={styles.divider} />
          <ListRow icon={MapPin} title="Gym Finder" subtitle="Placeholder route in Milestone 6" onPress={() => undefined} />
          <View style={styles.divider} />
          <ListRow icon={MessageCircle} title="Community" subtitle="Placeholder route in Milestone 6" onPress={() => undefined} />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Settings" />
        <Card>
          <ListRow icon={Bell} title="Notifications" subtitle="Settings placeholder" onPress={() => undefined} />
          <View style={styles.divider} />
          <ListRow icon={Globe2} title="Language" subtitle="Settings placeholder" onPress={() => undefined} />
          <View style={styles.divider} />
          <ListRow icon={Settings} title="Connected Apps" subtitle="HealthKit and Google Fit later" onPress={() => undefined} />
        </Card>
      </View>
    </AppScreen>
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
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  }
});
