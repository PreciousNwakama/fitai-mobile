import {resolveChatNotification} from '../services/ChatNotificationService';
import {chatT} from "../utils/chatLocalization";
import {isGroupInviteToken} from "../utils/groupInviteLink";
import { NotificationRequests } from "../utils/notificationRequests";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Award,
  BellOff,
  Check,
  ChevronLeft,
  Dumbbell,
  Footprints,
  Heart,
  Sparkles,
  Utensils,
  UserRound,
  type LucideIcon
} from "lucide-react-native";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View, Animated } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { applyReminderPreferences, clearRemoteNotifications, getNotificationPreferences, getRemoteNotifications, markRemoteNotificationRead, saveNotificationPreferences, type RemoteNotification } from "../services/NotificationService";
import { supabase } from "../lib/supabase";
import { theme } from "../theme";

type NotificationTone = "ai" | "success" | "warning" | "purple" | "friend";

type PeefitNotification = {
  id: string;
  type?: string;
  tone: NotificationTone;
  icon: LucideIcon;
  title: string;
  message: string;
  time: string;
  section: "today" | "yesterday";
  read: boolean;
  badge?: string;
  actionLabel?: string;
  imageUrl?: string;
  actorId?: string;
  channelTitle?:string;
  groupToken?:string;groupTitle?:string;groupInviter?:string;groupResult?:string;
};

type ReminderPreference = {
  id: "steps" | "meals" | "workouts";
  title: string;
  subtitle: string;
  icon: LucideIcon;
  tone: "green" | "blue" | "purple";
};

const toneColors: Record<NotificationTone, { background: string; color: string }> = {
  ai: { background: "#EFE8FF", color: "#6B38D4" },
  success: { background: "#E7F7F1", color: "#006A61" },
  warning: { background: "#FFF4D6", color: "#B7791F" },
  purple: { background: "#F1EBFF", color: "#A855F7" },
  friend: { background: "#FCE7F3", color: "#DB2777" }
};

const preferenceToneColors = {
  green: { background: "#E7F7F1", color: "#006A61" },
  blue: { background: "#EFE8FF", color: "#6B38D4" },
  purple: { background: "#F1EBFF", color: "#A855F7" }
};

function mapRemoteNotification(notification: RemoteNotification): PeefitNotification {
  const icon = notification.type === "like" ? Heart : notification.type === "comment" ? Sparkles : notification.type === "follow" ? UserRound : notification.type === "friend_request" ? UserRound : notification.type === "repost" ? Award : Dumbbell;
  const created = new Date(notification.createdAt);
  const dayLabel: PeefitNotification["section"] = created.toDateString() === new Date().toDateString() ? "today" : "yesterday";
  const minutes = Math.max(1, Math.round((Date.now() - created.getTime()) / 60000));
  const time = minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : "Yesterday";
  const tone: NotificationTone = notification.type === "like" ? "friend" : notification.type === "comment" ? "ai" : notification.type === "follow" ? "purple" : "success";
  return { id: notification.id, type: notification.type, tone, icon,channelTitle:typeof notification.metadata?.channelTitle==="string"?notification.metadata.channelTitle:undefined, groupResult:typeof notification.metadata?.status==="string"?notification.metadata.status:undefined, groupTitle:typeof notification.metadata?.groupTitle==="string"?notification.metadata.groupTitle:undefined,groupInviter:typeof notification.metadata?.actorName==="string"?notification.metadata.actorName:undefined,groupToken:isGroupInviteToken(notification.metadata?.groupToken)?notification.metadata.groupToken:undefined,title:notification.title,message:notification.message, time, section: dayLabel, read: Boolean(notification.readAt), actorId: notification.actorId, actionLabel: notification.type === "friend_request" ? "View request" : notification.type === "follow" ? "View profile" : undefined };
}

