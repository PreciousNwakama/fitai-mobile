import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import {
  ArrowLeft,
  Bell,
  BellRing,
  ChevronRight,
  Clock3,
  Heart,
  HelpCircle,
  MessageCircle,
  Radio,
  Sparkles,
  ThumbsUp,
  UserPlus,
  UsersRound,
  Volume2,
  Waves
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type CreatorPreference = {
  id: number;
  name: string;
  type: string;
  avatar: string;
  isEnabled: boolean;
};

type ActivityPreference = {
  id: "new_post" | "live_stream" | "comments" | "likes" | "followers";
  label: string;
  subtitle: string;
  icon: typeof Bell;
  isEnabled: boolean;
};

type DevicePreferences = {
  sound: boolean;
  vibration: boolean;
  bannerStyle: "Detailed" | "Compact" | "Silent";
  summaryNotifications: boolean;
  summaryTime: string;
};

const notificationColors = {
  background: "#F6FAFE",
  surface: "#FFFFFF",
  primary: "#000515",
  secondary: "#0058BE",
  onSurface: "#171C1F",
  onSurfaceVariant: "#44474E",
  muted: "#7A818C",
  surfaceContainer: "#EAEEF2",
  border: "#DFE3E7",
  toggleInactive: "#DFE3E7",
  success: "#10B981",
  warning: "#F59E0B"
};

const notificationSettings = {
  creators: [
    {
      id: 1,
      name: "Sarah Miller",
      type: "Posts, Live, Events",
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=180&q=85",
      isEnabled: true
    },
    {
      id: 2,
      name: "David Chen",
      type: "Workouts, Live streams",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=180&q=85",
      isEnabled: true
    },
    {
      id: 3,
      name: "Elena Rodriguez",
      type: "Meditation, Community",
      avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=180&q=85",
      isEnabled: false
    }
  ] satisfies CreatorPreference[],
  activityTypes: [
    { id: "new_post", label: "New Post", subtitle: "Creators and community updates", icon: BellRing, isEnabled: true },
    { id: "live_stream", label: "Live Stream Started", subtitle: "When trainers go live", icon: Radio, isEnabled: true },
    { id: "comments", label: "Comments on your posts", subtitle: "Replies and thread updates", icon: MessageCircle, isEnabled: true },
    { id: "likes", label: "Likes on your posts", subtitle: "Engagement milestones", icon: ThumbsUp, isEnabled: true },
    { id: "followers", label: "New followers", subtitle: "New people joining your journey", icon: UserPlus, isEnabled: false }
  ] satisfies ActivityPreference[],
  devicePreferences: {
    sound: true,
    vibration: true,
    bannerStyle: "Detailed" as DevicePreferences["bannerStyle"],
    summaryNotifications: false,
    summaryTime: "8:00 AM"
  }
};

export function NotificationSettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entrance = useRef(new Animated.Value(0)).current;
  const [creators, setCreators] = useState<CreatorPreference[]>(notificationSettings.creators);
  const [activityTypes, setActivityTypes] = useState<ActivityPreference[]>(notificationSettings.activityTypes);
  const [devicePreferences, setDevicePreferences] = useState<DevicePreferences>(notificationSettings.devicePreferences);

  const enabledCount = creators.filter((creator) => creator.isEnabled).length + activityTypes.filter((activity) => activity.isEnabled).length;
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
      tension: 72,
      friction: 10,
      useNativeDriver: true
    }).start();
  }, [entrance]);

  function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Notifications");
  }

  function toggleCreator(id: number, value: boolean) {
    HapticService.selection();
    setCreators((current) => current.map((creator) => (creator.id === id ? { ...creator, isEnabled: value } : creator)));
  }

  function toggleActivity(id: ActivityPreference["id"], value: boolean) {
    HapticService.selection();
    setActivityTypes((current) => current.map((activity) => (activity.id === id ? { ...activity, isEnabled: value } : activity)));
  }

  function updateDevicePreference<K extends keyof DevicePreferences>(key: K, value: DevicePreferences[K]) {
    HapticService.selection();
    setDevicePreferences((current) => ({ ...current, [key]: value }));
  }

  function setAllNotifications(value: boolean) {
    HapticService.success();
    setCreators((current) => current.map((creator) => ({ ...creator, isEnabled: value })));
    setActivityTypes((current) => current.map((activity) => ({ ...activity, isEnabled: value })));
    setDevicePreferences((current) => ({
      ...current,
      sound: value,
      vibration: value,
      summaryNotifications: value
    }));
  }

  function chooseBannerStyle() {
    HapticService.selection();
    Alert.alert("Banner Style", "Choose how FitAI notifications appear.", [
      { text: "Detailed", onPress: () => updateDevicePreference("bannerStyle", "Detailed") },
      { text: "Compact", onPress: () => updateDevicePreference("bannerStyle", "Compact") },
      { text: "Silent", onPress: () => updateDevicePreference("bannerStyle", "Silent") },
      { text: "Cancel", style: "cancel" }
    ]);
  }

  function editPreferences() {
    HapticService.selection();
    Alert.alert("Edit Notifications", "Tap any switch to fine tune alerts. More edit controls are coming soon.");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <ArrowLeft color={notificationColors.primary} size={22} strokeWidth={2.7} />
        </Pressable>
        <Text style={styles.headerTitle}>Notifications</Text>
        <Pressable accessibilityRole="button" onPress={editPreferences} style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Animated.View style={[styles.hero, animatedStyle]}>
          <View style={styles.heroIcon}>
            <BellRing color="#FFFFFF" size={30} strokeWidth={2.5} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Manage Alerts</Text>
            <Text style={styles.heroSubtitle}>Customize how you receive updates from your favorite trainers and the FitAI community.</Text>
          </View>
          <View style={styles.enabledBadge}>
            <Text style={styles.enabledValue}>{enabledCount}</Text>
            <Text style={styles.enabledLabel}>active</Text>
          </View>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title="Creators You Follow" />
          <View style={styles.card}>
            {creators.map((creator, index) => (
              <CreatorRow
                key={creator.id}
                creator={creator}
                last={index === creators.length - 1}
                onValueChange={(value) => toggleCreator(creator.id, value)}
              />
            ))}
          </View>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title="Activity Notifications" />
          <View style={styles.card}>
            {activityTypes.map((activity, index) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                last={index === activityTypes.length - 1}
                onValueChange={(value) => toggleActivity(activity.id, value)}
              />
            ))}
          </View>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title="Quick Actions" />
          <View style={styles.quickGrid}>
            <Pressable accessibilityRole="button" onPress={() => setAllNotifications(true)} style={({ pressed }) => [styles.actionButton, styles.actionButtonPrimary, pressed && styles.buttonPressed]}>
              <BellRing color="#FFFFFF" size={18} strokeWidth={2.6} />
              <Text style={styles.actionTextPrimary}>Turn on all notifications</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setAllNotifications(false)} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
              <Bell color={notificationColors.secondary} size={18} strokeWidth={2.6} />
              <Text style={styles.actionText}>Turn off all notifications</Text>
            </Pressable>
          </View>
          <BlurView intensity={18} tint="light" style={styles.infoNote}>
            <Sparkles color={notificationColors.secondary} size={18} strokeWidth={2.6} />
            <Text style={styles.infoText}>Only show important updates will prioritize AI-driven insights and direct messages.</Text>
          </BlurView>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title="Device Preferences" />
          <View style={styles.card}>
            <DeviceSwitchRow
              icon={Volume2}
              label="Sound"
              subtitle="Play a soft tone for alerts"
              value={devicePreferences.sound}
              onValueChange={(value) => updateDevicePreference("sound", value)}
            />
            <DeviceSwitchRow
              icon={Waves}
              label="Vibration"
              subtitle="Use haptics for important updates"
              value={devicePreferences.vibration}
              onValueChange={(value) => updateDevicePreference("vibration", value)}
            />
            <Pressable accessibilityRole="button" onPress={chooseBannerStyle} style={({ pressed }) => [styles.preferenceRow, pressed && styles.pressed]}>
              <View style={styles.rowLeft}>
                <View style={styles.rowIcon}>
                  <Bell color={notificationColors.secondary} size={19} strokeWidth={2.5} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>Banner style</Text>
                  <Text style={styles.rowSubtitle}>{devicePreferences.bannerStyle}</Text>
                </View>
              </View>
              <ChevronRight color={notificationColors.onSurfaceVariant} size={20} strokeWidth={2.6} />
            </Pressable>
            <DeviceSwitchRow
              icon={Clock3}
              label="Summary notifications"
              subtitle={`Daily digest at ${devicePreferences.summaryTime}`}
              value={devicePreferences.summaryNotifications}
              onValueChange={(value) => updateDevicePreference("summaryNotifications", value)}
              last
            />
          </View>
        </Animated.View>

        <View style={styles.bottomNavPreview}>
          <NavPreviewItem label="Home" icon={Bell} onPress={() => navigation.navigate("Main", { screen: "Today" })} />
          <NavPreviewItem label="Workout" icon={Radio} onPress={() => navigation.navigate("Main", { screen: "Move" })} />
          <NavPreviewItem label="Community" icon={UsersRound} active onPress={() => navigation.navigate("Community")} />
          <NavPreviewItem label="Profile" icon={Heart} onPress={() => navigation.navigate("Main", { screen: "Profile" })} />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function CreatorRow({ creator, last, onValueChange }: { creator: CreatorPreference; last: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <View style={[styles.creatorRow, last && styles.rowLast]}>
      <Image source={{ uri: creator.avatar }} style={styles.creatorAvatar} />
      <View style={styles.creatorCopy}>
        <Text style={styles.creatorName}>{creator.name}</Text>
        <Text style={styles.creatorType}>{creator.type}</Text>
      </View>
      <SettingsSwitch value={creator.isEnabled} onValueChange={onValueChange} />
    </View>
  );
}

