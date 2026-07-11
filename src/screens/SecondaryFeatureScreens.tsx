import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Bell,
  Bot,
  CalendarDays,
  Camera,
  ChevronLeft,
  FileText,
  Globe2,
  Languages,
  MapPin,
  MessageCircle,
  ScanBarcode,
  Settings,
  ShieldAlert,
  Sparkles,
  UsersRound,
  type LucideIcon
} from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, IconButton, ListRow, PrimaryButton, ProgressRing, SectionHeader, SecondaryButton } from "../components";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type FeatureRow = {
  icon: LucideIcon;
  title: string;
  subtitle: string;
};

type FeatureStat = {
  label: string;
  value: string;
};

type FeatureScreenProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  accentColor?: string;
  progress?: number;
  status: string;
  stats: FeatureStat[];
  rows: FeatureRow[];
  primaryAction: string;
  secondaryAction?: string;
};

function FeaturePlaceholderScreen({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  accentColor = theme.colors.primary,
  progress = 0.42,
  status,
  stats,
  rows,
  primaryAction,
  secondaryAction = "Available in a later milestone"
}: FeatureScreenProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>FitAI</Text>
      </View>

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: accentColor }]}>
            <Icon color={theme.colors.onPrimary} size={28} />
          </View>
          <ProgressRing progress={progress} value={`${Math.round(progress * 100)}%`} label="mapped" size={108} />
        </View>
        <View>
          <Text style={[styles.eyebrow, { color: accentColor }]}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </Card>

      <View style={styles.statGrid}>
        {stats.map((stat) => (
          <Card key={stat.label} style={styles.statCard}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
          </Card>
        ))}
      </View>

      <Card style={styles.statusCard}>
        <ShieldAlert color={accentColor} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Placeholder status</Text>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Planned Capability" />
        <Card>
          {rows.map((row, index) => (
            <View key={row.title}>
              <ListRow icon={row.icon} title={row.title} subtitle={row.subtitle} color={accentColor} />
              {index < rows.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.actions}>
        <PrimaryButton disabled>{primaryAction}</PrimaryButton>
        <SecondaryButton disabled>{secondaryAction}</SecondaryButton>
      </View>
    </AppScreen>
  );
}

export function AICoachChatScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="AI Coach"
      title="Conversational health guidance"
      subtitle="A future chat drawer will use goal, steps, calories, and workout context."
      icon={Bot}
      accentColor={theme.colors.secondary}
      progress={0.58}
      status="The chat UI is mapped here, but model calls and chat history wait for the secure backend phase."
      stats={[
        { label: "Context", value: "4 signals" },
        { label: "History", value: "Mocked" }
      ]}
      rows={[
        { icon: MessageCircle, title: "Chat messages", subtitle: "User and coach bubbles with health-aware copy." },
        { icon: Sparkles, title: "Context injection", subtitle: "Steps, calories, goal, and recent workouts." },
        { icon: ShieldAlert, title: "Safety disclaimer", subtitle: "Medical disclaimer will be included with AI responses." }
      ]}
      primaryAction="Ask FitAI"
    />
  );
}

export function BodyReportScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Body Report"
      title="Body composition snapshot"
      subtitle="BMI, BMR, TDEE, ideal weight range, and PDF export will live here."
      icon={FileText}
      progress={0.64}
      status="The report surface is ready as a route. Calculations and export are scheduled after core screen approval."
      stats={[
        { label: "BMI", value: "24.1" },
        { label: "TDEE", value: "2.6k" }
      ]}
      rows={[
        { icon: FileText, title: "Health parameters", subtitle: "Height, weight, age, gender, and waist circumference." },
        { icon: Sparkles, title: "Recommendations", subtitle: "Plain-language guidance based on calculated ranges." },
        { icon: ShieldAlert, title: "PDF export", subtitle: "Shareable report output in a later native phase." }
      ]}
      primaryAction="Generate Report"
    />
  );
}

export function ActivityCalendarScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Activity Calendar"
      title="Workout and activity planning"
      subtitle="A monthly calendar will show scheduled workouts, reminders, and logged activity."
      icon={CalendarDays}
      accentColor={theme.colors.tertiary}
      progress={0.47}
      status="Calendar UI is represented here. Native calendar sync will wait for the integration milestones."
      stats={[
        { label: "Events", value: "5" },
        { label: "Sync", value: "Later" }
      ]}
      rows={[
        { icon: CalendarDays, title: "Monthly grid", subtitle: "Dots on days with workouts or reminders." },
        { icon: Bell, title: "Reminders", subtitle: "Workout reminders and daily summaries." },
        { icon: Settings, title: "Native sync", subtitle: "Google Calendar and Apple Calendar later." }
      ]}
      primaryAction="Add Event"
    />
  );
}