export function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const notificationAccount=useRef(user?.id),notificationMounted=useRef(true);notificationAccount.current=user?.id;
  useEffect(()=>{notificationMounted.current=true;return()=>{notificationMounted.current=false;};},[]);
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const entrance = useRef(new Animated.Value(0)).current;
  const reminderPreferences = useMemo<ReminderPreference[]>(
    () => [
      {
        id: "steps",
        title: t("notifications.preferences.dailySteps", { defaultValue: "Daily Steps Goal" }),
        subtitle: t("notifications.preferences.dailyStepsSub", { defaultValue: "Remind me to reach 10,000 steps" }),
        icon: Footprints,
        tone: "green"
      },
      {
        id: "meals",
        title: t("notifications.preferences.mealLogging", { defaultValue: "Meal Logging" }),
        subtitle: t("notifications.preferences.mealLoggingSub", { defaultValue: "Before breakfast, lunch, and dinner" }),
        icon: Utensils,
        tone: "blue"
      },
      {
        id: "workouts",
        title: t("notifications.preferences.workoutSchedule", { defaultValue: "Workout Schedule" }),
        subtitle: t("notifications.preferences.workoutScheduleSub", { defaultValue: "15 mins before scheduled activity" }),
        icon: Dumbbell,
        tone: "purple"
      }
    ],
    [t]
  );
  const [notifications, setNotifications] = useState<PeefitNotification[]>([]);
  const [followed, setFollowed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [preferenceFailed, setPreferenceFailed] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const refreshNotifications = useRef<NotificationRequests | null>(null);
  const savingPreference = useRef(false);
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] = useState({ steps: true, meals: true, workouts: false });

  useEffect(() => {
    Animated.spring(entrance, { toValue: 1, tension: 72, friction: 10, useNativeDriver: true }).start();
  }, [entrance]);

  useEffect(() => {
    let mounted = true;

    async function loadPreferences() {
      const storedPreferences = await getNotificationPreferences(user?.id);
      if (!mounted) {
        return;
      }

      setPreferences({
        steps: storedPreferences.stepReminderEnabled,
        meals: storedPreferences.mealReminderEnabled,
        workouts: storedPreferences.workoutReminderEnabled
      });
    }

    void loadPreferences().catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  useEffect(() => {
    setNotifications([]);
    setLoadFailed(false);
    setLoadingNotifications(true);
    const requests = new NotificationRequests(
      () => getRemoteNotifications(user?.id),
      (rows) => { setNotifications((rows as RemoteNotification[]).map(mapRemoteNotification)); setLoadFailed(false); setLoadingNotifications(false); },
      () => { setLoadFailed(true); setLoadingNotifications(false); }
    );
    refreshNotifications.current = requests;
    void requests.refresh();
    if (!supabase || !user?.id) return () => { requests.stop(); };
    const client = supabase;
    const channel = client.channel(`notifications:${user.id}`).on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => { void requests.refresh(); }).subscribe();
    return () => { requests.stop(); void client.removeChannel(channel).catch(() => undefined); };
  }, [user?.id]);

  const todayNotifications = notifications.filter((notification) => notification.section === "today");
  const yesterdayNotifications = notifications.filter((notification) => notification.section === "yesterday");
  const hasNotifications = notifications.length > 0;

  function markAsRead(id: string) {
    HapticService.selection();
    setNotifications((current) => current.map((notification) => (notification.id === id ? { ...notification, read: true, time: notification.read ? notification.time : t("notifications.time.justNow", { defaultValue: "Just now" }) } : notification)));
    void markRemoteNotificationRead(user?.id, id).catch(() => undefined);
  }

  function openNotification(notification: PeefitNotification) {
    markAsRead(notification.id);
    if(["message","group_invite","group_notice","group_join_request","group_join_result","channel_post","channel_request","channel_result"].includes(notification.type??"")&&user){const account=user.id;void resolveChatNotification(notification.id,account).then(destination=>{if(!notificationMounted.current||notificationAccount.current!==account||!destination)return;if(destination.screen==="ChannelLink")navigation.navigate(destination.screen,{channelId:destination.channelId,postId:destination.postId});else if(destination.screen==="ChannelRequests")navigation.navigate(destination.screen,{channelId:destination.channelId});else if(destination.screen==="GroupInvitation")navigation.navigate(destination.screen,{token:destination.token});else if(destination.screen==="ChatDetail")navigation.navigate(destination.screen,{threadId:destination.threadId,focusMessageId:destination.focusMessageId});else if(destination.screen!=="Notifications")navigation.navigate(destination.screen,{threadId:destination.threadId});else Alert.alert(chatT("statusLoadFailed"),chatT("groupInviteUnavailable"));}).catch(()=>{if(notificationMounted.current&&notificationAccount.current===account)setLoadFailed(true);});return;}
    if (notification.actorId && (notification.type === "friend_request" || notification.type === "follow")) {
      navigation.navigate("UserProfile", { userId: notification.actorId });
    }
  }

  function clearAll() {
    HapticService.impactLight();
    void clearRemoteNotifications(user?.id).then(() => refreshNotifications.current?.refresh()).catch(() => setLoadFailed(true));
  }

  const animatedStyle = { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] };

  function followBack() {
    HapticService.success();
    setFollowed(true);
  }

  async function updateReminderPreference(id: ReminderPreference["id"], value: boolean) {
    if (savingPreference.current) return;
    savingPreference.current = true;
    setSaving(true);
    HapticService.selection();
    setPreferences((current) => ({ ...current, [id]: value }));

    const patch =
      id === "steps"
        ? { stepReminderEnabled: value }
        : id === "meals"
          ? { mealReminderEnabled: value }
          : { workoutReminderEnabled: value };

    try {
      await saveNotificationPreferences(user?.id, patch);
      setPreferenceFailed(false);
      await applyReminderPreferences(user?.id).catch(() => setPreferenceFailed(true));
    } catch {
      setPreferences((current) => ({ ...current, [id]: !value }));
      setPreferenceFailed(true);
    } finally { savingPreference.current = false; setSaving(false); }
  }

  if (!fontsLoaded) {
    return <SafeAreaView style={styles.safeArea}><View style={styles.loading}><ActivityIndicator color="#6B38D4" /><Text style={styles.loadingText}>Loading notifications...</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color="#494454" size={24} strokeWidth={2.5} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("notifications.title", { defaultValue: "Notifications" })}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("NotificationSettings")} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
            <Text style={styles.clearButtonText}>{t("common.edit", { defaultValue: "Edit" })}</Text>
          </Pressable>
          {hasNotifications ? (
            <Pressable accessibilityRole="button" onPress={clearAll} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
              <Text style={styles.clearButtonText}>{t("notifications.clearAll", { defaultValue: "Clear All" })}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Animated.View style={[styles.body, animatedStyle]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: 136 + insets.bottom }]}>
        {loadFailed ? <View accessibilityLiveRegion="polite" style={{ padding: 16, gap: 8 }}><Text style={styles.emptySubtext}>{t("notifications.refreshFailed")}</Text><Pressable accessibilityRole="button" onPress={() => { void refreshNotifications.current?.refresh(); }} style={styles.iconButton}><Text>{t("common.retry")}</Text></Pressable></View> : null}
        {preferenceFailed ? <Text accessibilityLiveRegion="polite" style={styles.emptySubtext}>{t("notifications.preferenceFailed")}</Text> : null}
        {loadingNotifications ? <ActivityIndicator accessibilityLabel={t("notifications.title")} color="#6B38D4" /> : null}
        <Text style={styles.sectionTitle}>{t("notifications.reminderPreferences", { defaultValue: "Reminder Preferences" })}</Text>
        <View style={styles.preferencesCard}>
          {reminderPreferences.map((preference, index) => (
            <PreferenceRow
              key={preference.id}
              preference={preference}
              disabled={saving}
              value={preferences[preference.id]}
              last={index === reminderPreferences.length - 1}
              onValueChange={(value) => {
                void updateReminderPreference(preference.id, value);
              }}
            />
          ))}
        </View>

        {hasNotifications ? (
          <>
            <NotificationSection
              title={t("notifications.today", { defaultValue: "Today" })}
              notifications={todayNotifications}
              followed={followed}
              onOpen={openNotification}
              onFollowBack={followBack}
            />
            <NotificationSection
              title={t("notifications.yesterday", { defaultValue: "Yesterday" })}
              notifications={yesterdayNotifications}
              followed={followed}
              onOpen={openNotification}
              onFollowBack={followBack}
            />
          </>
        ) : !loadingNotifications && !loadFailed ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <BellOff color="#817B88" size={40} strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyTitle}>{t("notifications.allCaughtUp", { defaultValue: "All caught up!" })}</Text>
            <Text style={styles.emptySubtext}>{t("notifications.allCaughtUpSub", { defaultValue: "Check back later for new health insights and reminders." })}</Text>
          </View>
        ) : null}
      </ScrollView>
      </Animated.View>

      <View style={[styles.bottomNav, { bottom: Math.max(insets.bottom + 16, 40) }]}>
        {[
          { label: "Today", icon: "today" as const, target: "Today" as const },
          { label: "Fuel", icon: "restaurant" as const, target: "Fuel" as const },
          { label: "Move", icon: "directions-run" as const, target: "Move" as const },
          { label: "HUB", icon: "groups" as const, target: "Community" as const },
          { label: "Me", icon: "person-outline" as const, target: "Profile" as const }
        ].map((tab) => <Pressable key={tab.label} accessibilityRole="tab" onPress={() => navigation.navigate("Main", { screen: tab.target })} style={({ pressed }) => [styles.bottomNavItem, pressed && styles.pressed]}><MaterialIcons name={tab.icon} size={22} color="#817B88" /><Text style={styles.bottomNavLabel}>{tab.label}</Text></Pressable>)}
      </View>

    </SafeAreaView>
  );
}