function ActivityRow({ activity, last, onValueChange }: { activity: ActivityPreference; last: boolean; onValueChange: (value: boolean) => void }) {
  const Icon = activity.icon;

  return (
    <View style={[styles.preferenceRow, last && styles.rowLast]}>
      <View style={styles.rowLeft}>
        <View style={styles.rowIcon}>
          <Icon color={notificationColors.secondary} size={19} strokeWidth={2.5} />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{activity.label}</Text>
          <Text style={styles.rowSubtitle}>{activity.subtitle}</Text>
        </View>
      </View>
      <SettingsSwitch value={activity.isEnabled} onValueChange={onValueChange} />
    </View>
  );
}

function DeviceSwitchRow({
  icon: Icon,
  label,
  subtitle,
  value,
  last,
  onValueChange
}: {
  icon: typeof Bell;
  label: string;
  subtitle: string;
  value: boolean;
  last?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={[styles.preferenceRow, last && styles.rowLast]}>
      <View style={styles.rowLeft}>
        <View style={styles.rowIcon}>
          <Icon color={notificationColors.secondary} size={19} strokeWidth={2.5} />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{label}</Text>
          <Text style={styles.rowSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <SettingsSwitch value={value} onValueChange={onValueChange} />
    </View>
  );
}

function SettingsSwitch({ value, onValueChange }: { value: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: notificationColors.toggleInactive, true: notificationColors.secondary }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={notificationColors.toggleInactive}
    />
  );
}

