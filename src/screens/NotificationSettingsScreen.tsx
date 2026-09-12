import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { MaterialIcons } from "@expo/vector-icons";
import {
  ArrowLeft,
  Bell,
  BellRing,
  ChevronRight,
  Clock3,
  HelpCircle,
  MessageCircle,
  Radio,
  Sparkles,
  ThumbsUp,
  UserPlus,
  Volume2,
  Waves
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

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
  background: "#F5F0EB",
  surface: "#FFFFFF",
  primary: "#6B38D4",
  secondary: "#006A61",
  onSurface: "#1A1A2E",
  onSurfaceVariant: "#494454",
  muted: "#817B88",
  surfaceContainer: "#F0EBF8",
  border: "rgba(255,255,255,0.65)",
  toggleInactive: "#D8D2DD",
  success: "#34D399",
  warning: "#FBBF24"
};

const notificationSettings = {
  devicePreferences: {
    sound: true,
    vibration: true,
    bannerStyle: "Detailed" as DevicePreferences["bannerStyle"],
    summaryNotifications: false,
    summaryTime: "8:00 AM"
  }
};

function getActivityPreferences(t: ReturnType<typeof useTranslation>["t"]): ActivityPreference[] {
  return [
    { id: "new_post", label: t("newFeatures.notificationSettings.activity.newPost"), subtitle: t("newFeatures.notificationSettings.activity.newPostSubtitle"), icon: BellRing, isEnabled: true },
    { id: "live_stream", label: t("newFeatures.notificationSettings.activity.liveStream"), subtitle: t("newFeatures.notificationSettings.activity.liveStreamSubtitle"), icon: Radio, isEnabled: true },
    { id: "comments", label: t("newFeatures.notificationSettings.activity.comments"), subtitle: t("newFeatures.notificationSettings.activity.commentsSubtitle"), icon: MessageCircle, isEnabled: true },
    { id: "likes", label: t("newFeatures.notificationSettings.activity.likes"), subtitle: t("newFeatures.notificationSettings.activity.likesSubtitle"), icon: ThumbsUp, isEnabled: true },
    { id: "followers", label: t("newFeatures.notificationSettings.activity.followers"), subtitle: t("newFeatures.notificationSettings.activity.followersSubtitle"), icon: UserPlus, isEnabled: false }
  ];
}

function getBannerStyleLabel(t: ReturnType<typeof useTranslation>["t"], style: DevicePreferences["bannerStyle"]) {
  switch (style) {
    case "Compact":
      return t("newFeatures.notificationSettings.compact");
    case "Silent":
      return t("newFeatures.notificationSettings.silent");
    default:
      return t("newFeatures.notificationSettings.detailed");
  }
}

