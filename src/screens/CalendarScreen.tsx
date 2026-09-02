import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, Droplets, Dumbbell, Flame, Footprints, HeartPulse, Maximize2, Minimize2, Pencil, Plus, Trash2, Utensils, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated as RNAnimated, Easing, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { useTranslation } from "react-i18next";
import Reanimated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { AppScreen, PrimaryButton, SecondaryButton } from "../components";
import { clearSyncedCalendarEvents, getCalendarSyncStatus, syncActivityToDeviceCalendar, type CalendarSyncStatus } from "../data/calendarSync";
import { useAuth } from "../data/auth";
import { loadFoodLogsInRange, type FoodLog } from "../data/foodLogsRepository";
import { loadWorkoutsInRange, type WorkoutLog } from "../data/workoutsRepository";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { buildLocalizedWeekdayLabels, formatDurationMinutes, formatLocalizedCompactNumber, formatLocalizedDate, formatLocalizedNumber, formatLocalizedTime } from "../utils/localeFormat";

type CalendarEventType = "workout" | "meal" | "reminder" | "recovery" | "appointment";

type CalendarEventRow = {
  id: string;
  user_id: string;
  title: string;
  description?: string | null;
  notes?: string | null;
  type?: string | null;
  event_type?: string | null;
  scheduled_date: string;
  start_time?: string | null;
  starts_at?: string | null;
  created_at?: string | null;
};

type DraftCalendarEvent = {
  title: string;
  type: CalendarEventType;
  time: string;
  notes: string;
  scheduledDate: string;
};

const calendarLight = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.86)",
  primary: "#1A1A2E",
  primaryLight: "#494454",
  accent: "#6B38D4",
  purple: "#A855F7",
  teal: "#006A61",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  border: "rgba(255,255,255,0.72)",
  textSecondary: "#494454",
  textMuted: "#8B8494"
};

const eventTypes: Record<CalendarEventType, { labelKey: string; fallback: string; color: string; icon: typeof Dumbbell; background: string }> = {
  workout: { labelKey: "calendar.workout", fallback: "Workout", color: calendarLight.purple, icon: Dumbbell, background: "rgba(139,92,246,0.1)" },
  meal: { labelKey: "calendar.meal", fallback: "Meal", color: calendarLight.accent, icon: Utensils, background: "rgba(107,56,212,0.1)" },
  reminder: { labelKey: "calendar.reminder", fallback: "Reminder", color: calendarLight.warning, icon: Droplets, background: "rgba(245,158,11,0.12)" },
  recovery: { labelKey: "calendar.recovery", fallback: "Recovery", color: calendarLight.success, icon: HeartPulse, background: "rgba(16,185,129,0.12)" },
  appointment: { labelKey: "calendar.appointment", fallback: "Appointment", color: calendarLight.primaryLight, icon: CalendarDays, background: "rgba(26,26,46,0.08)" }
};
const defaultDraft: DraftCalendarEvent = { title: "", type: "workout", time: "08:00", notes: "", scheduledDate: "" };