function NavPreviewItem({ label, icon: Icon, active, onPress }: { label: string; icon: typeof Bell; active?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && styles.pressed]}>
      <Icon color={active ? "#FFFFFF" : notificationColors.onSurfaceVariant} size={18} strokeWidth={2.6} />
      <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: notificationColors.background
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(223,227,231,0.8)",
    backgroundColor: "rgba(255,255,255,0.92)"
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: notificationColors.surfaceContainer
  },
  headerTitle: {
    flex: 1,
    color: notificationColors.onSurface,
    fontSize: 18,
    fontWeight: "900"
  },
  editButton: {
    height: 38,
    minWidth: 60,
    paddingHorizontal: 14,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,88,190,0.1)"
  },
  editText: {
    color: notificationColors.secondary,
    fontSize: 13,
    fontWeight: "900"
  },
  content: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 136,
    borderRadius: 30,
    padding: 18,
    backgroundColor: notificationColors.surface,
    borderWidth: 1,
    borderColor: notificationColors.border,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 8
  },
  heroIcon: {
    width: 62,
    height: 62,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: notificationColors.primary
  },
  heroCopy: {
    flex: 1,
    minWidth: 0
  },
  heroTitle: {
    color: notificationColors.onSurface,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    marginTop: 5
  },
  enabledBadge: {
    width: 58,
    height: 58,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,88,190,0.1)"
  },
  enabledValue: {
    color: notificationColors.secondary,
    fontSize: 17,
    fontWeight: "900"
  },
  enabledLabel: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: "800"
  },
  sectionTitle: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 22,
    marginBottom: 10,
    paddingHorizontal: 4
  },
  card: {
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: notificationColors.surface,
    borderWidth: 1,
    borderColor: notificationColors.border,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 5
  },
  creatorRow: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(223,227,231,0.75)"
  },
  creatorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: notificationColors.surfaceContainer
  },
  creatorCopy: {
    flex: 1,
    minWidth: 0
  },
  creatorName: {
    color: notificationColors.onSurface,
    fontSize: 16,
    fontWeight: "800"
  },
  creatorType: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    marginTop: 2
  },
  preferenceRow: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(223,227,231,0.75)"
  },
  rowLast: {
    borderBottomWidth: 0
  },
  rowLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,88,190,0.1)"
  },
  rowCopy: {
    flex: 1,
    minWidth: 0
  },
  rowTitle: {
    color: notificationColors.onSurface,
    fontSize: 14,
    fontWeight: "800"
  },
  rowSubtitle: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    marginTop: 2
  },
  quickGrid: {
    flexDirection: "row",
    gap: 10
  },
  actionButton: {
    flex: 1,
    minHeight: 58,
    borderRadius: 20,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: notificationColors.surface,
    borderWidth: 1,
    borderColor: notificationColors.border
  },
  actionButtonPrimary: {
    backgroundColor: notificationColors.primary,
    borderColor: notificationColors.primary
  },
  actionTextPrimary: {
    color: "#FFFFFF",
    fontSize: 12,
    textAlign: "center",
    fontWeight: "900"
  },
  actionText: {
    color: notificationColors.secondary,
    fontSize: 12,
    textAlign: "center",
    fontWeight: "900"
  },
  infoNote: {
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 10,
    padding: 13,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.76)",
    borderWidth: 1,
    borderColor: notificationColors.border
  },
  infoText: {
    flex: 1,
    color: notificationColors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700"
  },
  bottomNavPreview: {
    height: 76,
    marginTop: 20,
    borderRadius: 28,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: notificationColors.surface,
    borderWidth: 1,
    borderColor: notificationColors.border
  },
  navItem: {
    flex: 1,
    height: 56,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  navItemActive: {
    backgroundColor: notificationColors.primary
  },
  navText: {
    color: notificationColors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: "900"
  },
  navTextActive: {
    color: "#FFFFFF"
  },
  bottomSpacer: {
    height: 18
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }]
  },
  buttonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }]
  }
});