export function NotificationSettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const entrance = useRef(new Animated.Value(0)).current;
  const [activityTypes, setActivityTypes] = useState<ActivityPreference[]>(() => getActivityPreferences(t));
  const [devicePreferences, setDevicePreferences] = useState<DevicePreferences>(notificationSettings.devicePreferences);

  const enabledCount = activityTypes.filter((activity) => activity.isEnabled).length
    + Number(devicePreferences.sound)
    + Number(devicePreferences.vibration)
    + Number(devicePreferences.summaryNotifications);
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
    setActivityTypes((current) => {
      const localized = getActivityPreferences(t);
      return localized.map((activity) => ({
        ...activity,
        isEnabled: current.find((item) => item.id === activity.id)?.isEnabled ?? activity.isEnabled
      }));
    });
  }, [t]);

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
    Alert.alert(t("newFeatures.notificationSettings.bannerTitle"), t("newFeatures.notificationSettings.bannerText"), [
      { text: t("newFeatures.notificationSettings.detailed"), onPress: () => updateDevicePreference("bannerStyle", "Detailed") },
      { text: t("newFeatures.notificationSettings.compact"), onPress: () => updateDevicePreference("bannerStyle", "Compact") },
      { text: t("newFeatures.notificationSettings.silent"), onPress: () => updateDevicePreference("bannerStyle", "Silent") },
      { text: t("common.cancel"), style: "cancel" }
    ]);
  }

  function editPreferences() {
    HapticService.selection();
    Alert.alert(t("newFeatures.notificationSettings.editTitle"), t("newFeatures.notificationSettings.editText"));
  }

  if (!fontsLoaded) {
    return <SafeAreaView style={styles.safeArea}><View style={styles.loading}><Text style={styles.loadingText}>Loading notification settings...</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <ArrowLeft color={notificationColors.primary} size={22} strokeWidth={2.7} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("newFeatures.notificationSettings.title")}</Text>
        <Pressable accessibilityRole="button" onPress={editPreferences} style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
          <Text style={styles.editText}>{t("newFeatures.notificationSettings.edit")}</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: 136 + insets.bottom }]}>
        <Animated.View style={[styles.hero, animatedStyle]}>
          <View style={styles.heroIcon}>
            <BellRing color="#FFFFFF" size={30} strokeWidth={2.5} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>{t("newFeatures.notificationSettings.heroTitle")}</Text>
            <Text style={styles.heroSubtitle}>{t("newFeatures.notificationSettings.heroSubtitle")}</Text>
          </View>
          <View style={styles.enabledBadge}>
            <Text style={styles.enabledValue}>{enabledCount}</Text>
            <Text style={styles.enabledLabel}>{t("newFeatures.notificationSettings.active")}</Text>
          </View>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title={t("newFeatures.notificationSettings.activityNotifications")} />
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
          <SectionTitle title={t("newFeatures.notificationSettings.quickActions")} />
          <View style={styles.quickGrid}>
            <Pressable accessibilityRole="button" onPress={() => setAllNotifications(true)} style={({ pressed }) => [styles.actionButton, styles.actionButtonPrimary, pressed && styles.buttonPressed]}>
              <BellRing color="#FFFFFF" size={18} strokeWidth={2.6} />
              <Text style={styles.actionTextPrimary}>{t("newFeatures.notificationSettings.turnOnAll")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setAllNotifications(false)} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
              <Bell color={notificationColors.secondary} size={18} strokeWidth={2.6} />
              <Text style={styles.actionText}>{t("newFeatures.notificationSettings.turnOffAll")}</Text>
            </Pressable>
          </View>
          <BlurView intensity={18} tint="light" style={styles.infoNote}>
            <Sparkles color={notificationColors.secondary} size={18} strokeWidth={2.6} />
            <Text style={styles.infoText}>{t("newFeatures.notificationSettings.infoNote")}</Text>
          </BlurView>
        </Animated.View>

        <Animated.View style={animatedStyle}>
          <SectionTitle title={t("newFeatures.notificationSettings.devicePreferences")} />
          <View style={styles.card}>
            <DeviceSwitchRow
              icon={Volume2}
              label={t("newFeatures.notificationSettings.device.sound")}
              subtitle={t("newFeatures.notificationSettings.device.soundSubtitle")}
              value={devicePreferences.sound}
              onValueChange={(value) => updateDevicePreference("sound", value)}
            />
            <DeviceSwitchRow
              icon={Waves}
              label={t("newFeatures.notificationSettings.device.vibration")}
              subtitle={t("newFeatures.notificationSettings.device.vibrationSubtitle")}
              value={devicePreferences.vibration}
              onValueChange={(value) => updateDevicePreference("vibration", value)}
            />
            <Pressable accessibilityRole="button" onPress={chooseBannerStyle} style={({ pressed }) => [styles.preferenceRow, pressed && styles.pressed]}>
              <View style={styles.rowLeft}>
                <View style={styles.rowIcon}>
                  <Bell color={notificationColors.secondary} size={19} strokeWidth={2.5} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{t("newFeatures.notificationSettings.bannerStyle")}</Text>
                  <Text style={styles.rowSubtitle}>{getBannerStyleLabel(t, devicePreferences.bannerStyle)}</Text>
                </View>
              </View>
              <ChevronRight color={notificationColors.onSurfaceVariant} size={20} strokeWidth={2.6} />
            </Pressable>
            <DeviceSwitchRow
              icon={Clock3}
              label={t("newFeatures.notificationSettings.device.summary")}
              subtitle={t("newFeatures.notificationSettings.dailyDigest", { time: devicePreferences.summaryTime })}
              value={devicePreferences.summaryNotifications}
              onValueChange={(value) => updateDevicePreference("summaryNotifications", value)}
              last
            />
          </View>
        </Animated.View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <View style={[styles.bottomNav, { bottom: Math.max(insets.bottom + 16, 40) }]}>
        {[
          { label: "Today", icon: "today" as const, target: "Today" as const },
          { label: "Fuel", icon: "restaurant" as const, target: "Fuel" as const },
          { label: "Move", icon: "directions-run" as const, target: "Move" as const },
          { label: "Hub", icon: "groups" as const, target: "Community" as const },
          { label: "Me", icon: "person-outline" as const, target: "Profile" as const }
        ].map((tab) => <Pressable key={tab.label} accessibilityRole="tab" onPress={() => navigation.navigate("Main", { screen: tab.target })} style={({ pressed }) => [styles.bottomNavItem, pressed && styles.pressed]}><MaterialIcons name={tab.icon} size={22} color="#817B88" /><Text style={styles.bottomNavLabel}>{tab.label}</Text></Pressable>)}
      </View>
    </SafeAreaView>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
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

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  loadingText: {
    marginTop: 10,
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamPro",
    fontSize: 13,
    fontWeight: "700"
  },
  safeArea: {
    flex: 1,
    backgroundColor: notificationColors.background
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: notificationColors.background
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: notificationColors.border,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2
  },
  headerTitle: {
    flex: 1,
    color: notificationColors.onSurface,
    fontFamily: "ManropeBold",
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
    backgroundColor: "#EFE8FF"
  },
  editText: {
    color: notificationColors.secondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 13,
    fontWeight: "900"
  },
  content: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 136
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 136,
    borderRadius: 30,
    padding: 18,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: notificationColors.border,
    shadowColor: "#302047",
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
    fontFamily: "ManropeBold",
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamPro",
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
    backgroundColor: "#E7F7F1"
  },
  enabledValue: {
    color: notificationColors.secondary,
    fontFamily: "ManropeBold",
    fontSize: 17,
    fontWeight: "900"
  },
  enabledLabel: {
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "800"
  },
  sectionTitle: {
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamProBold",
    fontSize: 11,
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
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: notificationColors.border,
    shadowColor: "#302047",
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
    borderBottomColor: "rgba(73,68,84,0.09)"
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
    borderBottomColor: "rgba(73,68,84,0.09)"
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
    backgroundColor: "#EFE8FF"
  },
  rowCopy: {
    flex: 1,
    minWidth: 0
  },
  rowTitle: {
    color: notificationColors.onSurface,
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "800"
  },
  rowSubtitle: {
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamPro",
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
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    textAlign: "center",
    fontWeight: "900"
  },
  actionText: {
    color: notificationColors.secondary,
    fontFamily: "BeVietnamProBold",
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
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: notificationColors.border
  },
  infoText: {
    flex: 1,
    color: notificationColors.onSurfaceVariant,
    fontFamily: "BeVietnamPro",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700"
  },
  bottomNav: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 80,
    borderRadius: 28,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.90)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.78)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8
  },
  bottomNavItem: {
    width: 60,
    height: 62,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 3
  },
  bottomNavLabel: {
    color: notificationColors.muted,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "700"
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