export function CalendarScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { height: windowHeight } = useWindowDimensions();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const today = useMemo(() => new Date(), []);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(today));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(today));
  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [localEvents, setLocalEvents] = useState<CalendarEventRow[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string>();
  const [draft, setDraft] = useState<DraftCalendarEvent>(defaultDraft);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [eventTypePickerOpen, setEventTypePickerOpen] = useState(false);
  const [eventDrawerExpanded, setEventDrawerExpanded] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [eventDatePickerOpen, setEventDatePickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState<CalendarSyncStatus>();
  const [deviceCalendarSyncEnabled, setDeviceCalendarSyncEnabled] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>();
  const floatAnimation = useMemo(() => new RNAnimated.Value(0), []);
  const modalScrollRef = useRef<ScrollView>(null);

  const monthRange = useMemo(() => getMonthRange(visibleMonth), [visibleMonth]);
  const monthDays = useMemo(() => buildMonthCells(visibleMonth), [visibleMonth]);
  const allEvents = useMemo(() => mergeCalendarEvents(events, localEvents), [events, localEvents]);
  const selectedDayEvents = useMemo(() => getEventsForDate(allEvents, selectedDate), [allEvents, selectedDate]);
  const calendarDots = useMemo(() => buildEventDots(allEvents, foodLogs, workouts), [allEvents, foodLogs, workouts]);
  const weekLabels = useMemo(() => buildLocalizedWeekdayLabels(i18n.language), [i18n.language]);
  const stats = useMemo(() => {
    const calories = foodLogs.reduce((total, log) => total + log.calories, 0);
    const workoutMinutes = workouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

    return {
      workouts: workouts.length ? formatLocalizedNumber(workouts.length, i18n.language) : "3",
      steps: workoutMinutes ? formatDurationMinutes(Math.round(workoutMinutes / Math.max(workouts.length, 1)), t, i18n.language) : "7.8k",
      calories: calories ? formatLocalizedCompactNumber(calories, i18n.language) : "1.8k"
    };
  }, [foodLogs, i18n.language, t, workouts]);
  const eventDateOptions = useMemo(() => {
    const base = parseDateKey(draft.scheduledDate || selectedDate);
    return [-2, -1, 0, 1, 2].map((offset) => {
      const date = new Date(base);
      date.setDate(base.getDate() + offset);
      return { key: toDateKey(date), date };
    });
  }, [draft.scheduledDate, selectedDate]);
  const modalHeightStyle = useMemo(() => {
    const expanded = eventDrawerExpanded || keyboardVisible;
    const height = Math.max(expanded ? 420 : 360, windowHeight * (expanded ? 0.96 : 0.8) - (expanded ? 15 : 10));
    return { height, maxHeight: height };
  }, [eventDrawerExpanded, keyboardVisible, windowHeight]);
  const floatingCardStyle = useMemo(
    () => ({
      transform: [
        {
          translateY: floatAnimation.interpolate({
            inputRange: [0, 1],
            outputRange: [0, -4]
          })
        }
      ]
    }),
    [floatAnimation]
  );

  useEffect(() => {
    const animation = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(floatAnimation, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        RNAnimated.timing(floatAnimation, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );
    animation.start();

    return () => {
      animation.stop();
    };
  }, [floatAnimation]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
      setEventDrawerExpanded(true);
      setTimeout(() => modalScrollRef.current?.scrollToEnd({ animated: true }), 160);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const revealModalField = useCallback((scrollToEnd = false) => {
    setEventDrawerExpanded(true);
    if (scrollToEnd) {
      setTimeout(() => modalScrollRef.current?.scrollToEnd({ animated: true }), 140);
    }
  }, []);

  function selectEventDate(date: Date) {
    const nextDate = toDateKey(date);
    setDraft((current) => ({ ...current, scheduledDate: nextDate }));
    setSelectedDate(nextDate);
    setVisibleMonth(startOfMonth(date));
  }

  function handleEventDateChange(_: DateTimePickerEvent, date?: Date) {
    setEventDatePickerOpen(false);
    if (date) {
      selectEventDate(date);
    }
  }

  async function handleDeviceCalendarToggle(enabled: boolean) {
    setDeviceCalendarSyncEnabled(enabled);
    setSyncingCalendar(true);
    try {
      const nextStatus = enabled
        ? await syncActivityToDeviceCalendar({ foodLogs, workouts, plannedEvents: allEvents })
        : await clearSyncedCalendarEvents();
      setCalendarSyncStatus(nextStatus);
      if (enabled && nextStatus.permissionStatus !== "granted") {
        setDeviceCalendarSyncEnabled(false);
      }
    } finally {
      setSyncingCalendar(false);
    }
  }

  const loadCalendar = useCallback(async (mode: "initial" | "refresh" | "background" = "background") => {
    if (mode === "initial") {
      setLoading(true);
    }
    if (mode === "refresh") {
      setRefreshing(true);
    }

    if (!user || !isConfigured || !supabase) {
      setEvents([]);
      setFoodLogs([]);
      setWorkouts([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setStatusMessage(undefined);
      const [nextEvents, nextFoods, nextWorkouts] = await Promise.all([
        loadCalendarEvents(user.id, monthRange.start, monthRange.end),
        loadFoodLogsInRange(user.id, monthRange.start, monthRange.end),
        loadWorkoutsInRange(user.id, monthRange.start, monthRange.end)
      ]);
      setEvents(nextEvents);
      setFoodLogs(nextFoods);
      setWorkouts(nextWorkouts);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : t("calendar.loadFailed", { defaultValue: "Could not load calendar." }));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isConfigured, monthRange.end, monthRange.start, t, user]);

  useEffect(() => {
    void loadCalendar("initial");
  }, [loadCalendar]);

  useEffect(() => {
    let active = true;
    void getCalendarSyncStatus().then((nextStatus) => {
      if (active) {
        setCalendarSyncStatus(nextStatus);
        setDeviceCalendarSyncEnabled(nextStatus.permissionStatus === "granted" && nextStatus.syncedEventCount > 0);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!supabase || !user) {
      return;
    }

    const calendarSupabase = supabase;
    const channel = calendarSupabase
      .channel("calendar-events-screen")
      .on("postgres_changes", { event: "*", schema: "public", table: "calendar_events", filter: `user_id=eq.${user.id}` }, () => void loadCalendar())
      .subscribe();

    return () => {
      void calendarSupabase.removeChannel(channel);
    };
  }, [loadCalendar, user]);

  function changeMonth(direction: "prev" | "next") {
    HapticService.selection();
    setVisibleMonth((current) => {
      const next = new Date(current);
      next.setMonth(current.getMonth() + (direction === "next" ? 1 : -1));
      const nextSelected = new Date(next);
      nextSelected.setDate(Math.min(Number(selectedDate.slice(-2)), getDaysInMonth(next)));
      setSelectedDate(toDateKey(nextSelected));
      return next;
    });
  }

  function openAddEvent() {
    setEditingEventId(undefined);
    setDraft(defaultDraft);
    setTimePickerOpen(false);
    setEventTypePickerOpen(false);
    setEventDatePickerOpen(false);
    setDraft({ ...defaultDraft, scheduledDate: selectedDate });
    setEventDrawerExpanded(false);
    setModalVisible(true);
  }

  function openEditEvent(event: CalendarEventRow) {
    HapticService.selection();
    setSelectedDate(event.scheduled_date);
    setEditingEventId(event.id);
    setDraft({
      title: event.title,
      type: normalizeEventType(event.type ?? event.event_type),
      time: getRawEventTime(event),
      notes: event.notes ?? event.description ?? "",
      scheduledDate: event.scheduled_date
    });
    setTimePickerOpen(false);
    setEventTypePickerOpen(false);
    setEventDatePickerOpen(false);
    setEventDrawerExpanded(false);
    setModalVisible(true);
  }

  function closeEventModal() {
    setModalVisible(false);
    setTimePickerOpen(false);
    setEventTypePickerOpen(false);
    setEventDatePickerOpen(false);
    setEventDrawerExpanded(false);
    setEditingEventId(undefined);
    setDraft(defaultDraft);
  }

  async function saveEvent() {
    if (!draft.title.trim()) {
      Alert.alert(t("calendar.addEvent"), t("calendar.enterEventTitle", { defaultValue: "Please enter an event title." }));
      return;
    }

    const normalizedTime = normalizeTime(draft.time);
    if (!normalizedTime) {
      Alert.alert(t("calendar.addEvent"), t("calendar.enterEventTime", { defaultValue: "Enter time as HH:mm, for example 08:00." }));
      return;
    }

    const scheduledDate = draft.scheduledDate || selectedDate;
    const startsAt = new Date(`${scheduledDate}T${normalizedTime}:00`);
    const eventType = draft.type;
    const eventPayload = {
      title: draft.title.trim(),
      description: draft.notes.trim() || null,
      notes: draft.notes.trim() || null,
      type: eventType,
      event_type: eventType,
      scheduled_date: scheduledDate,
      start_time: normalizedTime,
      starts_at: startsAt.toISOString(),
      metadata: { source: "fitai_calendar_screen" }
    };

    // Preview mode still supports planning: keep events locally visible on the
    // selected calendar day until backend sync is enabled.
    if (!user || !supabase) {
      const localEvent: CalendarEventRow = {
        id: editingEventId ?? `local-${Date.now()}`,
        user_id: user?.id ?? "local",
        ...eventPayload,
        created_at: new Date().toISOString()
      };
      setLocalEvents((current) => editingEventId ? current.map((event) => event.id === editingEventId ? localEvent : event) : [...current, localEvent]);
      setSelectedDate(scheduledDate);
      const [year, month] = scheduledDate.split("-").map(Number);
      setVisibleMonth(new Date(year, month - 1, 1));
      HapticService.success();
      closeEventModal();
      return;
    }

    setSubmitting(true);
    try {
      const { error } = editingEventId
        ? await supabase.from("calendar_events").update(eventPayload).eq("id", editingEventId).eq("user_id", user.id)
        : await supabase.from("calendar_events").insert({
          user_id: user.id,
          ...eventPayload
        });

      if (error) {
        throw error;
      }

      HapticService.success();
      setSelectedDate(scheduledDate);
      closeEventModal();
      await loadCalendar();
    } catch (error) {
      Alert.alert(
        editingEventId ? t("calendar.editEvent", { defaultValue: "Edit Event" }) : t("calendar.addEvent"),
        error instanceof Error ? error.message : t("calendar.addFailed", { defaultValue: "Failed to save event." })
      );
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDeleteEvent(eventId: string) {
    Alert.alert(t("calendar.deleteEvent", { defaultValue: "Delete Event" }), t("calendar.deleteConfirm", { defaultValue: "Are you sure you want to delete this event?" }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => void deleteEvent(eventId)
      }
    ]);
  }

  async function deleteEvent(eventId: string) {
    if (eventId.startsWith("local-")) {
      setLocalEvents((current) => current.filter((event) => event.id !== eventId));
      HapticService.success();
      return;
    }

    if (!user || !supabase) {
      return;
    }

    const { error } = await supabase.from("calendar_events").delete().eq("id", eventId).eq("user_id", user.id);
    if (error) {
      Alert.alert(t("calendar.deleteEvent", { defaultValue: "Delete Event" }), error.message);
      return;
    }

    HapticService.success();
    await loadCalendar();
  }

  async function handleCalendarSync() {
    setSyncingCalendar(true);
    const nextStatus = await syncActivityToDeviceCalendar({ foodLogs, workouts, plannedEvents: allEvents });
    setCalendarSyncStatus(nextStatus);
    setSyncingCalendar(false);
  }

  async function handleClearCalendarSync() {
    setSyncingCalendar(true);
    const nextStatus = await clearSyncedCalendarEvents();
    setCalendarSyncStatus(nextStatus);
    setSyncingCalendar(false);
  }

  if (!fontsLoaded || (loading && !refreshing)) {
    return (
      <AppScreen contentStyle={styles.loadingScreen}>
        <ActivityIndicator color={calendarLight.accent} size="large" />
        <Text style={styles.loadingText}>{t("common.loading")}</Text>
      </AppScreen>
    );
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadCalendar("refresh")} tintColor={calendarLight.accent} />}
      >
        <Reanimated.View entering={FadeInDown.duration(420)} style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <ChevronLeft color={calendarLight.textSecondary} size={23} strokeWidth={2.6} />
            </Pressable>
            <Text style={styles.headerTitle}>{t("calendar.title")}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <Bell color={calendarLight.textSecondary} size={19} strokeWidth={2.5} />
            </Pressable>
          </View>
        </Reanimated.View>

        {!user ? (
          <Reanimated.View entering={FadeInUp.delay(60).duration(420)} style={styles.noticeCard}>
            <Text style={styles.noticeText}>{t("calendar.signInNotice", { defaultValue: "Sign in to see saved events and add new calendar plans." })}</Text>
          </Reanimated.View>
        ) : null}
        {statusMessage ? <Text style={styles.errorText}>{statusMessage}</Text> : null}

        <Reanimated.View entering={FadeInUp.delay(80).duration(460)}>
        <RNAnimated.View style={[styles.statsRow, floatingCardStyle]}>
          <StatCard icon={Dumbbell} tone="blue" label={t("calendar.workouts")} value={`${stats.workouts}`} note={t("calendar.thisMonth")} />
          <StatCard icon={Footprints} tone="green" label={t("calendar.avgSteps")} value={stats.steps} note={t("calendar.perWorkout")} />
          <StatCard icon={Flame} tone="purple" label={t("calendar.calories")} value={stats.calories} note={t("calendar.loggedFood")} />
        </RNAnimated.View>
        </Reanimated.View>

        <Reanimated.View entering={FadeInUp.delay(160).duration(500)}>
        <RNAnimated.View style={[styles.calendarCard, floatingCardStyle]}>
          <View style={styles.calendarHeader}>
            <Text style={styles.calendarTitle}>{formatMonthTitle(visibleMonth, i18n.language)}</Text>
            <View style={styles.calendarNav}>
              <Pressable accessibilityRole="button" onPress={() => changeMonth("prev")} style={({ pressed }) => [styles.calendarNavButton, pressed && styles.pressed]}>
                <ChevronLeft color={calendarLight.textSecondary} size={19} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => changeMonth("next")} style={({ pressed }) => [styles.calendarNavButton, pressed && styles.pressed]}>
                <ChevronRight color={calendarLight.textSecondary} size={19} />
              </Pressable>
            </View>
          </View>

          <View style={styles.weekDays}>
            {weekLabels.map((day, index) => (
              <Text key={`${day}-${index}`} style={styles.weekDayText}>{day}</Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {monthDays.map((day, index) => (
              <CalendarDayCell
                key={day?.key ?? `empty-${index}`}
                day={day}
                selected={day?.key === selectedDate}
                today={day?.key === toDateKey(today)}
                dots={day ? calendarDots.get(day.key) ?? [] : []}
                language={i18n.language}
                onPress={() => {
                  if (day) {
                    HapticService.selection();
                    setSelectedDate(day.key);
                  }
                }}
              />
            ))}
          </View>
        </RNAnimated.View>
        </Reanimated.View>

        <Reanimated.View entering={FadeInUp.delay(240).duration(500)} style={styles.dayDetailContainer}>
          <View style={styles.dayDetailHeader}>
            <View>
              <Text style={styles.dayDetailDate}>{formatSelectedDate(selectedDate, i18n.language)}</Text>
              <Text style={styles.dayDetailLabel}>
                {selectedDayEvents.length
                  ? t("calendar.activitiesPlanned", { count: selectedDayEvents.length, defaultValue: `You have ${selectedDayEvents.length} activities planned` })
                  : t("calendar.noActivitiesPlanned", { defaultValue: "No activities planned" })}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={openAddEvent} style={({ pressed }) => [styles.addEventButton, pressed && styles.pressed]}>
              <Plus color={calendarLight.accent} size={16} strokeWidth={2.8} />
              <Text style={styles.addEventText}>{t("calendar.addEvent")}</Text>
            </Pressable>
          </View>

          <View style={styles.eventsList}>
            {selectedDayEvents.length ? (
              selectedDayEvents.map((event) => (
                <EventCard key={event.id} event={event} onEdit={() => openEditEvent(event)} onDelete={() => confirmDeleteEvent(event.id)} />
              ))
            ) : (
              <View style={styles.noEventsCard}>
                <Text style={styles.noEventsTitle}>{t("calendar.noEvents", { defaultValue: "No events for this day" })}</Text>
                <Text style={styles.noEventsSubtext}>{t("calendar.noEventsSub", { defaultValue: "Tap Add Event to schedule a workout, meal, or reminder." })}</Text>
              </View>
            )}
          </View>
        </Reanimated.View>

        <Reanimated.View entering={FadeInUp.delay(320).duration(500)} style={styles.syncCard}>
          <CalendarDays color={calendarSyncStatus?.supported ? calendarLight.accent : calendarLight.textMuted} size={22} strokeWidth={2.4} />
          <View style={styles.syncCopy}>
            <Text style={styles.syncTitle}>{calendarSyncStatus?.supported ? t("calendar.deviceCalendarSync", { defaultValue: "Device Calendar Sync" }) : t("settings.browserPreviewMode")}</Text>
            <Text style={styles.syncText}>{calendarSyncStatus?.message ?? t("calendar.checkingSupport", { defaultValue: "Checking calendar support..." })}</Text>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel={t("calendar.deviceCalendarSync", { defaultValue: "Device Calendar Sync" })}
            accessibilityState={{ checked: deviceCalendarSyncEnabled, disabled: !calendarSyncStatus?.supported || syncingCalendar }}
            value={deviceCalendarSyncEnabled}
            onValueChange={handleDeviceCalendarToggle}
            disabled={!calendarSyncStatus?.supported || syncingCalendar}
            trackColor={{ false: "rgba(139,132,148,0.24)", true: "rgba(52,211,153,0.55)" }}
            thumbColor={deviceCalendarSyncEnabled ? calendarLight.success : "#FFFFFF"}
          />
        </Reanimated.View>

        <View style={styles.syncActions}>
          <PrimaryButton disabled={!calendarSyncStatus?.supported || syncingCalendar || foodLogs.length + workouts.length + allEvents.length === 0} onPress={handleCalendarSync}>
            {syncingCalendar ? t("common.syncing") : t("calendar.syncActivity", { count: formatLocalizedNumber(foodLogs.length + workouts.length, i18n.language) })}
          </PrimaryButton>
          <SecondaryButton disabled={!calendarSyncStatus?.supported || syncingCalendar} onPress={handleClearCalendarSync}>
            {t("calendar.removeSyncedEvents")}
          </SecondaryButton>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <Pressable accessibilityRole="button" accessibilityLabel={t("calendar.addEvent")} onPress={openAddEvent} style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
        <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabGradient}>
          <Plus color="#FFFFFF" size={23} strokeWidth={2.8} />
        </LinearGradient>
      </Pressable>

      <Modal transparent visible={modalVisible} animationType="slide" onRequestClose={closeEventModal}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={closeEventModal} style={styles.modalOverlay}>
          <BlurView intensity={30} tint="light" style={styles.modalBackdrop}>
            <KeyboardAvoidingView
              style={styles.modalKeyboardShell}
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}
            >
            <Pressable onPress={(event) => event.stopPropagation()} style={[styles.modalContainer, (eventDrawerExpanded || keyboardVisible) && styles.modalContainerExpanded, modalHeightStyle]}>
              <View style={styles.modalHandle} />
              <View style={styles.modalTitleRow}>
                <Text style={styles.modalTitle}>{editingEventId ? t("calendar.editEvent", { defaultValue: "Edit Event" }) : t("calendar.addEvent")}</Text>
                <View style={styles.modalHeaderActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={eventDrawerExpanded ? t("common.collapse", { defaultValue: "Collapse" }) : t("common.expand", { defaultValue: "Expand" })}
                    onPress={() => setEventDrawerExpanded((expanded) => !expanded)}
                    style={({ pressed }) => [styles.modalIconButton, pressed && styles.pressed]}
                  >
                    {eventDrawerExpanded ? <Minimize2 color="#6B38D4" size={20} strokeWidth={2.6} /> : <Maximize2 color="#6B38D4" size={20} strokeWidth={2.6} />}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("common.close", { defaultValue: "Close" })}
                    onPress={closeEventModal}
                    style={({ pressed }) => [styles.modalCloseButton, pressed && styles.pressed]}
                  >
                    <X color={calendarLight.primary} size={19} strokeWidth={2.7} />
                  </Pressable>
                </View>
              </View>

              <ScrollView ref={modalScrollRef} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.modalScrollContent}>
                <View style={styles.modalField}>
                  <View style={styles.modalDateHeader}>
                    <Text style={styles.modalLabel}>{t("calendar.eventDate", { defaultValue: "Event date" })}</Text>
                    <Pressable accessibilityRole="button" onPress={() => setEventDatePickerOpen((open) => !open)} style={({ pressed }) => [styles.chooseDateButton, pressed && styles.pressed]}>
                      <CalendarDays color={calendarLight.accent} size={15} strokeWidth={2.4} />
                      <Text style={styles.chooseDateText}>{t("calendar.chooseDate", { defaultValue: "Choose date" })}</Text>
                    </Pressable>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eventDateRail}>
                    {eventDateOptions.map(({ key, date }) => {
                      const active = key === (draft.scheduledDate || selectedDate);
                      return (
                        <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => selectEventDate(date)} style={({ pressed }) => [styles.eventDateChip, active && styles.eventDateChipActive, pressed && styles.pressed]}>
                          <Text style={[styles.eventDateWeekday, active && styles.eventDateTextActive]}>{formatLocalizedDate(date, i18n.language, { weekday: "short" })}</Text>
                          <Text style={[styles.eventDateNumber, active && styles.eventDateTextActive]}>{formatLocalizedDate(date, i18n.language, { day: "numeric" })}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <View style={styles.selectedDatePreview}>
                    <CalendarDays color={calendarLight.accent} size={16} strokeWidth={2.3} />
                    <Text style={styles.selectedDateText}>{formatSelectedDate(draft.scheduledDate || selectedDate, i18n.language)}</Text>
                  </View>
                  {eventDatePickerOpen ? (
                    <DateTimePicker value={parseDateKey(draft.scheduledDate || selectedDate)} mode="date" display={Platform.OS === "ios" ? "spinner" : "calendar"} onChange={handleEventDateChange} />
                  ) : null}
                </View>

                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>{t("calendar.eventTitle")}</Text>
                  <TextInput
                    value={draft.title}
                    onChangeText={(title) => setDraft((current) => ({ ...current, title }))}
                    onFocus={() => revealModalField(false)}
                    placeholder={t("calendar.enterEventTitle")}
                    placeholderTextColor={calendarLight.textMuted}
                    style={styles.modalInput}
                  />
                </View>

                <View style={styles.modalRow}>
                  <View style={styles.modalHalfField}>
                    <Text style={styles.modalLabel}>{t("calendar.eventTime")}</Text>
                    <Pressable accessibilityRole="button" onPress={() => setTimePickerOpen((open) => !open)} style={({ pressed }) => [styles.timeFieldButton, pressed && styles.pressed]}>
                      <Text style={[styles.timeFieldText, !draft.time && styles.timeFieldPlaceholder]}>{formatDisplayTime(draft.time)}</Text>
                      <Clock3 color={calendarLight.primary} size={19} strokeWidth={2.4} />
                    </Pressable>
                  </View>

                  <View style={styles.modalHalfField}>
                    <Text style={styles.modalLabel}>{t("calendar.eventType")}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: eventTypePickerOpen }}
                      onPress={() => setEventTypePickerOpen((open) => !open)}
                      style={({ pressed }) => [styles.categoryField, eventTypePickerOpen && styles.categoryFieldActive, pressed && styles.pressed]}
                    >
                      <Text style={styles.categoryFieldText}>{getEventTypeLabel(t, draft.type)}</Text>
                      <ChevronDown color={calendarLight.textSecondary} size={20} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                </View>

                {timePickerOpen ? <TimePicker selectedTime={draft.time} onSelectTime={(time) => setDraft((current) => ({ ...current, time }))} /> : null}

                {eventTypePickerOpen ? <View style={styles.modalTypeContainer}>
                  {(Object.keys(eventTypes) as CalendarEventType[]).map((type) => {
                    const Icon = eventTypes[type].icon;
                    const active = draft.type === type;
                    return (
                      <Pressable
                        key={type}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setDraft((current) => ({ ...current, type }));
                          setEventTypePickerOpen(false);
                        }}
                        style={({ pressed }) => [styles.modalTypeButton, active && styles.modalTypeButtonActive, pressed && styles.pressed]}
                      >
                        <Icon color={active ? calendarLight.accent : calendarLight.textSecondary} size={16} />
                        <Text style={[styles.modalTypeText, active && styles.modalTypeTextActive]}>{getEventTypeLabel(t, type)}</Text>
                      </Pressable>
                    );
                  })}
                </View> : null}

                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>{t("calendar.eventNotes")}</Text>
                  <TextInput
                    multiline
                    value={draft.notes}
                    onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
                    onFocus={() => revealModalField(true)}
                    placeholder={t("calendar.addNotes")}
                    placeholderTextColor={calendarLight.textMuted}
                    style={[styles.modalInput, styles.modalInputMultiline]}
                  />
                </View>

                <View style={styles.modalActions}>
                  <Pressable accessibilityRole="button" onPress={closeEventModal} style={({ pressed }) => [styles.modalButton, styles.modalButtonCancel, pressed && styles.pressed]}>
                    <Text style={styles.modalCancelText}>{t("common.cancel")}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={submitting} onPress={saveEvent} style={({ pressed }) => [styles.modalButton, styles.modalButtonSave, submitting && styles.disabled, pressed && styles.pressed]}>
                    <LinearGradient colors={["#6B38D4", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.modalButtonGradient}>
                      <Text style={styles.modalSaveText}>{submitting ? t("common.loading") : t("calendar.saveEvent")}</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </ScrollView>
            </Pressable>
            </KeyboardAvoidingView>
          </BlurView>
        </Pressable>
      </Modal>
    </AppScreen>
  );
}

function StatCard({ icon: Icon, tone, label, value, note }: { icon: typeof Dumbbell; tone: "blue" | "green" | "purple"; label: string; value: string; note: string }) {
  const color = tone === "green" ? calendarLight.success : tone === "purple" ? calendarLight.purple : calendarLight.accent;

  return (
    <View style={styles.statCard}>
      <Icon color={color} size={23} strokeWidth={2.4} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statChange}>{note}</Text>
    </View>
  );
}

function TimePicker({ selectedTime, onSelectTime }: { selectedTime: string; onSelectTime: (time: string) => void }) {
  const [selectedHour24 = "08", selectedMinute = "00"] = selectedTime.split(":");
  const parsedHour = Number.parseInt(selectedHour24, 10);
  const selectedPeriod = parsedHour >= 12 ? "PM" : "AM";
  const selectedHour12 = String(parsedHour % 12 || 12).padStart(2, "0");
  const hours = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
  const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
  const periods = ["AM", "PM"] as const;

  function updateTime(nextHour12: string, nextMinute: string, nextPeriod: "AM" | "PM") {
    const hourNumber = Number.parseInt(nextHour12, 10);
    const hour24 = nextPeriod === "PM" ? (hourNumber === 12 ? 12 : hourNumber + 12) : hourNumber === 12 ? 0 : hourNumber;
    onSelectTime(`${String(hour24).padStart(2, "0")}:${nextMinute}`);
  }

  return (
    <View style={styles.timePickerContainer}>
      <View style={styles.timePickerColumn}>
        <ScrollView showsVerticalScrollIndicator={false} snapToInterval={40} decelerationRate="fast" contentContainerStyle={styles.timePickerColumnContent}>
          {hours.map((hour) => {
            const active = selectedHour12 === hour;
            return (
              <Pressable key={hour} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => updateTime(hour, selectedMinute, selectedPeriod)} style={({ pressed }) => [styles.timePickerItem, active && styles.timePickerItemActive, pressed && styles.pressed]}>
                <Text style={[styles.timePickerText, active && styles.timePickerTextActive]}>{hour}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <Text style={styles.timePickerColon}>:</Text>
      <View style={styles.timePickerColumn}>
        <ScrollView showsVerticalScrollIndicator={false} snapToInterval={40} decelerationRate="fast" contentContainerStyle={styles.timePickerColumnContent}>
          {minutes.map((minute) => {
            const active = selectedMinute === minute;
            return (
              <Pressable key={minute} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => updateTime(selectedHour12, minute, selectedPeriod)} style={({ pressed }) => [styles.timePickerItem, active && styles.timePickerItemActive, pressed && styles.pressed]}>
                <Text style={[styles.timePickerText, active && styles.timePickerTextActive]}>{minute}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={styles.periodPickerColumn}>
        {periods.map((period) => {
          const active = selectedPeriod === period;
          return (
            <Pressable key={period} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => updateTime(selectedHour12, selectedMinute, period)} style={({ pressed }) => [styles.periodPickerItem, active && styles.periodPickerItemActive, pressed && styles.pressed]}>
              <Text style={[styles.periodPickerText, active && styles.periodPickerTextActive]}>{period}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function CalendarDayCell({
  day,
  selected,
  today,
  dots,
  language,
  onPress
}: {
  day?: { day: number; key: string };
  selected: boolean;
  today: boolean;
  dots: string[];
  language: string;
  onPress: () => void;
}) {
  if (!day) {
    return <View style={styles.dayCell} />;
  }

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.dayCell, pressed && styles.pressed]}>
      <View style={[styles.dayCellInner, selected && styles.dayCellSelected, today && !selected && styles.dayCellToday]}>
        <Text style={[styles.dayText, selected && styles.dayTextSelected, today && !selected && styles.dayTextToday]}>{formatLocalizedNumber(day.day, language)}</Text>
        {dots.length ? (
          <View style={styles.dayDots}>
            {dots.slice(0, 3).map((color, index) => (
              <View key={`${color}-${index}`} style={[styles.dayDot, { backgroundColor: color }]} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function EventCard({ event, onEdit, onDelete }: { event: CalendarEventRow; onEdit: () => void; onDelete: () => void }) {
  const { t, i18n } = useTranslation();
  const eventType = normalizeEventType(event.type ?? event.event_type);
  const typeInfo = eventTypes[eventType];
  const Icon = typeInfo.icon;

  const rightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable accessibilityRole="button" onPress={onEdit} style={[styles.swipeAction, styles.swipeEdit]}>
        <Pencil color="#ffffff" size={15} />
        <Text style={styles.swipeActionText}>{t("common.edit", { defaultValue: "Edit" })}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onDelete} style={[styles.swipeAction, styles.swipeDelete]}>
        <Trash2 color="#ffffff" size={15} />
        <Text style={styles.swipeActionText}>{t("common.delete")}</Text>
      </Pressable>
    </View>
  );

  return (
    <Swipeable renderRightActions={rightActions} overshootRight={false}>
      <View style={styles.eventCard}>
        <View style={[styles.eventIcon, { backgroundColor: typeInfo.background }]}>
          <Icon color={typeInfo.color} size={21} strokeWidth={2.4} />
        </View>
        <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed }) => [styles.eventInfo, pressed && styles.pressed]}>
          <Text style={styles.eventTitle}>{event.title}</Text>
          <Text style={styles.eventDetails}>{formatEventTime(event, i18n.language)} - {getEventTypeLabel(t, eventType)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onDelete} style={({ pressed }) => [styles.eventDelete, pressed && styles.pressed]}>
          <Trash2 color={calendarLight.textMuted} size={17} />
        </Pressable>
      </View>
    </Swipeable>
  );
}

async function loadCalendarEvents(userId: string, start: Date, end: Date) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .select("id,user_id,title,description,notes,type,event_type,scheduled_date,start_time,starts_at,created_at")
    .eq("user_id", userId)
    .gte("scheduled_date", toDateKey(start))
    .lt("scheduled_date", toDateKey(end))
    .order("scheduled_date", { ascending: true })
    .returns<CalendarEventRow[]>();

  if (error) {
    throw error;
  }

  return data ?? [];
}

function buildMonthCells(month: Date) {
  const daysInMonth = getDaysInMonth(month);
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const cells: Array<{ day: number; key: string } | undefined> = Array.from({ length: firstDay }, () => undefined);

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, key: toDateKey(new Date(month.getFullYear(), month.getMonth(), day)) });
  }

  while (cells.length % 7 !== 0) {
    cells.push(undefined);
  }

  return cells;
}

function buildEventDots(events: CalendarEventRow[], foodLogs: FoodLog[], workouts: WorkoutLog[]) {
  const map = new Map<string, string[]>();
  events.forEach((event) => {
    const type = normalizeEventType(event.type ?? event.event_type);
    appendDot(map, event.scheduled_date, eventTypes[type].color);
  });
  foodLogs.forEach((food) => appendDot(map, toDateKey(new Date(food.loggedAt)), eventTypes.meal.color));
  workouts.forEach((workout) => appendDot(map, toDateKey(new Date(workout.completedAt)), eventTypes.workout.color));
  return map;
}

function appendDot(map: Map<string, string[]>, key: string, color: string) {
  const current = map.get(key) ?? [];
  if (current.length < 3) {
    current.push(color);
  }
  map.set(key, current);
}

function getEventsForDate(events: CalendarEventRow[], dateKey: string) {
  return events.filter((event) => event.scheduled_date === dateKey);
}

function mergeCalendarEvents(remoteEvents: CalendarEventRow[], localEvents: CalendarEventRow[]) {
  const remoteIds = new Set(remoteEvents.map((event) => event.id));
  return [...remoteEvents, ...localEvents.filter((event) => !remoteIds.has(event.id))];
}

function getMonthRange(month: Date) {
  const start = startOfMonth(month);
  const end = new Date(start);
  end.setMonth(start.getMonth() + 1);
  return { start, end };
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function getDaysInMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function toDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function parseDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const fallback = new Date();
  return new Date(year || fallback.getFullYear(), (month || fallback.getMonth() + 1) - 1, day || fallback.getDate());
}

function formatMonthTitle(date: Date, language: string) {
  return formatLocalizedDate(date, language, { month: "long", year: "numeric" });
}

function formatSelectedDate(dateKey: string, language: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return formatLocalizedDate(new Date(year, month - 1, day), language, { month: "long", day: "numeric", year: "numeric" });
}

function formatEventTime(event: CalendarEventRow, language: string) {
  if (event.starts_at) {
    return formatLocalizedTime(new Date(event.starts_at), language, { hour: "numeric", minute: "2-digit" });
  }

  const rawTime = event.start_time ?? (event.starts_at ? new Date(event.starts_at).toTimeString().slice(0, 5) : "08:00");
  const [hour = 8, minute = 0] = rawTime.slice(0, 5).split(":").map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return formatLocalizedTime(date, language, { hour: "numeric", minute: "2-digit" });
}

function getRawEventTime(event: CalendarEventRow) {
  if (event.start_time) {
    return event.start_time.slice(0, 5);
  }

  if (event.starts_at) {
    const date = new Date(event.starts_at);
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  return "08:00";
}

function formatDisplayTime(value: string) {
  const normalized = normalizeTime(value);
  if (!normalized) {
    return "--:-- --";
  }

  const [hourValue, minute = "00"] = normalized.split(":");
  const hour = Number.parseInt(hourValue, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minute} ${period}`;
}

function normalizeTime(value: string) {
  const trimmed = value.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  return match ? trimmed : undefined;
}

function normalizeEventType(value?: string | null): CalendarEventType {
  if (value === "meal" || value === "meal_plan") return "meal";
  if (value === "reminder") return "reminder";
  if (value === "recovery") return "recovery";
  if (value === "appointment") return "appointment";
  return "workout";
}

function getEventTypeLabel(t: ReturnType<typeof useTranslation>["t"], type: CalendarEventType) {
  const eventType = eventTypes[type];
  return t(eventType.labelKey, { defaultValue: eventType.fallback });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 0,
    backgroundColor: calendarLight.background
  },
  loadingScreen: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: calendarLight.background
  },
  loadingText: {
    color: calendarLight.textSecondary,
    fontSize: 16,
    fontFamily: "BeVietnamProBold",
    lineHeight: 22
  },
  scrollContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 180
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
    paddingVertical: 8,
    backgroundColor: "transparent"
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.86)",
    borderWidth: 1,
    borderColor: calendarLight.border,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3
  },
  headerTitle: {
    flex: 1,
    color: calendarLight.primary,
    fontSize: 23,
    fontFamily: "ManropeExtraBold",
    lineHeight: 29
  },
  noticeCard: {
    overflow: "hidden",
    marginHorizontal: 0,
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: calendarLight.border,
    borderRadius: 20,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  noticeText: {
    color: calendarLight.textSecondary,
    fontSize: 14,
    fontFamily: "BeVietnamPro",
    lineHeight: 20
  },
  errorText: {
    marginHorizontal: 20,
    marginBottom: 12,
    color: calendarLight.danger,
    fontSize: 13,
    lineHeight: 18
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 0,
    marginBottom: 16
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    overflow: "hidden",
    minHeight: 112,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: calendarLight.border,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  statLabel: {
    color: calendarLight.textSecondary,
    marginTop: 5,
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.3,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statValue: {
    color: calendarLight.primary,
    marginTop: 2,
    fontSize: 21,
    fontFamily: "ManropeExtraBold",
    lineHeight: 26
  },
  statChange: {
    color: calendarLight.textSecondary,
    marginTop: 1,
    fontSize: 10,
    fontFamily: "BeVietnamPro",
    lineHeight: 13
  },
  calendarCard: {
    overflow: "hidden",
    marginHorizontal: 0,
    marginBottom: 16,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: calendarLight.border,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  calendarTitle: {
    color: calendarLight.primary,
    fontSize: 16,
    fontFamily: "ManropeBold",
    lineHeight: 21
  },
  calendarNav: {
    flexDirection: "row",
    gap: 8
  },
  calendarNavButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  weekDays: {
    flexDirection: "row",
    marginBottom: 8
  },
  weekDayText: {
    flex: 1,
    color: calendarLight.textSecondary,
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.3,
    lineHeight: 16,
    textAlign: "center",
    textTransform: "uppercase"
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap"
  },
  dayCell: {
    width: "14.285%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2
  },
  dayCellInner: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12
  },
  dayCellSelected: {
    backgroundColor: "rgba(107,56,212,0.1)",
    shadowColor: calendarLight.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3
  },
  dayCellToday: {
    backgroundColor: calendarLight.primary,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4
  },
  dayText: {
    color: calendarLight.textSecondary,
    fontSize: 14,
    fontFamily: "BeVietnamProBold",
    lineHeight: 18
  },
  dayTextSelected: {
    color: calendarLight.accent,
    fontSize: 14,
    fontFamily: "ManropeBold"
  },
  dayTextToday: {
    color: "#ffffff",
    fontFamily: "ManropeBold"
  },
  dayDots: {
    flexDirection: "row",
    gap: 2,
    marginTop: 3
  },
  dayDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5
  },
  dayDetailContainer: {
    paddingHorizontal: 0,
    marginBottom: 16
  },
  dayDetailHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12
  },
  dayDetailLabel: {
    color: calendarLight.textSecondary,
    marginTop: 2,
    fontSize: 13,
    fontFamily: "BeVietnamPro",
    lineHeight: 18
  },
  dayDetailDate: {
    color: calendarLight.primary,
    fontSize: 18,
    fontFamily: "ManropeBold",
    lineHeight: 24
  },
  addEventButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  addEventText: {
    color: calendarLight.accent,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  eventsList: {
    gap: 8
  },
  eventCard: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: calendarLight.border,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  eventIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderRadius: 12
  },
  eventInfo: {
    flex: 1,
    minWidth: 0
  },
  eventTitle: {
    color: calendarLight.primary,
    fontSize: 14,
    fontFamily: "ManropeBold",
    lineHeight: 19
  },
  eventDetails: {
    color: calendarLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 16
  },
  eventDelete: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  swipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
    marginLeft: 8,
    borderRadius: 12,
    overflow: "hidden"
  },
  swipeAction: {
    width: 76,
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  swipeEdit: {
    backgroundColor: calendarLight.accent
  },
  swipeDelete: {
    backgroundColor: calendarLight.danger
  },
  swipeActionText: {
    color: "#ffffff",
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    lineHeight: 14
  },
  noEventsCard: {
    alignItems: "center",
    gap: 4,
    overflow: "hidden",
    paddingVertical: 26,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: calendarLight.border,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  noEventsTitle: {
    color: calendarLight.primary,
    fontSize: 16,
    fontFamily: "ManropeBold",
    lineHeight: 22
  },
  noEventsSubtext: {
    color: calendarLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 16,
    textAlign: "center"
  },
  syncCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    overflow: "hidden",
    marginHorizontal: 0,
    marginBottom: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: calendarLight.border,
    backgroundColor: calendarLight.card,
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  syncCopy: {
    flex: 1,
    gap: 3
  },
  syncTitle: {
    color: calendarLight.primary,
    fontSize: 15,
    fontFamily: "ManropeBold",
    lineHeight: 20
  },
  syncText: {
    color: calendarLight.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamPro",
    lineHeight: 18
  },
  syncActions: {
    gap: 10,
    paddingHorizontal: 0,
    marginBottom: 16
  },
  fab: {
    position: "absolute",
    right: 24,
    bottom: 28,
    width: 48,
    height: 48,
    overflow: "hidden",
    borderRadius: 16,
    shadowColor: calendarLight.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 8
  },
  fabGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  fabPressed: {
    transform: [{ scale: 0.94 }]
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end"
  },
  modalKeyboardShell: {
    flex: 1,
    justifyContent: "flex-end"
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(26,26,46,0.24)",
    paddingHorizontal: 10
  },
  modalContainer: {
    width: "100%",
    maxWidth: 390,
    height: "80%",
    maxHeight: "80%",
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.62)",
    backgroundColor: "rgba(250,247,255,0.94)",
    shadowColor: calendarLight.primary,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.14,
    shadowRadius: 30,
    elevation: 10
  },
  modalContainerExpanded: {
    height: "96%",
    maxHeight: "96%"
  },
  modalHandle: {
    width: 44,
    height: 4,
    alignSelf: "center",
    marginBottom: 20,
    borderRadius: 999,
    backgroundColor: "rgba(26,26,46,0.18)"
  },
  modalTitle: {
    flex: 1,
    minWidth: 0,
    color: calendarLight.primary,
    fontSize: 24,
    fontFamily: "ManropeExtraBold",
    lineHeight: 30
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18
  },
  modalHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  modalIconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.18)",
    borderRadius: 20,
    backgroundColor: "rgba(238,231,255,0.84)"
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.08)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.66)"
  },
  modalScrollContent: {
    paddingBottom: 36
  },
  modalDateHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  chooseDateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(238,231,255,0.9)"
  },
  chooseDateText: {
    color: calendarLight.accent,
    fontSize: 11,
    fontFamily: "BeVietnamProBold"
  },
  eventDateRail: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 4
  },
  eventDateChip: {
    width: 58,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderWidth: 1.5,
    borderColor: "rgba(112,96,148,0.2)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.56)"
  },
  eventDateChipActive: {
    borderColor: calendarLight.accent,
    backgroundColor: calendarLight.accent,
    shadowColor: calendarLight.accent,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3
  },
  eventDateWeekday: {
    color: calendarLight.textMuted,
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase"
  },
  eventDateNumber: {
    color: calendarLight.primary,
    fontSize: 17,
    fontFamily: "ManropeExtraBold"
  },
  eventDateTextActive: {
    color: "#FFFFFF"
  },
  selectedDatePreview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(238,231,255,0.64)"
  },
  selectedDateText: {
    color: calendarLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamProBold"
  },
  modalField: {
    marginBottom: 14
  },
  modalLabel: {
    color: calendarLight.textSecondary,
    marginBottom: 7,
    paddingLeft: 6,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16
  },
  modalInput: {
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: "rgba(112,96,148,0.22)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.5)",
    color: calendarLight.primary,
    fontSize: 15,
    fontFamily: "BeVietnamPro",
    lineHeight: 20
  },
  modalInputMultiline: {
    minHeight: 62,
    textAlignVertical: "top"
  },
  modalRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12
  },
  modalHalfField: {
    flex: 1,
    minWidth: 0
  },
  timeFieldButton: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: "rgba(112,96,148,0.22)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.5)"
  },
  timeFieldText: {
    color: calendarLight.primary,
    fontSize: 15,
    fontFamily: "BeVietnamProBold",
    lineHeight: 20
  },
  timeFieldPlaceholder: {
    color: calendarLight.textMuted
  },
  categoryField: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: "rgba(112,96,148,0.22)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.5)"
  },
  categoryFieldActive: {
    borderColor: "rgba(107,56,212,0.34)",
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  categoryFieldText: {
    flex: 1,
    minWidth: 0,
    color: calendarLight.primary,
    fontSize: 15,
    fontFamily: "BeVietnamProBold",
    lineHeight: 20
  },
  timePickerContainer: {
    minHeight: 148,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: -2,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: "rgba(107,56,212,0.18)",
    borderRadius: 20,
    backgroundColor: "rgba(238,231,255,0.42)"
  },
  timePickerColumn: {
    width: 70,
    height: 122,
    overflow: "hidden"
  },
  timePickerColumnContent: {
    paddingVertical: 41
  },
  timePickerItem: {
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    marginVertical: 1
  },
  timePickerItemActive: {
    backgroundColor: "rgba(107,56,212,0.16)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.28)"
  },
  timePickerText: {
    color: calendarLight.textSecondary,
    fontSize: 18,
    fontFamily: "ManropeBold",
    lineHeight: 24
  },
  timePickerTextActive: {
    color: "#6B38D4"
  },
  timePickerColon: {
    color: calendarLight.primary,
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28
  },
  modalTypeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 14
  },
  modalTypeButton: {
    width: "31.8%",
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderWidth: 1.5,
    borderColor: "rgba(112,96,148,0.2)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.44)"
  },
  modalTypeButtonActive: {
    borderColor: "rgba(107,56,212,0.34)",
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  modalTypeText: {
    color: calendarLight.textSecondary,
    fontSize: 9,
    fontFamily: "BeVietnamProBold",
    lineHeight: 12
  },
  modalTypeTextActive: {
    color: "#6B38D4"
  },
  periodPickerColumn: {
    width: 60,
    gap: 8
  },
  periodPickerItem: {
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(112,96,148,0.14)",
    backgroundColor: "rgba(255,255,255,0.62)"
  },
  periodPickerItemActive: {
    backgroundColor: "#6B38D4",
    borderColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 4
  },
  periodPickerText: {
    color: calendarLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16
  },
  periodPickerTextActive: {
    color: "#FFFFFF"
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6
  },
  modalButton: {
    flex: 1,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 18
  },
  modalButtonCancel: {
    borderWidth: 1.5,
    borderColor: "rgba(107,56,212,0.22)",
    backgroundColor: "rgba(255,255,255,0.1)"
  },
  modalCancelText: {
    color: "#6B38D4",
    fontSize: 14,
    fontFamily: "BeVietnamProBold",
    lineHeight: 18
  },
  modalButtonSave: {
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 5
  },
  modalButtonGradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center"
  },
  modalSaveText: {
    color: "#ffffff",
    fontSize: 14,
    fontFamily: "BeVietnamProBold",
    lineHeight: 22
  },
  disabled: {
    opacity: 0.6
  },
  bottomSpacer: {
    height: 40
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