function PreferenceRow({
  preference,
  disabled,
  value,
  last,
  onValueChange
}: {
  disabled: boolean;
  preference: ReminderPreference;
  value: boolean;
  last: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const Icon = preference.icon;
  const tone = preferenceToneColors[preference.tone];

  return (
    <View style={[styles.preferenceRow, last && styles.preferenceRowLast]}>
      <View style={styles.preferenceLeft}>
        <View style={[styles.preferenceIconWrap, { backgroundColor: tone.background }]}>
          <Icon color={tone.color} size={20} strokeWidth={2.4} />
        </View>
        <View style={styles.preferenceTextWrap}>
          <Text style={styles.preferenceTitle}>{preference.title}</Text>
          <Text numberOfLines={2} style={styles.preferenceSubtitle}>{preference.subtitle}</Text>
        </View>
      </View>
      <Switch
        accessibilityLabel={preference.title}
        disabled={disabled}
        accessibilityState={{ disabled, busy: disabled }}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#D8D2DD", true: "#006A61" }}
        thumbColor="#ffffff"
        ios_backgroundColor="#CBD5E1"
      />
    </View>
  );
}

function NotificationSection({
  title,
  notifications,
  followed,
  onOpen,
  onFollowBack
}: {
  title: string;
  notifications: PeefitNotification[];
  followed: boolean;
  onOpen: (notification: PeefitNotification) => void;
  onFollowBack: () => void;
}) {
  if (!notifications.length) {
    return null;
  }

  return (
    <View style={styles.notificationSection}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {notifications.map((notification) => (
        <NotificationCard key={notification.id} notification={notification} followed={followed} onPress={() => onOpen(notification)} onFollowBack={onFollowBack} />
      ))}
    </View>
  );
}

function NotificationCard({
  notification,
  followed,
  onPress,
  onFollowBack
}: {
  notification: PeefitNotification;
  followed: boolean;
  onPress: () => void;
  onFollowBack: () => void;
}) {
  const {t}=useTranslation();
  const Icon = notification.icon;
  const tone = toneColors[notification.tone];

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !notification.read }} onPress={onPress} style={({ pressed }) => [styles.notificationCard, !notification.read && styles.notificationCardUnread, pressed && styles.pressed]}>
      {notification.imageUrl ? (
        <Image source={{ uri: notification.imageUrl }} style={styles.friendAvatar} />
      ) : (
        <View style={[styles.notificationIconWrap, { backgroundColor: tone.background }]}>
          <Icon color={tone.color} size={22} strokeWidth={2.4} />
        </View>
      )}

      <View style={styles.notificationContent}>
        <View style={styles.notificationTop}>
          <Text numberOfLines={1} style={styles.notificationTitle}>{notification.type?.startsWith("channel_")?t(notification.type==="channel_post"?"channelDirectory.newPost":notification.type==="channel_request"?"channelDirectory.newRequest":notification.groupResult==="approved"?"channelDirectory.approved":"channelDirectory.rejected"):notification.type==="message"&&notification.groupTitle?notification.groupTitle:notification.type==="group_notice"?chatT("groupNotice"):notification.type==="group_join_request"?chatT("groupPendingRequests"):notification.type==="group_join_result"?chatT(notification.groupResult==="approved"?"groupJoinApproved":"groupJoinDeclined"):notification.type==="group_invite"?chatT("groupInvitation"):notification.title}</Text>
          <Text style={[styles.notificationTime, !notification.read && styles.notificationTimeNow]}>{notification.time}</Text>
        </View>
        <Text style={styles.notificationMessage}>{notification.type?.startsWith("channel_")?notification.channelTitle:notification.type==="message"&&notification.groupTitle?chatT("groupNewMessage"):["group_notice","group_join_request","group_join_result"].includes(notification.type??"")?notification.groupTitle:notification.type==="group_invite"?chatT("groupInvitedBy",{name:notification.groupInviter??chatT("member"),group:notification.groupTitle??""}):notification.message}</Text>
        {notification.badge ? <Text style={styles.notificationBadge}>{notification.badge}</Text> : null}
        {notification.actionLabel ? (
          <Pressable accessibilityRole="button" disabled={!notification.actorId && followed} onPress={notification.actorId ? onPress : onFollowBack} style={({ pressed }) => [styles.followButton, !notification.actorId && followed && styles.followButtonDone, pressed && styles.pressed]}>
            {!notification.actorId && followed ? <Check color="#ffffff" size={13} strokeWidth={3} /> : null}
            <Text style={styles.followButtonText}>{!notification.actorId && followed ? "Following" : notification.actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>

      {!notification.read ? <View style={styles.unreadDot} /> : null}
    </Pressable>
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
    color: "#494454",
    fontFamily: "BeVietnamPro",
    fontSize: 13,
    fontWeight: "700"
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F0EB"
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#F5F0EB"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2
  },
  headerTitle: {
    color: "#1A1A2E",
    fontFamily: "ManropeBold",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  clearButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: "#EFE8FF"
  },
  clearButtonText: {
    color: "#6B38D4",
    fontFamily: "BeVietnamProBold",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 136
  },
  body: {
    flex: 1
  },
  sectionTitle: {
    color: "#817B88",
    fontFamily: "BeVietnamProBold",
    marginBottom: 10,
    paddingHorizontal: 4,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  preferencesCard: {
    overflow: "hidden",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  preferenceRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(73,68,84,0.09)"
  },
  preferenceRowLast: {
    borderBottomWidth: 0
  },
  preferenceLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  preferenceIconWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10
  },
  preferenceTextWrap: {
    flex: 1,
    minWidth: 0
  },
  preferenceTitle: {
    color: "#1A1A2E",
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  preferenceSubtitle: {
    color: "#494454",
    fontFamily: "BeVietnamPro",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
  },
  notificationSection: {
    marginBottom: 10
  },
  notificationCard: {
    position: "relative",
    minHeight: 92,
    flexDirection: "row",
    gap: 14,
    overflow: "hidden",
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  notificationCardUnread: {
    borderColor: "rgba(107,56,212,0.28)",
    backgroundColor: "rgba(255,255,255,0.95)"
  },
  notificationIconWrap: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12
  },
  friendAvatar: {
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.9)",
    borderRadius: 22,
    backgroundColor: "#E2E8F0"
  },
  notificationContent: {
    flex: 1,
    minWidth: 0
  },
  notificationTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8
  },
  notificationTitle: {
    flex: 1,
    minWidth: 0,
    color: "#1A1A2E",
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  notificationTime: {
    color: "#817B88",
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  notificationTimeNow: {
    color: "#6B38D4"
  },
  notificationMessage: {
    color: "#494454",
    fontFamily: "BeVietnamPro",
    marginTop: 3,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19
  },
  notificationBadge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    marginTop: 7,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
    color: "#6B38D4",
    backgroundColor: "#EFE8FF",
    fontFamily: "BeVietnamProBold",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.3,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  followButton: {
    alignSelf: "flex-start",
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#6B38D4"
  },
  followButtonDone: {
    backgroundColor: "#006A61"
  },
  followButtonText: {
    color: "#ffffff",
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 15
  },
  unreadDot: {
    width: 7,
    height: 7,
    marginTop: 4,
    borderRadius: 4,
    backgroundColor: "#6B38D4"
  },
  emptyContainer: {
    minHeight: 340,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24
  },
  emptyIcon: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderRadius: 40,
    backgroundColor: "#EFE8FF"
  },
  emptyTitle: {
    color: "#1A1A2E",
    fontFamily: "ManropeBold",
    fontSize: theme.typography.headlineSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineSm.lineHeight,
    textAlign: "center"
  },
  emptySubtext: {
    maxWidth: 280,
    color: "#494454",
    fontFamily: "BeVietnamPro",
    marginTop: 5,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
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
    justifyContent: "space-around",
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
    color: "#817B88",
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "700"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