export function GymFinderScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Gym Finder"
      title="Nearby training locations"
      subtitle="Map, search, distance, ratings, and directions will be added with the maps integration."
      icon={MapPin}
      progress={0.45}
      status="Location and Google Places API calls are intentionally disabled until API keys and permissions are configured."
      stats={[
        { label: "Nearby", value: "12" },
        { label: "Radius", value: "5 mi" }
      ]}
      rows={[
        { icon: MapPin, title: "Map pins", subtitle: "Show gyms and studios near the user." },
        { icon: Settings, title: "Places API", subtitle: "Secure API key handling through environment config." },
        { icon: Sparkles, title: "Directions", subtitle: "Open native maps for selected locations." }
      ]}
      primaryAction="Find Gyms"
    />
  );
}

export function CommunityFeedScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Community"
      title="Supportive wellness feed"
      subtitle="Recipes, workouts, nutrition wins, and motivation posts will live here."
      icon={UsersRound}
      accentColor={theme.colors.secondary}
      progress={0.4}
      status="The feed route is ready. Realtime posts, image uploads, comments, and moderation come later."
      stats={[
        { label: "Posts", value: "Mock" },
        { label: "Realtime", value: "Later" }
      ]}
      rows={[
        { icon: UsersRound, title: "Community posts", subtitle: "Cards with avatar, category, text, and image." },
        { icon: MessageCircle, title: "Comments", subtitle: "Threaded post detail view later." },
        { icon: ShieldAlert, title: "Moderation", subtitle: "Reporting and safety rules before public launch." }
      ]}
      primaryAction="Create Post"
    />
  );
}

export function SettingsLanguageScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Settings"
      title="Language and preferences"
      subtitle="Notification controls, language selection, and connected apps settings will live here."
      icon={Settings}
      accentColor={theme.colors.onSurfaceVariant}
      progress={0.52}
      status="Settings are shown as a route. Persistence begins when local storage and Supabase profile sync are added."
      stats={[
        { label: "Language", value: "EN" },
        { label: "Alerts", value: "On" }
      ]}
      rows={[
        { icon: Languages, title: "Language selector", subtitle: "English first, additional languages later." },
        { icon: Bell, title: "Notifications", subtitle: "Daily summary and workout reminder controls." },
        { icon: Globe2, title: "Connected apps", subtitle: "HealthKit and Google Fit controls later." }
      ]}
      primaryAction="Save Settings"
    />
  );
}

export function FoodScannerScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Food Scanner"
      title="Camera and barcode capture"
      subtitle="The scanner will support barcode lookup and future food-photo analysis."
      icon={ScanBarcode}
      accentColor={theme.colors.tertiary}
      progress={0.5}
      status="Camera access is disabled for now. Native camera permissions and barcode lookup arrive in a later milestone."
      stats={[
        { label: "Mode", value: "Mock" },
        { label: "Camera", value: "Later" }
      ]}
      rows={[
        { icon: Camera, title: "Camera scanner", subtitle: "Capture barcode or food image." },
        { icon: ScanBarcode, title: "Barcode lookup", subtitle: "Resolve packaged foods from external database." },
        { icon: Sparkles, title: "Smart logging", subtitle: "Pre-fill serving, calories, and macro estimates." }
      ]}
      primaryAction="Open Camera"
    />
  );
}

export function NutritionAnalysisScreen() {
  return (
    <FeaturePlaceholderScreen
      eyebrow="Nutrition Analysis"
      title="Energy and macro interpretation"
      subtitle="A dedicated analysis view will compare intake, burn, and goal progress."
      icon={Sparkles}
      accentColor={theme.colors.secondary}
      progress={0.62}
      status="Analysis cards are represented here. The real calculations will read from food logs and activity history."
      stats={[
        { label: "Protein", value: "55%" },
        { label: "Energy", value: "+260" }
      ]}
      rows={[
        { icon: Sparkles, title: "Daily insight", subtitle: "Translate macro data into practical advice." },
        { icon: FileText, title: "Meal breakdown", subtitle: "Summaries for breakfast, lunch, dinner, and snacks." },
        { icon: ShieldAlert, title: "Health boundaries", subtitle: "Avoid medical claims and show appropriate disclaimers." }
      ]}
      primaryAction="Analyze Day"
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xl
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
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  heroIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.xl
  },
  eyebrow: {
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  statCard: {
    flex: 1,
    gap: theme.spacing.xs
  },
  statLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  statValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  statusCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  statusCopy: {
    flex: 1
  },
  statusTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statusText: {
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
  },
  actions: {
    gap: theme.spacing.sm
  }
});
