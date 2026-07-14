import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Award, Bell, ChevronLeft, Clock3, Dumbbell, Flame, Footprints, type LucideIcon } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type NotificationType = "workout" | "step_goal" | "streak" | "reminder" | "achievement";

type FitAINotification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  time: string;
  read: boolean;
};

const notificationIcons: Record<NotificationType, LucideIcon> = {
  workout: Dumbbell,
  step_goal: Footprints,
  streak: Flame,
  reminder: Clock3,
  achievement: Award
};

export function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const initialNotifications = useMemo<FitAINotification[]>(
    () => [
      {
        id: "1",
        type: "workout",
        title: t("notifications.samples.workoutTitle", { defaultValue: "Workout Complete" }),
        message: t("notifications.samples.workoutMessage", {
          defaultValue: "You completed Full Body Burn today. 350 calories burned."
        }),
        time: t("notifications.time.twoHoursAgo", { defaultValue: "2 hours ago" }),
        read: false
      },
      {
        id: "2",
        type: "step_goal",
        title: t("notifications.samples.stepGoalTitle", { defaultValue: "Step Goal Achieved" }),
        message: t("notifications.samples.stepGoalMessage", {
          defaultValue: "You hit 10,000 steps today. Amazing work."
        }),
        time: t("notifications.time.fourHoursAgo", { defaultValue: "4 hours ago" }),
        read: false
      },
      {
        id: "3",
        type: "streak",
        title: t("notifications.samples.streakTitle", { defaultValue: "7-Day Streak" }),
        message: t("notifications.samples.streakMessage", {
          defaultValue: "You've logged meals for 7 days straight. Keep it up."
        }),
        time: t("notifications.time.yesterday", { defaultValue: "Yesterday" }),
        read: true
      },
      {
        id: "4",
        type: "reminder",
        title: t("notifications.samples.mealReminderTitle", { defaultValue: "Time to Log Your Meal" }),
        message: t("notifications.samples.mealReminderMessage", {
          defaultValue: "Don't forget to log dinner to stay on track."
        }),
        time: t("notifications.time.yesterday", { defaultValue: "Yesterday" }),
        read: true
      },
      {
        id: "5",
        type: "achievement",
        title: t("notifications.samples.badgeTitle", { defaultValue: "Badge Earned" }),
        message: t("notifications.samples.badgeMessage", {
          defaultValue: "You earned the Early Bird badge for logging before 8 AM."
        }),
        time: t("notifications.time.twoDaysAgo", { defaultValue: "2 days ago" }),
        read: true
      }
    ],
    [t]
  );
  const [notifications, setNotifications] = useState(initialNotifications);
  const hasUnread = notifications.some((notification) => !notification.read);

  function markAsRead(id: string) {
    setNotifications((current) => current.map((notification) => (notification.id === id ? { ...notification, read: true } : notification)));
  }

  function markAllAsRead() {
    setNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <ChevronLeft color="#cebdff" size={26} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("notifications.title", { defaultValue: "Notifications" })}</Text>
        {hasUnread ? (
          <Pressable accessibilityRole="button" onPress={markAllAsRead} style={({ pressed }) => [styles.markAllButton, pressed && styles.pressed]}>
            <Text style={styles.markAllText}>{t("notifications.markAllRead", { defaultValue: "Mark All Read" })}</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Bell color="#cebdff" size={34} />
            </View>
            <Text style={styles.emptyTitle}>{t("notifications.emptyTitle", { defaultValue: "No notifications yet" })}</Text>
            <Text style={styles.emptySubtext}>{t("notifications.emptySubtitle", { defaultValue: "We'll notify you when something important happens." })}</Text>
          </View>
        ) : (
          notifications.map((notification) => <NotificationCard key={notification.id} notification={notification} onPress={() => markAsRead(notification.id)} />)
        )}
      </ScrollView>
    </AppScreen>
  );
}

function NotificationCard({ notification, onPress }: { notification: FitAINotification; onPress: () => void }) {
  const Icon = notificationIcons[notification.type] ?? Bell;

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !notification.read }} onPress={onPress} style={({ pressed }) => [styles.notificationCard, !notification.read && styles.notificationCardUnread, pressed && styles.pressed]}>
      <View style={[styles.notificationIcon, !notification.read && styles.notificationIconUnread]}>
        <Icon color={!notification.read ? "#ffffff" : "#cebdff"} size={21} />
      </View>
      <View style={styles.notificationInfo}>
        <Text style={styles.notificationTitle}>{notification.title}</Text>
        <Text style={styles.notificationMessage}>{notification.message}</Text>
        <Text style={styles.notificationTime}>{notification.time}</Text>
      </View>
      {!notification.read ? <View style={styles.unreadDot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a1a",
    paddingHorizontal: 0
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12
  },
  backButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)"
  },
  headerTitle: {
    flex: 1,
    color: "#e7e0ee",
    fontSize: theme.typography.headlineSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineSm.lineHeight
  },
  markAllButton: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.14)",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.24)"
  },
  markAllText: {
    color: "#cebdff",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  headerSpacer: {
    width: 42
  },
  scrollContent: {
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 40
  },
  notificationCard: {
    minHeight: 96,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  notificationCardUnread: {
    borderColor: "rgba(206,189,255,0.36)",
    backgroundColor: "rgba(108,60,225,0.1)"
  },
  notificationIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)"
  },
  notificationIconUnread: {
    backgroundColor: "#6c3ce1",
    borderColor: "rgba(206,189,255,0.4)"
  },
  notificationInfo: {
    flex: 1,
    minWidth: 0
  },
  notificationTitle: {
    color: "#e7e0ee",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  notificationMessage: {
    marginTop: 2,
    color: "rgba(231,224,238,0.62)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  notificationTime: {
    marginTop: 6,
    color: "rgba(203,195,215,0.44)",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#cebdff"
  },
  emptyContainer: {
    minHeight: 320,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24
  },
  emptyIcon: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 36,
    backgroundColor: "rgba(108,60,225,0.14)",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.24)",
    marginBottom: 16
  },
  emptyTitle: {
    color: "rgba(231,224,238,0.74)",
    fontSize: theme.typography.headlineSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineSm.lineHeight,
    textAlign: "center"
  },
  emptySubtext: {
    marginTop: 6,
    color: "rgba(203,195,215,0.56)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
