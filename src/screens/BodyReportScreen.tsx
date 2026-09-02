import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { CalendarDays, CheckCircle2, ChevronLeft, Download, Flame, HeartPulse, History, Maximize2, Minimize2, Ruler, Scale, Share2, Sparkles, Target, UserRound, X, Zap } from "lucide-react-native";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type DimensionValue, type StyleProp, type TextStyle } from "react-native";
import { useTranslation } from "react-i18next";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { AppScreen } from "../components";
import { EducationInfoButton, type EducationTerm } from "../components/education";
import { useAuth } from "../data/auth";
import { useProfile, type ActivityLevelId, type Gender } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  bodyReportActivityOptions,
  buildBodyReportInputFromProfile,
  exportBodyReportPdf,
  generateBodyReport,
  getBodyReportHistory,
  saveBodyReport,
  type BodyReportHistoryDateRange,
  type BodyReportInput,
  type BodyReportResult,
  type SavedBodyReport
} from "../services/BodyReportService";
import { HapticService } from "../services/HapticService";
import { formatLocalizedDate, formatLocalizedNumber } from "../utils/localeFormat";

type BodyReportForm = {
  heightCm: string;
  weightKg: string;
  age: string;
  gender: Gender;
  activityLevel: ActivityLevelId;
  waistCm: string;
  hipCm: string;
  bodyFatPercent: string;
  workoutDaysPerWeek: string;
};

type TranslationFn = ReturnType<typeof useTranslation>["t"];
type BodyReportProfile = ReturnType<typeof useProfile>["profile"];
type HistoryDateFilter = {
  from?: Date;
  to?: Date;
};

const genderOptions: Array<{ id: Gender; labelKey: string }> = [
  { id: "male", labelKey: "bodyReport.male" },
  { id: "female", labelKey: "bodyReport.female" },
  { id: "other", labelKey: "bodyReport.other" }
];

function translateGender(gender: Gender, t: TranslationFn) {
  const key = gender === "male" ? "male" : gender === "female" ? "female" : "other";
  const fallback = gender === "male" ? "Male" : gender === "female" ? "Female" : "Other";
  return t(`bodyReport.${key}`, { defaultValue: fallback });
}

const bodyReportLight = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.88)",
  primary: "#1A1A2E",
  accent: "#6B38D4",
  purple: "#A855F7",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  textSecondary: "#494454",
  border: "rgba(255,255,255,0.74)"
};

export function BodyReportScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const { user } = useAuth();
  const { profile, updateCachedProfile } = useProfile();
  const scrollRef = useRef<ScrollView>(null);
  const [form, setForm] = useState<BodyReportForm>(() => createInitialForm(profile));
  const [report, setReport] = useState<BodyReportResult>();
  const [history, setHistory] = useState<SavedBodyReport[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [historyFilter, setHistoryFilter] = useState<HistoryDateFilter>({});
  const [filterDraft, setFilterDraft] = useState<HistoryDateFilter>({});
  const [filterVisible, setFilterVisible] = useState(false);
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [pickerDraftDate, setPickerDraftDate] = useState<Date>(new Date());

  const canGenerate = Boolean(form.heightCm && form.weightKg && form.age && form.gender && form.activityLevel && form.waistCm);
  const bmiProgress = useMemo(() => report ? Math.min(Math.max((report.bmi - 10) / 30, 0), 1) : 0, [report]);
  const statusMessage = exportProgress ?? notice;
  const exportOverlayMessage = exportProgress ?? t("bodyReport.generatingPdf", { defaultValue: "Generating PDF..." });
  const hasHistoryFilter = Boolean(historyFilter.from || historyFilter.to);
  const filterRangeLabel = formatDateRangeDisplay(historyFilter, i18n.language, t);
  const filterDraftRangeLabel = formatDateRangeDisplay(filterDraft, i18n.language, t);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }

    setLoadingHistory(true);
    try {
      setHistory(await getBodyReportHistory(user.id, 7, createHistoryDateRange(historyFilter)));
    } catch (error) {
      setNotice(getErrorMessage(error, t("bodyReport.historyLoadFailed", { defaultValue: "Could not load report history." })));
    } finally {
      setLoadingHistory(false);
    }
  }, [historyFilter, t, user]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleGenerate() {
    setNotice(undefined);

    try {
      const input = {
        ...parseForm(form),
        fitnessGoal: profile.fitnessGoal ?? profile.goal
      };
      const nextReport = generateBodyReport(input);
      setReport(nextReport);

      if (user) {
        setSaving(true);
        const saved = await saveBodyReport(user.id, nextReport);
        if (saved) {
          await loadHistory();
        }
        setNotice(t("bodyReport.reportUpdated"));
      } else {
        setNotice(t("bodyReport.signInToSave", { defaultValue: "Body report generated. Sign in to save it." }));
      }
    } catch (error) {
      setNotice(getErrorMessage(error, t("bodyReport.inputError", { defaultValue: "Please check the report inputs." })));
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (!report || exporting) {
      return;
    }

    setExporting(true);
    setExportProgress(t("bodyReport.preparingReport", { defaultValue: "Preparing report..." }));
    setNotice(undefined);

    try {
      const exportMessage = await exportBodyReportPdf(report, profile, (stage, message) => {
        const progressKey = stage === "preparing"
          ? "bodyReport.preparingReport"
          : stage === "generating"
            ? "bodyReport.generatingPdf"
            : stage === "sharing"
              ? "bodyReport.openingShareDialog"
              : "bodyReport.pdfGenerated";
        setExportProgress(t(progressKey, { defaultValue: message }));
      });
      setNotice(exportMessage);
    } catch (error) {
      setNotice(getErrorMessage(error, t("bodyReport.exportFailed", { defaultValue: "Could not export body report." })));
    } finally {
      setExportProgress(undefined);
      setExporting(false);
    }
  }

  function updateField<K extends keyof BodyReportForm>(key: K, value: BodyReportForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "gender") {
      updateCachedProfile({ gender: value as Gender });
    }
  }

  function scrollToInputs() {
    scrollRef.current?.scrollTo({ y: 164, animated: true });
  }

  function handleHeaderShare() {
    if (report) {
      void handleExport();
      return;
    }

    setNotice(t("bodyReport.generateBeforeExport", { defaultValue: "Generate a report first, then you can export or share it." }));
    scrollToInputs();
  }

  function selectHistoryItem(item: SavedBodyReport) {
    HapticService.selection();
    setReport(item);
    setForm({
      heightCm: `${item.heightCm}`,
      weightKg: `${item.weightKg}`,
      age: `${item.age}`,
      gender: item.gender,
      activityLevel: item.activityLevel,
      waistCm: item.waistCm ? `${item.waistCm}` : "",
      hipCm: item.hipCm ? `${item.hipCm}` : "",
      bodyFatPercent: item.bodyFatPercent ? `${item.bodyFatPercent}` : "",
      workoutDaysPerWeek: item.workoutDaysPerWeek ? `${item.workoutDaysPerWeek}` : ""
    });
    setNotice(t("bodyReport.loadedSaved", { defaultValue: "Loaded saved body report." }));
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 430, animated: true });
    });
  }

  function openFilterModal() {
    setFilterDraft(historyFilter);
    setShowFromPicker(false);
    setShowToPicker(false);
    setPickerDraftDate(historyFilter.from ?? historyFilter.to ?? new Date());
    setFilterExpanded(false);
    setFilterVisible(true);
  }

  function applyHistoryFilter() {
    if (!filterDraft.from && !filterDraft.to) {
      Alert.alert(
        t("bodyReport.selectDates", { defaultValue: "Select Dates" }),
        t("bodyReport.selectDatesMessage", { defaultValue: "Please select at least one date to filter." })
      );
      return;
    }

    if (filterDraft.from && filterDraft.to && filterDraft.to < filterDraft.from) {
      Alert.alert(
        t("bodyReport.invalidDate", { defaultValue: "Invalid Date" }),
        t("bodyReport.invalidDateMessage", { defaultValue: "End date must be after start date." })
      );
      return;
    }

    setHistoryFilter(filterDraft);
    setShowFromPicker(false);
    setShowToPicker(false);
    setFilterExpanded(false);
    setFilterVisible(false);
  }

  function resetHistoryFilter() {
    setFilterDraft({});
    setHistoryFilter({});
    setShowFromPicker(false);
    setShowToPicker(false);
    setPickerDraftDate(new Date());
    setFilterExpanded(false);
    setFilterVisible(false);
  }

  function openDatePicker(type: "from" | "to") {
    const currentDate = type === "from"
      ? filterDraft.from ?? filterDraft.to ?? new Date()
      : filterDraft.to ?? filterDraft.from ?? new Date();
    setPickerDraftDate(currentDate);
    setShowFromPicker(type === "from");
    setShowToPicker(type === "to");
  }

  function closeDatePicker() {
    setShowFromPicker(false);
    setShowToPicker(false);
  }

  function commitPickerDraft() {
    if (showFromPicker) {
      setFilterDraft((current) => {
        const nextFrom = startOfLocalDay(pickerDraftDate);
        return {
          from: nextFrom,
          to: current.to && current.to < nextFrom ? nextFrom : current.to
        };
      });
    }

    if (showToPicker) {
      const nextTo = startOfLocalDay(pickerDraftDate);
      if (filterDraft.from && nextTo < filterDraft.from) {
        Alert.alert(
          t("bodyReport.invalidDate", { defaultValue: "Invalid Date" }),
          t("bodyReport.invalidDateMessage", { defaultValue: "End date must be after start date." })
        );
        return;
      }
      setFilterDraft((current) => ({ ...current, to: nextTo }));
    }

    closeDatePicker();
  }

  function handleFromDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type === "dismissed" || !selectedDate) {
      setShowFromPicker(false);
      return;
    }

    if (Platform.OS === "ios" || Platform.OS === "web") {
      setPickerDraftDate(selectedDate);
      return;
    }

    setFilterDraft((current) => {
      const nextFrom = startOfLocalDay(selectedDate);
      return {
        from: nextFrom,
        to: current.to && current.to < nextFrom ? nextFrom : current.to
      };
    });
  }

  function handleToDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type === "dismissed" || !selectedDate) {
      setShowToPicker(false);
      return;
    }

    if (Platform.OS === "ios" || Platform.OS === "web") {
      setPickerDraftDate(selectedDate);
      return;
    }

    const nextTo = startOfLocalDay(selectedDate);
    if (filterDraft.from && nextTo < filterDraft.from) {
      Alert.alert(
        t("bodyReport.invalidDate", { defaultValue: "Invalid Date" }),
        t("bodyReport.invalidDateMessage", { defaultValue: "End date must be after start date." })
      );
      return;
    }

    setFilterDraft((current) => ({ ...current, to: nextTo }));
  }

  if (!fontsLoaded) {
    return (
      <AppScreen scroll={false} contentStyle={styles.loadingContainer}>
        <ActivityIndicator size="large" color={bodyReportLight.accent} />
        <Text style={styles.loadingText}>{t("bodyReport.loading", { defaultValue: "Loading body report..." })}</Text>
      </AppScreen>
    );
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <KeyboardAvoidingView style={styles.keyboardShell} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={loadingHistory} onRefresh={() => void loadHistory()} tintColor={bodyReportLight.accent} />}
      >
        <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <ChevronLeft color={bodyReportLight.textSecondary} size={21} />
            </Pressable>
            <Text style={styles.headerTitle}>{t("bodyReport.title")}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("bodyReport.shareReport", { defaultValue: "Share report" })} onPress={handleHeaderShare} style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
              <Share2 color={bodyReportLight.textSecondary} size={18} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("bodyReport.history", { defaultValue: "History" })} onPress={openFilterModal} style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
              <History color={bodyReportLight.textSecondary} size={18} />
            </Pressable>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(80).duration(450)} style={styles.titleContainer}>
          <Text style={styles.title}>{t("bodyReport.title")}</Text>
          <Text style={styles.subtitle}>{t("bodyReport.subtitle")}</Text>
        </Animated.View>

        {statusMessage ? (
          <BlurView intensity={18} tint="light" style={styles.noticeCard}>
            {exporting ? <ActivityIndicator color={bodyReportLight.accent} size="small" /> : <Sparkles color={bodyReportLight.accent} size={18} />}
            <Text style={styles.noticeText}>{statusMessage}</Text>
          </BlurView>
        ) : null}

        <Animated.View entering={FadeInUp.delay(140).duration(500)} style={styles.profileSummaryCard}>
          <LinearGradient colors={[bodyReportLight.accent, bodyReportLight.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.profileSummaryAvatar}>
            {profile.avatarUrl ? <Image source={{ uri: profile.avatarUrl }} style={styles.profileSummaryImage} /> : <UserRound color="#ffffff" size={28} />}
          </LinearGradient>
          <View style={styles.profileSummaryCopy}>
            <Text style={styles.profileSummaryLabel}>{t("bodyReport.currentMetrics", { defaultValue: "Current Metrics" })}</Text>
            <Text style={styles.profileSummaryName} numberOfLines={1}>
              {form.weightKg || "--"}kg - {form.heightCm || "--"}cm - {form.age || "--"} {t("bodyReport.yearsShort", { defaultValue: "yrs" })}
            </Text>
            <Text style={styles.profileSummaryMeta} numberOfLines={1}>
              {translateGender(form.gender, t)} - {t(`activityLevels.${form.activityLevel}`, { defaultValue: form.activityLevel.replace(/_/g, " ") })}
            </Text>
            <View style={styles.profileVerifiedRow}>
              <CheckCircle2 color={bodyReportLight.success} size={14} />
              <Text style={styles.profileVerifiedText}>{t("bodyReport.verifiedProfileData", { defaultValue: "Verified profile data" })}</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(220).duration(500)}><BlurView intensity={20} tint="light" style={styles.inputCard}>
          <View style={styles.inputSectionHeader}>
            <Text style={styles.sectionSubtitle}>{t("bodyReport.requiredInfo", { defaultValue: "Required Info" })}</Text>
            <Text style={styles.requiredHint}>{t("bodyReport.requiredHint", { defaultValue: "* required" })}</Text>
          </View>
          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.height")} required value={form.heightCm} placeholder="180" onChangeText={(value) => updateField("heightCm", value)} />
            <ReportInput label={t("bodyReport.weight")} required value={form.weightKg} placeholder="82.5" onChangeText={(value) => updateField("weightKg", value)} />
          </View>

          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.age")} required value={form.age} placeholder="28" onChangeText={(value) => updateField("age", value)} />
          </View>

          <View style={styles.inputRow}>
            <View style={styles.genderField}>
              <Text style={styles.inputLabel}>{t("bodyReport.gender")} *</Text>
              <View style={styles.genderContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  bounces={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.genderRail}
                >
                  {genderOptions.map((option) => (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: form.gender === option.id }}
                      onPress={() => updateField("gender", option.id)}
                      style={({ pressed }) => [
                        styles.genderOption,
                        option.id === "other" && styles.genderOptionWide,
                        form.gender === option.id && styles.genderOptionActive,
                        pressed && styles.pressed
                      ]}
                    >
                      <Text
                        style={[styles.genderOptionText, form.gender === option.id && styles.genderOptionTextActive]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                      >
                        {t(option.labelKey, { defaultValue: option.id === "male" ? "Male" : option.id === "female" ? "Female" : "Other" })}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>

          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.waist")} required value={form.waistCm} placeholder="84" onChangeText={(value) => updateField("waistCm", value)} />
            <ReportInput label={t("bodyReport.bodyFat")} optional value={form.bodyFatPercent} placeholder="18" onChangeText={(value) => updateField("bodyFatPercent", value)} />
          </View>

          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.hip", { defaultValue: "HIP (CM)" })} optional value={form.hipCm} placeholder="96" onChangeText={(value) => updateField("hipCm", value)} />
            <ReportInput label={t("bodyReport.workoutDays", { defaultValue: "WORKOUT DAYS/WEEK" })} optional value={form.workoutDaysPerWeek} placeholder="4" onChangeText={(value) => updateField("workoutDaysPerWeek", value)} />
          </View>

          <View style={styles.optionSection}>
            <Text style={styles.inputLabel}>{t("onboarding.activityTitle")} *</Text>
            <View style={styles.activityOptions}>
              {bodyReportActivityOptions.map((option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: form.activityLevel === option.id }}
                  onPress={() => updateField("activityLevel", option.id)}
                  style={({ pressed }) => [styles.activityChip, form.activityLevel === option.id && styles.activityChipActive, pressed && styles.pressed]}
                >
                  <Text
                    style={[styles.activityChipText, form.activityLevel === option.id && styles.activityChipTextActive]}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.86}
                  >
                    {t(`activityLevels.${option.id}`, { defaultValue: option.label })}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.motivationalNote}>
            <Text style={styles.motivationalIcon}>💡</Text>
            <Text style={styles.motivationalText}>{t("bodyReport.motivationalNote", { defaultValue: "Adding optional fields gives you a more complete report, but you can always come back later." })}</Text>
          </View>

          <Pressable accessibilityRole="button" disabled={!canGenerate || saving} onPress={handleGenerate} style={[styles.generateButton, (!canGenerate || saving) && styles.disabled]}>
            <LinearGradient colors={[bodyReportLight.accent, bodyReportLight.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.generateGradient}>
              {saving ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.generateText}>{t("bodyReport.generateReport")}</Text>}
            </LinearGradient>
          </Pressable>
        </BlurView></Animated.View>

        {report ? (
          <Animated.View entering={FadeInUp.delay(320).duration(550)} style={styles.resultsContainer}>
            <Text style={styles.sectionLabel}>{t("bodyReport.latestAnalysis")}</Text>

            <View style={styles.bmiHeroCard}>
              <Text style={styles.bmiHeroLabel}>{t("bodyReport.bmiFull", { defaultValue: "Body Mass Index (BMI)" })}</Text>
              <Text style={styles.bmiHeroValue}>{report.bmi}</Text>
              <View style={[styles.bmiHeroStatus, { backgroundColor: `${report.bmiColor}18` }]}>
                <Text style={[styles.bmiHeroStatusText, { color: report.bmiColor }]}>• {translateBodyReportLabel(report.bmiCategory, t)}</Text>
              </View>
            </View>

            <View style={styles.summaryMetricGrid}>
              <BodyReportSummaryMetric label={t("bodyReport.bmr")} value={formatLocalizedNumber(report.bmr, i18n.language)} unit={t("bodyReport.kcal", { defaultValue: "kcal" })} trend="+5% vs last" trendType="up" />
              <BodyReportSummaryMetric label={t("bodyReport.tdee")} value={formatLocalizedNumber(report.tdee, i18n.language)} unit={t("bodyReport.kcal", { defaultValue: "kcal" })} trend="+2% vs last" trendType="up" />
              <BodyReportSummaryMetric label={t("bodyReport.bodyFat")} value={`${report.bodyFatPercent ?? report.estimatedBodyFatPercent}`} unit="%" trend="-1% vs target" trendType="down" />
              <BodyReportSummaryMetric label={t("bodyReport.waistToHip", { defaultValue: "Waist-Hip Ratio" })} value={report.waistToHipRatio ? `${report.waistToHipRatio}` : "--"} unit="" trend={translateBodyReportLabel(report.visceralFatRisk.level, t)} trendType="neutral" />
            </View>

            <View style={styles.riskSummarySection}>
              <Text style={styles.bodyReportSectionTitle}>{t("bodyReport.healthRisk", { defaultValue: "Risk Assessment" })}</Text>
              <BodyReportRiskSummaryRow icon={<HeartPulse color={bodyReportLight.success} size={19} />} title={t("bodyReport.cardiovascularRisk", { defaultValue: "Cardiovascular Health" })} subtitle={t("bodyReport.basedOnBmiWhr", { defaultValue: "Based on BMI and WHR" })} value={report.cardiovascularRisk} />
              <BodyReportRiskSummaryRow icon={<Flame color={bodyReportLight.warning} size={19} />} title={t("bodyReport.metabolicRisk", { defaultValue: "Metabolic Rate" })} subtitle={t("bodyReport.activityLevelModerate", { defaultValue: "Activity level estimate" })} value={report.metabolicRisk} />
            </View>

            <View style={styles.aiSummaryCard}>
              <View style={styles.aiSummaryHeader}>
                <Sparkles color={bodyReportLight.accent} size={22} />
                <Text style={styles.aiSummaryTitle}>{t("bodyReport.aiRecommendations")}</Text>
              </View>
              {report.recommendations.slice(0, 2).map((recommendation, index) => (
                <View key={`${recommendation}-${index}`} style={styles.aiSummaryTip}>
                  <Sparkles color={bodyReportLight.accent} size={16} />
                  <Text style={styles.aiSummaryText}>{translateRecommendation(recommendation, t)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.reportActionStack}>
              <Pressable accessibilityRole="button" disabled={saving} onPress={handleGenerate} style={({ pressed }) => [styles.reportPrimaryAction, pressed && styles.pressed]}>
                <LinearGradient colors={[bodyReportLight.accent, bodyReportLight.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.reportActionGradient}>
                  <Sparkles color="#ffffff" size={18} />
                  <Text style={styles.reportPrimaryActionText}>{saving ? t("common.saving", { defaultValue: "Saving..." }) : t("bodyReport.generateNewReport", { defaultValue: "Generate New Report" })}</Text>
                </LinearGradient>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={exporting} onPress={handleExport} style={({ pressed }) => [styles.reportSecondaryAction, exporting && styles.disabled, pressed && styles.pressed]}>
                {exporting ? <ActivityIndicator color={bodyReportLight.accent} size="small" /> : <Download color={bodyReportLight.accent} size={18} />}
                <Text style={styles.reportSecondaryActionText}>{exporting ? exportProgress ?? t("progress.preparing", { defaultValue: "Preparing..." }) : t("bodyReport.exportPdf", { defaultValue: "Export Report as PDF" })}</Text>
              </Pressable>
            </View>

            <View style={styles.professionalReport}>
              <LinearGradient colors={[bodyReportLight.primary, bodyReportLight.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.professionalReportHeader}>
                <View style={styles.reportLogo}>
                  <Text style={styles.reportLogoText}>FitAI</Text>
                </View>
                <View style={styles.reportHeaderCopy}>
                  <Text style={styles.reportHeaderTitle}>{t("bodyReport.professionalTitle", { defaultValue: "FitAI Body Report" })}</Text>
                  <Text style={styles.reportHeaderMeta}>
                    {t("bodyReport.generated", { defaultValue: "Generated" })}: {formatLocalizedDate(new Date(), i18n.language, { month: "short", day: "numeric", year: "numeric" })}
                  </Text>
                </View>
              </LinearGradient>

              <View style={styles.reportTwoColumnRow}>
                <View style={styles.reportColumn}>
                  <PersonalInfoReportCard report={report} profile={profile} t={t} />
                  <NutritionTargetsReportCard report={report} language={i18n.language} t={t} />
                  <RecommendationsReportCard report={report} exporting={exporting} exportProgress={exportProgress} onExport={handleExport} t={t} />
                </View>

                <View style={styles.reportColumn}>
                  <HealthyWeightRangeReportCard report={report} bmiProgress={bmiProgress} language={i18n.language} t={t} />
                  <BodyCompositionReportCard report={report} onAddData={scrollToInputs} t={t} />
                  <HealthRiskReportCard report={report} language={i18n.language} t={t} />
                  <ExercisePrescriptionReportCard report={report} language={i18n.language} t={t} />
                </View>
              </View>

              {(!report.bodyFatPercent || !report.hipCm) ? (
                <LinearGradient colors={["rgba(108,60,225,0.22)", "rgba(52,211,153,0.13)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.reportCompletionCta}>
                  <Text style={styles.completionTitle}>{t("bodyReport.completeReportTitle", { defaultValue: "Want a more complete report?" })}</Text>
                  <Text style={styles.completionText}>{t("bodyReport.completeReportMessage", { defaultValue: "Add your body fat % and hip measurement for deeper insights." })}</Text>
                  <Pressable accessibilityRole="button" onPress={scrollToInputs} style={({ pressed }) => [styles.emptyStateButton, pressed && styles.pressed]}>
                    <Text style={styles.emptyStateButtonText}>{t("bodyReport.addData", { defaultValue: "Add Data" })}</Text>
                  </Pressable>
                </LinearGradient>
              ) : null}

              <View style={styles.professionalReportFooter}>
                <Text style={styles.reportFooterBrand}>{t("bodyReport.footerText", { defaultValue: "FitAI - Your All-in-One Health Companion - www.fitai.app - @fitai" })}</Text>
                <Text style={styles.reportFooterDisclaimer}>{t("bodyReport.medicalDisclaimer", { defaultValue: "This report is for informational purposes only. Consult a healthcare professional for medical advice." })}</Text>
              </View>
            </View>

            <View style={styles.legacyReportHidden}>
            <BlurView intensity={20} tint="light" style={styles.reportSectionCard}>
              <View style={styles.reportSectionHeader}>
                <Text style={styles.reportSectionTitle}>{t("bodyReport.personalInformation", { defaultValue: "Personal Information" })}</Text>
                <Text style={styles.reportDate}>{formatLocalizedDate(new Date(), i18n.language, { month: "short", day: "numeric", year: "numeric" })}</Text>
              </View>
              <View style={styles.infoGrid}>
                <InfoTile label={t("profile.name", { defaultValue: "Name" })} value={profile.fullName ?? t("common.notProvided", { defaultValue: "Not provided" })} />
                <InfoTile label={t("bodyReport.gender")} value={translateGender(report.gender, t)} />
                <InfoTile label={t("bodyReport.age")} value={`${report.age}`} />
                <InfoTile label={t("bodyReport.height")} value={`${report.heightCm} cm`} />
                <InfoTile label={t("bodyReport.weight")} value={`${report.weightKg} kg`} />
                <InfoTile label={t("profile.goal", { defaultValue: "Goal" })} value={profile.goal ?? profile.fitnessGoal ?? t("common.notProvided", { defaultValue: "Not provided" })} />
              </View>
            </BlurView>

            <BlurView intensity={20} tint="light" style={styles.bmiCard}>
              <View style={styles.bmiContent}>
                <View style={styles.bmiLeft}>
                  <Text style={styles.bmiLabel}>{t("bodyReport.bmi")}</Text>
                  <View style={styles.bmiValueRow}>
                    <Text style={styles.bmiValue}>{report.bmi}</Text>
                    <View style={[styles.bmiBadge, { backgroundColor: `${report.bmiColor}22`, borderColor: `${report.bmiColor}66` }]}>
                      <Text style={[styles.bmiBadgeText, { color: report.bmiColor }]}>{translateBodyReportLabel(report.bmiCategory, t)}</Text>
                    </View>
                  </View>
                  <View style={styles.bmiProgressContainer}>
                    <View style={styles.bmiProgressTrack}>
                      <View style={[styles.bmiProgressFill, { width: `${bmiProgress * 100}%`, backgroundColor: report.bmiColor }]} />
                    </View>
                    <View style={styles.bmiProgressLabels}>
                      <Text style={styles.bmiProgressLabel}>{t("bodyReport.underweight")}</Text>
                      <Text style={styles.bmiProgressLabel}>{t("bodyReport.normal")}</Text>
                      <Text style={styles.bmiProgressLabel}>{t("bodyReport.overweight")}</Text>
                      <Text style={styles.bmiProgressLabel}>{t("bodyReport.obese")}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.bmiCircle}>
                  <Text style={styles.bmiCircleValue}>{Math.round((report.bmi / 40) * 100)}%</Text>
                </View>
              </View>
            </BlurView>

            <View style={styles.metricsRow}>
              <MetricGlassCard icon={<Zap color="#cebdff" size={17} />} label={t("bodyReport.bmr")} value={formatLocalizedNumber(report.bmr, i18n.language)} unit={t("bodyReport.kcalDay")} />
              <MetricGlassCard icon={<Flame color="#47d6ff" size={17} />} label={t("bodyReport.tdee")} value={formatLocalizedNumber(report.tdee, i18n.language)} unit={t("bodyReport.kcalActive")} valueColor="#47d6ff" />
            </View>

            <View style={styles.metricsRow}>
              <MetricGlassCard icon={<Target color="#ffb3b0" size={17} />} label={t("bodyReport.idealWeight")} value={`${formatLocalizedNumber(report.idealWeightMinKg, i18n.language)}-${formatLocalizedNumber(report.idealWeightMaxKg, i18n.language)}`} unit="kg" valueColor="#ffb3b0" />
              <MetricGlassCard icon={<Scale color="#cebdff" size={17} />} label={t("bodyReport.weight")} value={`${report.weightKg}`} unit="kg" />
            </View>

            <BlurView intensity={20} tint="light" style={styles.reportSectionCard}>
              <Text style={styles.reportSectionTitle}>{t("bodyReport.bodyComposition", { defaultValue: "Body Composition Analysis" })}</Text>
              <View style={styles.compositionGrid}>
                <InfoTile label={t("bodyReport.bodyFat")} value={report.bodyFatPercent ? `${report.bodyFatPercent}%` : t("bodyReport.notProvided", { defaultValue: "Not provided" })} note={report.bodyFatWasEstimated ? t("bodyReport.estimatedBodyFat", { defaultValue: `Estimated: ${report.estimatedBodyFatPercent}%` }) : undefined} />
                <InfoTile label={t("bodyReport.muscleMass", { defaultValue: "Muscle Mass %" })} value={`${report.muscleMassPercent}%`} note={t("bodyReport.estimated", { defaultValue: "Estimated" })} />
                <InfoTile label={t("bodyReport.waistToHip", { defaultValue: "Waist-to-Hip Ratio" })} value={report.waistToHipRatio ? `${report.waistToHipRatio}` : t("bodyReport.notProvided", { defaultValue: "Not provided" })} />
              </View>
              {!report.bodyFatPercent ? <EmptyStateCard icon="📊" title={t("bodyReport.bodyFatMissing", { defaultValue: "Body Fat % Not Provided" })} message={t("bodyReport.bodyFatMissingMessage", { defaultValue: "Add your body fat percentage for a more accurate composition analysis." })} onPress={scrollToInputs} /> : null}
              {!report.hipCm ? <EmptyStateCard icon="📐" title={t("bodyReport.hipMissing", { defaultValue: "Hip Measurement Not Provided" })} message={t("bodyReport.hipMissingMessage", { defaultValue: "Add your hip measurement to calculate your waist-to-hip ratio." })} onPress={scrollToInputs} /> : null}
            </BlurView>

            <BlurView intensity={20} tint="light" style={styles.reportSectionCard}>
              <Text style={styles.reportSectionTitle}>{t("bodyReport.healthRisk", { defaultValue: "Health Risk Assessment" })}</Text>
              <View style={styles.riskRow}>
                <RiskBadge label={t("bodyReport.cardiovascularRisk", { defaultValue: "Cardiovascular Risk" })} value={report.cardiovascularRisk} />
                <RiskBadge label={t("bodyReport.metabolicRisk", { defaultValue: "Metabolic Risk" })} value={report.metabolicRisk} />
                <View style={styles.healthScoreCard}>
                  <Text style={styles.healthScore}>{formatLocalizedNumber(report.healthScore, i18n.language)}</Text>
                  <Text style={styles.healthScoreLabel}>{t("bodyReport.healthScore", { defaultValue: "Health Score" })}</Text>
                </View>
              </View>
            </BlurView>

            <BlurView intensity={20} tint="light" style={styles.reportSectionCard}>
              <Text style={styles.reportSectionTitle}>{t("bodyReport.nutritionAnalysis", { defaultValue: "Nutrition Analysis" })}</Text>
              <View style={styles.metricsRow}>
                <MetricGlassCard icon={<Target color="#cebdff" size={17} />} label={t("bodyReport.proteinTarget", { defaultValue: "Protein Target" })} value={formatLocalizedNumber(report.proteinTargetG, i18n.language)} unit="g" />
                <MetricGlassCard icon={<Zap color="#47d6ff" size={17} />} label={t("bodyReport.carbsTarget", { defaultValue: "Carbs Target" })} value={formatLocalizedNumber(report.carbsTargetG, i18n.language)} unit="g" valueColor="#47d6ff" />
                <MetricGlassCard icon={<Flame color="#ffb3b0" size={17} />} label={t("bodyReport.fatTarget", { defaultValue: "Fat Target" })} value={formatLocalizedNumber(report.fatTargetG, i18n.language)} unit="g" valueColor="#ffb3b0" />
              </View>
              <MacroDistribution report={report} />
            </BlurView>

            <BlurView intensity={20} tint="light" style={styles.reportSectionCard}>
              <Text style={styles.reportSectionTitle}>{t("bodyReport.exercisePrescription", { defaultValue: "Exercise Prescription" })}</Text>
              {report.exercisePrescription.map((item) => (
                <ExercisePlanRow key={item.title} item={item} t={t} language={i18n.language} />
              ))}
              <View style={styles.projectionCard}>
                <Text style={styles.projectionTitle}>{t("bodyReport.weightLossProjection", { defaultValue: "Weight Loss Projection" })}</Text>
                <Text style={styles.projectionText}>
                  {t("bodyReport.weightLossProjectionText", {
                    weekly: formatLocalizedNumber(report.weeklyWeightLossProjectionKg, i18n.language),
                    monthly: formatLocalizedNumber(report.monthlyWeightLossProjectionKg, i18n.language),
                    defaultValue: "{{weekly}} kg/week or {{monthly}} kg/month at the suggested calorie target."
                  })}
                </Text>
              </View>
            </BlurView>

            <BlurView intensity={20} tint="light" style={styles.recommendationsCard}>
              <View style={styles.recommendationsHeader}>
                <Text style={styles.recommendationsTitle}>{t("bodyReport.aiRecommendations")}</Text>
                <Sparkles color="#cebdff" size={22} />
              </View>
              {report.recommendations.map((recommendation, index) => (
                <View key={recommendation} style={styles.recommendationItem}>
                  <View style={[styles.recommendationIconContainer, index === 1 && styles.recommendationIconContainerBlue]}>
                    {index === 0 ? <HeartPulse color="#cebdff" size={20} /> : index === 1 ? <Ruler color="#47d6ff" size={20} /> : <UserRound color="#ffb3b0" size={20} />}
                  </View>
                  <View style={styles.recommendationCopy}>
                    <Text style={styles.recommendationTitle}>{getRecommendationTitle(index, t)}</Text>
                    <Text style={styles.recommendationDesc}>{translateRecommendation(recommendation, t)}</Text>
                  </View>
                </View>
              ))}
              <Pressable accessibilityRole="button" disabled={exporting} onPress={handleExport} style={({ pressed }) => [styles.shareButton, exporting && styles.disabled, pressed && styles.pressed]}>
                {exporting ? <ActivityIndicator color="#cbc3d7" size="small" /> : <Share2 color="#cbc3d7" size={17} />}
                <Text style={styles.shareText}>{exporting ? exportProgress ?? t("progress.preparing", { defaultValue: "Preparing..." }) : t("bodyReport.shareReport")}</Text>
              </Pressable>
            </BlurView>

            {(!report.bodyFatPercent || !report.hipCm) ? (
              <BlurView intensity={20} tint="light" style={styles.completionCta}>
                <Text style={styles.completionTitle}>{t("bodyReport.completeReportTitle", { defaultValue: "Want a more complete report?" })}</Text>
                <Text style={styles.completionText}>{t("bodyReport.completeReportMessage", { defaultValue: "Add your body fat % and hip measurement for deeper insights." })}</Text>
                <Pressable accessibilityRole="button" onPress={scrollToInputs} style={({ pressed }) => [styles.emptyStateButton, pressed && styles.pressed]}>
                  <Text style={styles.emptyStateButtonText}>{t("bodyReport.addData", { defaultValue: "Add Data" })}</Text>
                </Pressable>
              </BlurView>
            ) : null}
            </View>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInUp.delay(460).duration(500)} style={styles.historyContainer}>
          <View style={styles.historyHeader}>
            <View>
              <Text style={styles.sectionLabel}>{t("bodyReport.history")}</Text>
              <Text style={styles.historyCount}>
                {t("bodyReport.historyCount", {
                  count: history.length,
                  defaultValue: "{{count}} of 7 recent reports"
                })}
              </Text>
            </View>
            <View style={styles.historyHeaderActions}>
              {hasHistoryFilter ? (
                <Pressable accessibilityRole="button" onPress={resetHistoryFilter} style={({ pressed }) => [styles.historyIconButton, pressed && styles.pressed]}>
              <X color={bodyReportLight.accent} size={16} />
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={openFilterModal} style={({ pressed }) => [styles.historyFilterButton, pressed && styles.pressed]}>
                <CalendarDays color={bodyReportLight.accent} size={16} />
                <Text style={styles.historyFilterText}>{hasHistoryFilter ? filterRangeLabel : t("bodyReport.filter", { defaultValue: "Filter" })}</Text>
              </Pressable>
            </View>
          </View>

          {hasHistoryFilter ? (
            <Text style={styles.historyFilterSummary}>
              {t("bodyReport.filterSummary", {
                range: filterRangeLabel,
                defaultValue: "Showing reports from {{range}}"
              })}
            </Text>
          ) : null}

          {loadingHistory ? (
            <BlurView intensity={20} tint="light" style={styles.historyItem}>
              <ActivityIndicator color={bodyReportLight.accent} />
              <Text style={styles.historyDetails}>{t("common.loading")}</Text>
            </BlurView>
          ) : history.length ? (
            history.map((item, index) => (
              <HistoryRow key={item.id} item={item} previous={history[index + 1]} onPress={() => selectHistoryItem(item)} />
            ))
          ) : (
            <BlurView intensity={20} tint="light" style={styles.historyItem}>
              <Text style={styles.historyDetails}>{t("bodyReport.generateFirst")}</Text>
            </BlurView>
          )}
        </Animated.View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={filterVisible} transparent animationType="slide" onRequestClose={() => setFilterVisible(false)}>
        <View style={styles.modalScrim}>
          <BlurView intensity={30} tint="light" style={[styles.filterModal, filterExpanded && styles.filterModalExpanded]}>
            <View style={styles.modalHandle} />
            <View style={styles.filterModalHeader}>
              <Text style={styles.filterModalTitle}>{t("bodyReport.filterReports", { defaultValue: "Filter Reports" })}</Text>
              <View style={styles.modalHeaderRight}>
                <Pressable accessibilityRole="button" accessibilityLabel={filterExpanded ? t("common.collapse", { defaultValue: "Collapse" }) : t("common.expand", { defaultValue: "Expand" })} onPress={() => setFilterExpanded((expanded) => !expanded)} style={({ pressed }) => [styles.historyIconButton, pressed && styles.pressed]}>
                  {filterExpanded ? <Minimize2 color={bodyReportLight.textSecondary} size={18} /> : <Maximize2 color={bodyReportLight.textSecondary} size={18} />}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={() => setFilterVisible(false)} style={({ pressed }) => [styles.historyIconButton, pressed && styles.pressed]}>
                  <X color={bodyReportLight.textSecondary} size={18} />
                </Pressable>
              </View>
            </View>

            <View style={styles.filterFields}>
              <View style={styles.filterField}>
                <Text style={styles.inputLabel}>{t("bodyReport.fromDate", { defaultValue: "From Date" })}</Text>
                <DatePickerButton
                  value={filterDraft.from}
                  placeholder={t("bodyReport.fromDate", { defaultValue: "From Date" })}
                  language={i18n.language}
                  onPress={() => openDatePicker("from")}
                  onClear={() => setFilterDraft((current) => ({ ...current, from: undefined }))}
                />
              </View>

              <View style={styles.filterField}>
                <Text style={styles.inputLabel}>{t("bodyReport.toDate", { defaultValue: "To Date" })}</Text>
                <DatePickerButton
                  value={filterDraft.to}
                  placeholder={t("bodyReport.toDate", { defaultValue: "To Date" })}
                  language={i18n.language}
                  onPress={() => openDatePicker("to")}
                  onClear={() => setFilterDraft((current) => ({ ...current, to: undefined }))}
                />
              </View>
            </View>

            {(filterDraft.from || filterDraft.to) ? (
              <View style={styles.dateRangePreview}>
                <CalendarDays color="#cebdff" size={15} />
                <Text style={styles.dateRangeText}>{filterDraftRangeLabel}</Text>
              </View>
            ) : null}

            {Platform.OS === "android" && showFromPicker ? (
              <DateTimePicker
                value={filterDraft.from ?? new Date()}
                mode="date"
                display="default"
                maximumDate={new Date()}
                onChange={handleFromDateChange}
              />
            ) : null}

            {Platform.OS === "android" && showToPicker ? (
              <DateTimePicker
                value={filterDraft.to ?? filterDraft.from ?? new Date()}
                mode="date"
                display="default"
                minimumDate={filterDraft.from}
                maximumDate={new Date()}
                onChange={handleToDateChange}
              />
            ) : null}

            <View style={styles.filterActions}>
              <Pressable accessibilityRole="button" onPress={resetHistoryFilter} style={({ pressed }) => [styles.filterSecondaryButton, pressed && styles.pressed]}>
                <Text style={styles.filterSecondaryText}>{t("common.reset", { defaultValue: "Reset" })}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={applyHistoryFilter} style={({ pressed }) => [styles.filterPrimaryButton, pressed && styles.pressed]}>
                <LinearGradient colors={[bodyReportLight.accent, bodyReportLight.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.filterPrimaryGradient}>
                  <Text style={styles.filterPrimaryText}>{t("bodyReport.applyFilter", { defaultValue: "Apply Filter" })}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </BlurView>
        </View>
      </Modal>

      {Platform.OS !== "android" ? (
        <Modal visible={showFromPicker || showToPicker} transparent animationType="fade" onRequestClose={closeDatePicker}>
          <View style={styles.pickerScrim}>
            <BlurView intensity={35} tint="light" style={styles.pickerSheet}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>
                  {showFromPicker ? t("bodyReport.fromDate", { defaultValue: "From Date" }) : t("bodyReport.toDate", { defaultValue: "To Date" })}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={closeDatePicker} style={({ pressed }) => [styles.historyIconButton, pressed && styles.pressed]}>
                  <X color={bodyReportLight.textSecondary} size={18} />
                </Pressable>
              </View>

              <View style={styles.pickerPreview}>
                <CalendarDays color={bodyReportLight.accent} size={17} />
                <Text style={styles.pickerPreviewText}>{formatDateDisplay(pickerDraftDate, i18n.language)}</Text>
              </View>

              <DateTimePicker
                value={pickerDraftDate}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                minimumDate={showToPicker ? filterDraft.from : undefined}
                maximumDate={new Date()}
                onChange={showFromPicker ? handleFromDateChange : handleToDateChange}
              />

              <View style={styles.pickerActions}>
                <Pressable accessibilityRole="button" onPress={closeDatePicker} style={({ pressed }) => [styles.pickerCancelButton, pressed && styles.pressed]}>
                  <Text style={styles.pickerCancelText}>{t("common.cancel", { defaultValue: "Cancel" })}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={commitPickerDraft} style={({ pressed }) => [styles.pickerDoneButton, pressed && styles.pressed]}>
                  <LinearGradient colors={[bodyReportLight.accent, bodyReportLight.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pickerDoneGradient}>
                    <Text style={styles.pickerDoneText}>{t("common.done", { defaultValue: "Done" })}</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </BlurView>
          </View>
        </Modal>
      ) : null}

      {exporting ? (
        <View pointerEvents="none" style={styles.exportOverlay}>
          <BlurView intensity={28} tint="light" style={styles.exportOverlayCard}>
            <ActivityIndicator color="#ffffff" size="small" />
            <Text style={styles.exportOverlayText}>{exportOverlayMessage}</Text>
          </BlurView>
        </View>
      ) : null}
    </AppScreen>
  );
}

function DatePickerButton({
  value,
  placeholder,
  language,
  onPress,
  onClear
}: {
  value?: Date;
  placeholder: string;
  language: string;
  onPress: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.datePickerButton, pressed && styles.pressed]}>
      <CalendarDays color={bodyReportLight.textSecondary} size={18} />
      <Text style={[styles.datePickerText, value && styles.datePickerTextSelected]}>
        {value ? formatDateDisplay(value, language) : placeholder}
      </Text>
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.clear", { defaultValue: "Clear" })}
          onPress={(event) => {
            event.stopPropagation();
            onClear();
          }}
          style={({ pressed }) => [styles.dateClearButton, pressed && styles.pressed]}
        >
          <X color={bodyReportLight.textSecondary} size={14} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function BodyReportSummaryMetric({
  label,
  value,
  unit,
  trend,
  trendType
}: {
  label: string;
  value: string;
  unit: string;
  trend: string;
  trendType: "up" | "down" | "neutral";
}) {
  const trendColor = trendType === "up" ? bodyReportLight.success : trendType === "down" ? bodyReportLight.danger : bodyReportLight.textSecondary;
  const trendIcon = trendType === "up" ? "↑" : trendType === "down" ? "↓" : "•";

  return (
    <View style={styles.summaryMetricCard}>
      <ReportEducationLabel label={label} textStyle={styles.summaryMetricLabel} />
      <Text style={styles.summaryMetricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
        {value} {unit ? <Text style={styles.summaryMetricUnit}>{unit}</Text> : null}
      </Text>
      <Text style={[styles.summaryMetricTrend, { color: trendColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86}>{trendIcon} {trend}</Text>
    </View>
  );
}

function BodyReportRiskSummaryRow({
  icon,
  title,
  subtitle,
  value
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  value: BodyReportResult["cardiovascularRisk"];
}) {
  const { t } = useTranslation();
  const color = getRiskColor(value);

  return (
    <View style={[styles.riskSummaryItem, { borderLeftColor: color }]}>
      <View style={styles.riskSummaryLeft}>
        <View style={[styles.riskSummaryIcon, { backgroundColor: `${color}18` }]}>{icon}</View>
        <View style={styles.riskSummaryCopy}>
          <ReportEducationLabel label={title} textStyle={styles.riskSummaryTitle} />
          <Text style={styles.riskSummarySubtitle}>{subtitle}</Text>
        </View>
      </View>
      <View style={[styles.riskSummaryTag, { backgroundColor: `${color}18` }]}>
        <Text style={[styles.riskSummaryTagText, { color }]}>{translateBodyReportLabel(value, t)}</Text>
      </View>
    </View>
  );
}

function ReportInput({ label, value, placeholder, onChangeText, optional, required }: { label: string; value: string; placeholder: string; onChangeText: (value: string) => void; optional?: boolean; required?: boolean }) {
  const { t } = useTranslation();

  return (
    <View style={styles.inputHalf}>
      <View style={styles.inputLabelRow}>
        <Text
          style={styles.inputLabel}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          {required ? `${label} *` : label}
        </Text>
        {optional ? <Text style={styles.optionalLabel}>{t("bodyReport.optional", { defaultValue: "optional" })}</Text> : null}
      </View>
      <View style={styles.inputWell}>
        <TextInput
          keyboardType="numeric"
          value={value}
          onChangeText={(nextValue) => onChangeText(nextValue.replace(/[^\d.]/g, ""))}
          placeholder={placeholder}
          placeholderTextColor="rgba(100,116,139,0.42)"
          style={styles.input}
        />
      </View>
    </View>
  );
}

function ReportCardSection({ title, icon, colors, children }: { title: string; icon: string; colors: [string, string]; children: ReactNode }) {
  return (
    <View style={styles.reportCard}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.reportCardHeader}>
        <Text style={styles.reportCardIcon}>{icon}</Text>
        <Text style={styles.reportCardTitle}>{title}</Text>
      </LinearGradient>
      <BlurView intensity={20} tint="light" style={styles.reportCardBody}>
        {children}
      </BlurView>
    </View>
  );
}

function PersonalInfoReportCard({ report, profile, t }: { report: BodyReportResult; profile: BodyReportProfile; t: TranslationFn }) {
  const goal = profile.goal ?? profile.fitnessGoal ?? t("common.notProvided", { defaultValue: "Not provided" });
  const activity = t(`activityLevels.${report.activityLevel}`, { defaultValue: report.activityLevel.replace(/_/g, " ") });

  return (
    <ReportCardSection title={t("bodyReport.personalInformation", { defaultValue: "Personal Information" }).toUpperCase()} icon="ID" colors={["#6c3ce1", "#4a00e0"]}>
      <ReportField icon="N" label={t("profile.name", { defaultValue: "Name" })} value={profile.fullName ?? t("common.notProvided", { defaultValue: "Not provided" })} />
      <ReportField icon="G" label={t("bodyReport.gender")} value={translateGender(report.gender, t)} />
      <ReportField icon="A" label={t("bodyReport.age")} value={`${report.age}`} />
      <ReportField icon="H" label={t("bodyReport.height")} value={`${report.heightCm} cm`} />
      <ReportField icon="W" label={t("bodyReport.weight")} value={`${report.weightKg} kg`} />
      <ReportField icon="B" label={t("bodyReport.bmi")} value={`${report.bmi} - ${translateBodyReportLabel(report.bmiCategory, t)}`} valueColor={report.bmiColor} />
      <ReportField icon="T" label={t("profile.goal", { defaultValue: "Goal" })} value={goal} />
      <ReportField icon="M" label={t("profile.activity", { defaultValue: "Activity" })} value={activity} />
    </ReportCardSection>
  );
}

function NutritionTargetsReportCard({ report, language, t }: { report: BodyReportResult; language: string; t: TranslationFn }) {
  return (
    <ReportCardSection title={t("bodyReport.nutritionTargets", { defaultValue: "Nutrition Targets" }).toUpperCase()} icon="KC" colors={["#34d399", "#0f766e"]}>
      <View style={styles.reportMetricGrid}>
        <ReportMetricCard icon={<Flame color="#34d399" size={17} />} label={t("bodyReport.targetCalories", { defaultValue: "Target Calories" })} value={formatLocalizedNumber(report.caloricNeeds.target, language)} unit={t("bodyReport.kcalDay")} valueColor="#34d399" />
        <ReportMetricCard icon={<Zap color="#fbbf24" size={17} />} label={t("bodyReport.maintenance", { defaultValue: "Maintenance" })} value={formatLocalizedNumber(report.caloricNeeds.maintenance, language)} unit={t("bodyReport.kcalDay")} valueColor="#fbbf24" />
      </View>
      <View style={styles.reportMacroStack}>
        <ReportMacroBar label={t("bodyReport.carbsTarget", { defaultValue: "Carbs" })} grams={report.carbsTargetG} percent={report.macroDistribution.carbs} color="#fbbf24" language={language} />
        <ReportMacroBar label={t("bodyReport.proteinTarget", { defaultValue: "Protein" })} grams={report.proteinTargetG} percent={report.macroDistribution.protein} color="#cebdff" language={language} />
        <ReportMacroBar label={t("bodyReport.fatTarget", { defaultValue: "Fat" })} grams={report.fatTargetG} percent={report.macroDistribution.fat} color="#f87171" language={language} />
      </View>
    </ReportCardSection>
  );
}

function RecommendationsReportCard({ report, exporting, exportProgress, onExport, t }: { report: BodyReportResult; exporting: boolean; exportProgress?: string; onExport: () => void; t: TranslationFn }) {
  const colors = ["#cebdff", "#47d6ff", "#34d399", "#fbbf24", "#f87171"];

  return (
    <ReportCardSection title={t("bodyReport.aiRecommendations").toUpperCase()} icon="AI" colors={["#6c3ce1", "#cebdff"]}>
      {report.recommendations.slice(0, 5).map((recommendation, index) => (
        <View key={`${recommendation}-${index}`} style={styles.reportRecommendationItem}>
          <View style={[styles.reportRecommendationAccent, { backgroundColor: colors[index % colors.length] }]} />
          <View style={styles.reportRecommendationCopy}>
            <Text style={styles.reportRecommendationTitle}>{getRecommendationTitle(index, t)}</Text>
            <Text style={styles.reportRecommendationText}>{translateRecommendation(recommendation, t)}</Text>
          </View>
        </View>
      ))}
      <Pressable accessibilityRole="button" disabled={exporting} onPress={onExport} style={({ pressed }) => [styles.reportShareButton, exporting && styles.disabled, pressed && styles.pressed]}>
        {exporting ? <ActivityIndicator color="#e7e0ee" size="small" /> : <Share2 color="#e7e0ee" size={17} />}
        <Text style={styles.reportShareText}>{exporting ? exportProgress ?? t("progress.preparing", { defaultValue: "Preparing..." }) : t("bodyReport.shareReport")}</Text>
      </Pressable>
    </ReportCardSection>
  );
}

function HealthyWeightRangeReportCard({ report, bmiProgress, language, t }: { report: BodyReportResult; bmiProgress: number; language: string; t: TranslationFn }) {
  const markerLeft = `${Math.min(Math.max(bmiProgress * 100, 3), 97)}%` as DimensionValue;

  return (
    <ReportCardSection title={t("bodyReport.healthyWeightRange", { defaultValue: "Healthy Weight Range" }).toUpperCase()} icon="KG" colors={["#47d6ff", "#2563eb"]}>
      <View style={styles.rangeHero}>
        <Text style={styles.rangeValue}>{formatLocalizedNumber(report.idealWeightMinKg, language)} - {formatLocalizedNumber(report.idealWeightMaxKg, language)} kg</Text>
        <View style={[styles.reportBmiBadge, { borderColor: `${report.bmiColor}66`, backgroundColor: `${report.bmiColor}22` }]}>
        <Text style={[styles.reportBmiBadgeText, { color: report.bmiColor }]}>{translateBodyReportLabel(report.bmiCategory, t)}</Text>
        </View>
      </View>
      <View style={styles.reportBmiScale}>
        <View style={styles.reportBmiScaleTrack}>
          <View style={[styles.reportBmiSegment, { backgroundColor: "#47d6ff" }]} />
          <View style={[styles.reportBmiSegment, { backgroundColor: "#34d399" }]} />
          <View style={[styles.reportBmiSegment, { backgroundColor: "#fbbf24" }]} />
          <View style={[styles.reportBmiSegment, { backgroundColor: "#f87171" }]} />
          <View style={[styles.reportBmiMarker, { left: markerLeft, borderColor: report.bmiColor }]}>
            <Text style={styles.reportBmiMarkerText}>{report.bmi}</Text>
          </View>
        </View>
        <View style={styles.reportBmiLabels}>
          <Text style={styles.reportBmiLabel}>{t("bodyReport.underweight")}</Text>
          <Text style={styles.reportBmiLabel}>{t("bodyReport.normal")}</Text>
          <Text style={styles.reportBmiLabel}>{t("bodyReport.overweight")}</Text>
          <Text style={styles.reportBmiLabel}>{t("bodyReport.obese")}</Text>
        </View>
      </View>
    </ReportCardSection>
  );
}

function BodyCompositionReportCard({ report, onAddData, t }: { report: BodyReportResult; onAddData: () => void; t: TranslationFn }) {
  const displayedBodyFat = report.bodyFatPercent ?? report.estimatedBodyFatPercent;

  return (
    <ReportCardSection title={t("bodyReport.bodyComposition", { defaultValue: "Body Composition" }).toUpperCase()} icon="BF" colors={["#fbbf24", "#d97706"]}>
      <CompositionMetric label={t("bodyReport.bodyFat")} value={`${displayedBodyFat}%`} progress={Math.min(displayedBodyFat, 60) / 60} color="#fbbf24" note={report.bodyFatPercent ? undefined : t("bodyReport.estimatedBodyFat", { defaultValue: "Estimated until body fat is added" })} />
      <CompositionMetric label={t("bodyReport.leanBodyMass", { defaultValue: "Lean Body Mass" })} value={`${report.leanBodyMassKg} kg`} progress={Math.min(report.leanBodyMassKg / report.weightKg, 1)} color="#cebdff" />
      <CompositionMetric label={t("bodyReport.muscleMass", { defaultValue: "Muscle Mass" })} value={`${report.muscleMassPercent}%`} progress={Math.min(report.muscleMassPercent, 75) / 75} color="#34d399" note={t("bodyReport.estimated", { defaultValue: "Estimated" })} />
      <CompositionMetric label={t("bodyReport.waistToHip", { defaultValue: "Waist-to-Hip Ratio" })} value={report.waistToHipRatio ? `${report.waistToHipRatio}` : t("bodyReport.notProvided", { defaultValue: "Not provided" })} progress={Math.min(report.waistToHipRatio ?? 0, 1.2) / 1.2} color="#47d6ff" />
      <CompositionMetric label={t("bodyReport.waistToHeight", { defaultValue: "Waist-to-Height Ratio" })} value={report.waistToHeightRatio ? `${report.waistToHeightRatio}` : t("bodyReport.notProvided", { defaultValue: "Not provided" })} progress={Math.min(report.waistToHeightRatio ?? 0, 0.7) / 0.7} color="#f87171" />
      <View style={[styles.reportBmiBadge, { borderColor: `${report.obesityClassification.color}66`, backgroundColor: `${report.obesityClassification.color}22` }]}>
        <Text style={[styles.reportBmiBadgeText, { color: report.obesityClassification.color }]}>{translateBodyReportLabel(report.obesityClassification.label, t)}</Text>
      </View>
      {!report.bodyFatPercent ? <EmptyStateCard icon="%" title={t("bodyReport.bodyFatMissing", { defaultValue: "Body Fat % Not Provided" })} message={t("bodyReport.bodyFatMissingMessage", { defaultValue: "Add your body fat percentage for a more accurate composition analysis." })} onPress={onAddData} /> : null}
      {!report.hipCm ? <EmptyStateCard icon="CM" title={t("bodyReport.hipMissing", { defaultValue: "Hip Measurement Not Provided" })} message={t("bodyReport.hipMissingMessage", { defaultValue: "Add your hip measurement to calculate your waist-to-hip ratio." })} onPress={onAddData} /> : null}
    </ReportCardSection>
  );
}

function HealthRiskReportCard({ report, language, t }: { report: BodyReportResult; language: string; t: TranslationFn }) {
  const scoreColor = report.healthScore >= 75 ? "#34d399" : report.healthScore >= 50 ? "#fbbf24" : "#f87171";

  return (
    <ReportCardSection title={t("bodyReport.healthRisk", { defaultValue: "Health Risk Assessment" }).toUpperCase()} icon="HR" colors={["#f87171", "#991b1b"]}>
      <ReportRiskRow label={t("bodyReport.cardiovascularRisk", { defaultValue: "Cardiovascular Risk" })} value={report.cardiovascularRisk} />
      <ReportRiskRow label={t("bodyReport.metabolicRisk", { defaultValue: "Metabolic Risk" })} value={report.metabolicRisk} />
      <ReportRiskRow label={t("bodyReport.visceralFatRisk", { defaultValue: "Visceral Fat Risk" })} value={report.visceralFatRisk.level} />
      <View style={styles.reportHealthScoreCard}>
        <View style={styles.reportHealthScoreHeader}>
          <Text style={[styles.reportHealthScoreValue, { color: scoreColor }]}>{formatLocalizedNumber(report.healthScore, language)}/100</Text>
          <Text style={styles.reportHealthScoreLabel}>{t("bodyReport.healthScore", { defaultValue: "Health Score" })}</Text>
        </View>
        <View style={styles.reportHealthScoreTrack}>
          <View style={[styles.reportHealthScoreFill, { width: `${Math.min(Math.max(report.healthScore, 0), 100)}%`, backgroundColor: scoreColor }]} />
        </View>
      </View>
    </ReportCardSection>
  );
}

function ExercisePrescriptionReportCard({ report, language, t }: { report: BodyReportResult; language: string; t: TranslationFn }) {
  return (
    <ReportCardSection title={t("bodyReport.exercisePrescription", { defaultValue: "Exercise Prescription" }).toUpperCase()} icon="EX" colors={["#2d6a4f", "#1b4332"]}>
      {report.exercisePrescription.map((item) => (
        <View key={item.title} style={styles.reportExerciseRow}>
          <View style={styles.reportExerciseIcon}>
            <Flame color="#fbbf24" size={16} />
          </View>
          <View style={styles.reportExerciseCopy}>
            <Text style={styles.reportExerciseTitle} numberOfLines={2}>{translateExerciseTitle(item.title, t)}</Text>
            <Text style={styles.reportExerciseMeta} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
              {translateExerciseFrequency(item.frequency, t)} - ~{formatLocalizedNumber(item.caloriesBurned, language)} {t("bodyReport.kcalSession", { defaultValue: "kcal/session" })}
            </Text>
            <Text style={styles.reportExerciseNote} numberOfLines={2}>{translateExerciseNote(item.note, t)}</Text>
          </View>
        </View>
      ))}
      <View style={styles.projectionCard}>
        <Text style={styles.projectionTitle}>{t("bodyReport.weightLossProjection", { defaultValue: "Weight Loss Projection" })}</Text>
        <Text style={styles.projectionText}>
          {t("bodyReport.weightLossProjectionText", {
            weekly: formatLocalizedNumber(report.weeklyWeightLossProjectionKg, language),
            monthly: formatLocalizedNumber(report.monthlyWeightLossProjectionKg, language),
            defaultValue: "{{weekly}} kg/week or {{monthly}} kg/month at the suggested calorie target."
          })}
        </Text>
      </View>
    </ReportCardSection>
  );
}

function ReportField({ icon, label, value, valueColor = bodyReportLight.primary }: { icon: string; label: string; value: string; valueColor?: string }) {
  return (
    <View style={styles.reportField}>
      <View style={styles.reportFieldIcon}>
        <Text style={styles.reportFieldIconText}>{icon}</Text>
      </View>
      <View style={styles.reportFieldCopy}>
        <Text style={styles.reportFieldLabel}>{label}</Text>
        <Text style={[styles.reportFieldValue, { color: valueColor }]} numberOfLines={2}>{value}</Text>
      </View>
    </View>
  );
}

function ReportMetricCard({ icon, label, value, unit, valueColor }: { icon: ReactNode; label: string; value: string; unit: string; valueColor: string }) {
  return (
    <View style={styles.reportMetricCard}>
      <View style={styles.reportMetricHeader}>
        {icon}
        <ReportEducationLabel label={label} textStyle={styles.reportMetricLabel} numberOfLines={2} />
      </View>
      <Text style={[styles.reportMetricValue, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.76}>{value}</Text>
      <Text style={styles.reportMetricUnit} numberOfLines={2}>{unit}</Text>
    </View>
  );
}

function ReportMacroBar({ label, grams, percent, color, language }: { label: string; grams: number; percent: number; color: string; language: string }) {
  return (
    <View style={styles.reportMacroRow}>
      <View style={styles.reportMacroHeader}>
        <ReportEducationLabel label={label} textStyle={styles.reportMacroLabel} />
        <Text style={styles.reportMacroValue}>{formatLocalizedNumber(grams, language)}g ({percent}%)</Text>
      </View>
      <View style={styles.reportMacroTrack}>
        <View style={[styles.reportMacroFill, { width: `${Math.min(Math.max(percent, 0), 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function CompositionMetric({ label, value, progress, color, note }: { label: string; value: string; progress: number; color: string; note?: string }) {
  return (
    <View style={styles.compositionMetric}>
      <View style={styles.compositionMetricHeader}>
        <ReportEducationLabel label={label} textStyle={styles.compositionMetricLabel} />
        <Text style={[styles.compositionMetricValue, { color }]}>{value}</Text>
      </View>
      <View style={styles.compositionMetricTrack}>
        <View style={[styles.compositionMetricFill, { width: `${Math.min(Math.max(progress, 0), 1) * 100}%`, backgroundColor: color }]} />
      </View>
      {note ? <Text style={styles.compositionMetricNote}>{note}</Text> : null}
    </View>
  );
}

function ReportRiskRow({ label, value }: { label: string; value: BodyReportResult["visceralFatRisk"]["level"] }) {
  const { t } = useTranslation();
  const color = getRiskColor(value);

  return (
    <View style={styles.reportRiskRow}>
      <ReportEducationLabel label={label} textStyle={styles.reportRiskLabel} numberOfLines={2} />
      <View style={[styles.reportRiskBadge, { backgroundColor: `${color}24`, borderColor: `${color}66` }]}>
        <Text style={[styles.reportRiskBadgeText, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{translateBodyReportLabel(value, t)}</Text>
      </View>
    </View>
  );
}

function InfoTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={styles.infoTile}>
      <ReportEducationLabel label={label} textStyle={styles.infoLabel} />
      <Text style={styles.infoValue}>{value}</Text>
      {note ? <Text style={styles.infoNote}>{note}</Text> : null}
    </View>
  );
}

function RiskBadge({ label, value }: { label: string; value: BodyReportResult["cardiovascularRisk"] }) {
  const { t } = useTranslation();
  const color = value === "Low" ? "#6ee7b7" : value === "Medium" ? "#ffb300" : "#ff6b6b";

  return (
    <View style={[styles.riskBadge, { borderColor: `${color}55`, backgroundColor: `${color}16` }]}>
      <ReportEducationLabel label={label} textStyle={styles.riskLabel} />
      <Text style={[styles.riskValue, { color }]}>{translateBodyReportLabel(value, t)}</Text>
    </View>
  );
}

function MacroDistribution({ report }: { report: BodyReportResult }) {
  return (
    <View style={styles.macroDistribution}>
      <MacroBar label="Protein" value={report.macroDistribution.protein} color="#cebdff" />
      <MacroBar label="Carbs" value={report.macroDistribution.carbs} color="#47d6ff" />
      <MacroBar label="Fat" value={report.macroDistribution.fat} color="#ffb3b0" />
    </View>
  );
}

function MacroBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macroRow}>
      <Text style={styles.macroLabel}>{label}</Text>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${Math.min(Math.max(value, 0), 100)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.macroPercent}>{value}%</Text>
    </View>
  );
}

function ExercisePlanRow({ item, t, language }: { item: BodyReportResult["exercisePrescription"][number]; t: TranslationFn; language: string }) {
  return (
    <View style={styles.exercisePlanRow}>
      <View style={styles.exercisePlanIcon}>
        <Flame color="#ffb3b0" size={18} />
      </View>
      <View style={styles.exercisePlanCopy}>
        <Text style={styles.exercisePlanTitle}>{translateExerciseTitle(item.title, t)}</Text>
        <Text style={styles.exercisePlanMeta}>{translateExerciseFrequency(item.frequency, t)} - ~{formatLocalizedNumber(item.caloriesBurned, language)} {t("bodyReport.kcalSession", { defaultValue: "kcal/session" })}</Text>
        <Text style={styles.exercisePlanNote}>{translateExerciseNote(item.note, t)}</Text>
      </View>
    </View>
  );
}

function EmptyStateCard({ icon, title, message, onPress }: { icon: string; title: string; message: string; onPress: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={styles.emptyStateContainer}>
      <Text style={styles.emptyStateIcon}>{icon}</Text>
      <Text style={styles.emptyStateTitle}>{title}</Text>
      <Text style={styles.emptyStateMessage}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.emptyStateButton, pressed && styles.pressed]}>
        <Text style={styles.emptyStateButtonText}>{t("bodyReport.addNow", { defaultValue: "Add Now" })}</Text>
      </Pressable>
    </View>
  );
}

function MetricGlassCard({ icon, label, value, unit, valueColor = bodyReportLight.primary }: { icon: React.ReactNode; label: string; value: string; unit: string; valueColor?: string }) {
  return (
    <BlurView intensity={20} tint="light" style={styles.metricCard}>
      <View style={styles.metricHeader}>
        {icon}
        <ReportEducationLabel label={label} textStyle={styles.metricLabel} />
      </View>
      <Text style={[styles.metricValue, { color: valueColor }]}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
    </BlurView>
  );
}

function ReportEducationLabel({ label, textStyle, numberOfLines }: { label: string; textStyle: StyleProp<TextStyle>; numberOfLines?: number }) {
  const term = getBodyReportEducationTerm(label);

  return (
    <View style={styles.reportEducationLabelRow}>
      <Text style={textStyle} numberOfLines={numberOfLines}>{label}</Text>
      {term ? <EducationInfoButton term={term} label={label} compact /> : null}
    </View>
  );
}

function getBodyReportEducationTerm(label: string): EducationTerm | undefined {
  const normalized = label.toLowerCase();
  if (normalized.includes("bmi") || normalized.includes("body mass")) return "bmi";
  if (normalized.includes("bmr")) return "bmr";
  if (normalized.includes("tdee")) return "tdee";
  if (normalized.includes("body fat")) return "bodyFat";
  if (normalized.includes("visceral")) return "visceralFat";
  if (normalized.includes("waist-to-height")) return "waistHeightRatio";
  if (normalized.includes("waist") && normalized.includes("height")) return "waistHeightRatio";
  if (normalized.includes("waist") || normalized.includes("hip")) return "waistHeightRatio";
  if (normalized.includes("risk") || normalized.includes("score")) return "riskScore";
  if (normalized.includes("target calories")) return "targetCalories";
  if (normalized.includes("maintenance")) return "tdee";
  if (normalized.includes("protein")) return "protein";
  if (normalized.includes("carbs")) return "carbs";
  if (normalized.includes("fat")) return "fat";
  if (normalized.includes("weight")) return "weight";
  if (normalized.includes("height")) return "height";
  return undefined;
}

function HistoryRow({ item, previous, onPress }: { item: SavedBodyReport; previous?: SavedBodyReport; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const weightChange = previous ? round(item.weightKg - previous.weightKg) : undefined;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      <BlurView intensity={20} tint="light" style={styles.historyItem}>
        <View style={styles.historyLeft}>
          <Download color={bodyReportLight.accent} size={18} />
          <View>
            <Text style={styles.historyDate}>{formatHistoryDate(item.createdAt, i18n.language)}</Text>
            <Text style={styles.historyDetails}>
              {t("bodyReport.historyMetrics", {
                bmi: formatLocalizedNumber(item.bmi, i18n.language),
                score: formatLocalizedNumber(item.healthScore, i18n.language),
                weight: formatLocalizedNumber(item.weightKg, i18n.language),
                defaultValue: "BMI {{bmi}} • Score {{score}}/100 • {{weight}} kg"
              })}
            </Text>
          </View>
        </View>
        <View style={styles.historyChange}>
          <Text style={[styles.historyChangeText, weightChange !== undefined && weightChange <= 0 ? styles.historyChangeNegative : styles.historyChangePositive]}>
            {weightChange === undefined ? "--" : `${weightChange > 0 ? "+" : ""}${weightChange}kg`}
          </Text>
          <Text style={styles.historyChangeLabel}>{t("bodyReport.vsCurrent", { defaultValue: "vs previous" })}</Text>
        </View>
      </BlurView>
    </Pressable>
  );
}

function createInitialForm(profile: ReturnType<typeof useProfile>["profile"]): BodyReportForm {
  const draft = buildBodyReportInputFromProfile(profile);

  return {
    heightCm: draft.heightCm ? `${draft.heightCm}` : "",
    weightKg: draft.weightKg ? `${draft.weightKg}` : "",
    age: draft.age ? `${draft.age}` : "",
    gender: draft.gender ?? "other",
    activityLevel: draft.activityLevel ?? "sedentary",
    waistCm: "",
    hipCm: "",
    bodyFatPercent: "",
    workoutDaysPerWeek: ""
  };
}

function parseForm(form: BodyReportForm): BodyReportInput {
  const input = {
    heightCm: toPositiveNumber(form.heightCm, "Height"),
    weightKg: toPositiveNumber(form.weightKg, "Weight"),
    age: Math.round(toPositiveNumber(form.age, "Age")),
    gender: form.gender,
    activityLevel: form.activityLevel,
    waistCm: toPositiveNumber(form.waistCm, "Waist"),
    hipCm: toOptionalNumber(form.hipCm),
    bodyFatPercent: toOptionalNumber(form.bodyFatPercent),
    workoutDaysPerWeek: toOptionalNumber(form.workoutDaysPerWeek)
  };

  if (input.heightCm < 80 || input.heightCm > 250) {
    throw new Error("Height should be between 80 cm and 250 cm.");
  }
  if (input.weightKg < 25 || input.weightKg > 350) {
    throw new Error("Weight should be between 25 kg and 350 kg.");
  }
  if (input.age < 13 || input.age > 100) {
    throw new Error("Age should be between 13 and 100.");
  }

  return input;
}

function toPositiveNumber(value: string, label: string) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} is required.`);
  }
  return parsed;
}

function toOptionalNumber(value: string) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function formatHistoryDate(value: string, language: string) {
  return formatLocalizedDate(new Date(value), language, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function createHistoryDateRange(filter: HistoryDateFilter): BodyReportHistoryDateRange {
  const range: BodyReportHistoryDateRange = {};

  if (filter.from) {
    range.from = startOfLocalDay(filter.from).toISOString();
  }

  if (filter.to) {
    range.to = endOfLocalDay(filter.to).toISOString();
  }

  return range;
}

function formatDateDisplay(date: Date, language: string) {
  return formatLocalizedDate(date, language, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function formatDateRangeDisplay(filter: HistoryDateFilter, language: string, t: TranslationFn) {
  if (filter.from && filter.to) {
    const sameYear = filter.from.getFullYear() === filter.to.getFullYear();
    const from = formatLocalizedDate(filter.from, language, {
      month: "short",
      day: "numeric",
      year: sameYear ? undefined : "numeric"
    });
    const to = formatLocalizedDate(filter.to, language, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
    return `${from} - ${to}`;
  }

  if (filter.from) {
    return t("bodyReport.fromDateValue", {
      date: formatDateDisplay(filter.from, language),
      defaultValue: "From {{date}}"
    });
  }

  if (filter.to) {
    return t("bodyReport.untilDateValue", {
      date: formatDateDisplay(filter.to, language),
      defaultValue: "Until {{date}}"
    });
  }

  return t("bodyReport.allDates", { defaultValue: "All dates" });
}

function startOfLocalDay(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfLocalDay(value: Date) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}

function getRecommendationTitle(index: number, t: TranslationFn) {
  if (index === 0) {
    return t("bodyReport.nutritionFocus", { defaultValue: "Nutrition Focus" });
  }
  if (index === 1) {
    return t("bodyReport.bodyCompositionShort", { defaultValue: "Body Composition" });
  }
  return t("bodyReport.trendTracking", { defaultValue: "Trend Tracking" });
}

function translateRecommendation(recommendation: string, t: TranslationFn) {
  if (recommendation.includes("Maintain your current range")) {
    return t("bodyReport.recommendationMaintain", { defaultValue: recommendation });
  }
  if (recommendation.includes("Aim for a gentle surplus")) {
    const tdee = recommendation.match(/estimated (\d+) kcal/)?.[1] ?? "";
    return t("bodyReport.recommendationSurplus", { tdee, defaultValue: recommendation });
  }
  if (recommendation.includes("gradual calorie target below")) {
    const tdee = recommendation.match(/estimated (\d+) kcal/)?.[1] ?? "";
    return t("bodyReport.recommendationDeficit", { tdee, defaultValue: recommendation });
  }
  if (recommendation.includes("Use body fat percentage as a trend metric")) {
    return t("bodyReport.recommendationBodyFatTrend", { defaultValue: recommendation });
  }
  if (recommendation.includes("Add body fat percentage later")) {
    return t("bodyReport.recommendationAddBodyFat", { defaultValue: recommendation });
  }
  if (recommendation.includes("Track waist circumference monthly")) {
    return t("bodyReport.recommendationTrackWaist", { defaultValue: recommendation });
  }
  if (recommendation.includes("Consider adding waist circumference")) {
    return t("bodyReport.recommendationAddWaist", { defaultValue: recommendation });
  }
  if (recommendation.includes("Use this as a planning signal")) {
    return t("bodyReport.recommendationRiskSignal", { defaultValue: recommendation });
  }
  return recommendation;
}

function translateExerciseTitle(title: string, t: TranslationFn) {
  if (title === "Strength training") return t("bodyReport.strengthTraining", { defaultValue: title });
  if (title === "Zone 2 cardio") return t("bodyReport.zone2Cardio", { defaultValue: title });
  if (title === "Daily movement") return t("bodyReport.dailyMovement", { defaultValue: title });
  return title;
}

function translateExerciseNote(note: string, t: TranslationFn) {
  if (note.includes("Prioritize full-body")) return t("bodyReport.prioritizeFullBody", { defaultValue: note });
  if (note.includes("Keep the effort conversational")) return t("bodyReport.keepEffortConversational", { defaultValue: note });
  if (note.includes("Short walks after meals")) return t("bodyReport.shortWalks", { defaultValue: note });
  return note;
}

function translateExerciseFrequency(frequency: string, t: TranslationFn) {
  const daysMatch = frequency.match(/^(\d+(?:-\d+)?) days\/week$/);
  if (daysMatch) {
    return t("bodyReport.daysPerWeek", { count: daysMatch[1], defaultValue: "{{count}} days/week" });
  }
  if (frequency === "Most days") {
    return t("bodyReport.mostDays", { defaultValue: "Most days" });
  }
  return frequency;
}

function translateBodyReportLabel(value: string, t: TranslationFn) {
  const normalized = value.replace(/\s+/g, "");
  return t(`bodyReport.labels.${normalized}`, { defaultValue: value });
}

function getRiskColor(value: BodyReportResult["visceralFatRisk"]["level"]) {
  if (value === "Low") {
    return "#34d399";
  }
  if (value === "Medium") {
    return "#fbbf24";
  }
  if (value === "High") {
    return "#f87171";
  }
  return "#6b7280";
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    backgroundColor: bodyReportLight.background,
    paddingHorizontal: 0
  },
  keyboardShell: {
    flex: 1
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: bodyReportLight.background
  },
  loadingText: {
    marginTop: 12,
    color: bodyReportLight.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 14
  },
  scrollContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 150
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    paddingBottom: 10
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  avatarContainer: {
    width: 40,
    height: 40,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    borderRadius: 999
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  headerTitle: {
    flex: 1,
    color: bodyReportLight.primary,
    fontSize: 20,
    fontFamily: "ManropeExtraBold",
    lineHeight: 26
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  titleContainer: {
    marginTop: 8,
    marginBottom: 16
  },
  title: {
    color: bodyReportLight.primary,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 34,
    marginBottom: 4
  },
  subtitle: {
    color: bodyReportLight.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  noticeCard: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    borderRadius: 14,
    backgroundColor: "rgba(107,56,212,0.08)",
    padding: 12,
    marginBottom: 14
  },
  noticeText: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamProBold",
    lineHeight: 18
  },
  profileSummaryCard: {
    minHeight: 96,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 22,
    backgroundColor: bodyReportLight.card,
    marginBottom: 20,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 5
  },
  profileSummaryAvatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 14,
    flexShrink: 0
  },
  profileSummaryImage: {
    width: "100%",
    height: "100%"
  },
  profileSummaryCopy: {
    flex: 1,
    minWidth: 0
  },
  profileSummaryLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.3,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  profileSummaryName: {
    color: bodyReportLight.primary,
    fontSize: 16,
    fontFamily: "ManropeBold",
    lineHeight: 21,
    marginTop: 2
  },
  profileSummaryMeta: {
    color: bodyReportLight.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamPro",
    lineHeight: 18,
    marginTop: 1
  },
  profileVerifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4
  },
  profileVerifiedText: {
    color: bodyReportLight.success,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16
  },
  exportOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 104,
    alignItems: "center",
    zIndex: 40
  },
  exportOverlayCard: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.24)",
    borderRadius: 999,
    backgroundColor: "rgba(33,30,40,0.78)",
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  exportOverlayText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.2,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  inputCard: {
    gap: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 24,
    backgroundColor: bodyReportLight.card,
    padding: 20,
    marginBottom: 16,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  inputSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  sectionSubtitle: {
    color: bodyReportLight.primary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  requiredHint: {
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  inputRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  inputHalf: {
    flex: 1,
    flexBasis: "47%",
    minWidth: 0,
    gap: 5
  },
  genderField: {
    width: "100%",
    flexBasis: "100%",
    minWidth: 0,
    gap: 5
  },
  inputLabelRow: {
    minHeight: 28,
    justifyContent: "flex-start",
    alignItems: "flex-start",
    gap: 0,
    marginLeft: 4,
    paddingTop: 1
  },
  inputLabel: {
    flexShrink: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.35,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  optionalLabel: {
    color: "rgba(100,116,139,0.64)",
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 0.45,
    lineHeight: 11,
    textTransform: "uppercase"
  },
  inputWell: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  input: {
    color: bodyReportLight.primary,
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22,
    padding: 0
  },
  genderContainer: {
    minHeight: 48,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    padding: 4
  },
  genderRail: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 5
  },
  genderOption: {
    flex: 0,
    minWidth: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 6
  },
  genderOptionWide: {
    minWidth: 106
  },
  genderOptionActive: {
    borderWidth: 1,
    borderColor: bodyReportLight.accent,
    backgroundColor: "rgba(59,130,246,0.12)"
  },
  genderOptionText: {
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  genderOptionTextActive: {
    color: bodyReportLight.accent
  },
  optionSection: {
    gap: 10
  },
  activityOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  activityChip: {
    minHeight: 42,
    flexGrow: 1,
    flexBasis: "47%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 999,
    backgroundColor: "#F8FAFC"
  },
  activityChipActive: {
    borderColor: bodyReportLight.primary,
    backgroundColor: bodyReportLight.primary
  },
  activityChipText: {
    color: bodyReportLight.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    textAlign: "center",
    textTransform: "uppercase"
  },
  activityChipTextActive: {
    color: "#ffffff"
  },
  motivationalNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "rgba(108,60,225,0.08)"
  },
  motivationalIcon: {
    fontSize: 16
  },
  motivationalText: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  generateButton: {
    height: 48,
    overflow: "hidden",
    borderRadius: 12
  },
  generateGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  generateText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22
  },
  resultsContainer: {
    gap: 16,
    marginTop: 8
  },
  bmiHeroCard: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 4,
    borderBottomColor: bodyReportLight.accent,
    borderRadius: 24,
    backgroundColor: bodyReportLight.card,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 5
  },
  bmiHeroLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.3,
    lineHeight: 17,
    textTransform: "uppercase"
  },
  bmiHeroValue: {
    color: bodyReportLight.primary,
    fontSize: 48,
    fontFamily: "ManropeExtraBold",
    lineHeight: 56,
    marginTop: 4
  },
  bmiHeroStatus: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999
  },
  bmiHeroStatusText: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  summaryMetricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  summaryMetricCard: {
    flexGrow: 1,
    flexBasis: "47%",
    minWidth: "47%",
    minHeight: 116,
    justifyContent: "center",
    padding: 14,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 18,
    backgroundColor: bodyReportLight.card,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4
  },
  summaryMetricLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.3,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  reportEducationLabelRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5
  },
  summaryMetricValue: {
    color: bodyReportLight.primary,
    fontSize: 20,
    fontFamily: "ManropeBold",
    lineHeight: 28,
    marginTop: 2
  },
  summaryMetricUnit: {
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro"
  },
  summaryMetricTrend: {
    fontSize: 11,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16,
    marginTop: 4
  },
  riskSummarySection: {
    gap: 10
  },
  bodyReportSectionTitle: {
    color: bodyReportLight.primary,
    fontSize: 16,
    fontFamily: "ManropeBold",
    lineHeight: 21,
    marginBottom: 2
  },
  riskSummaryItem: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderLeftWidth: 4,
    borderRadius: 14,
    backgroundColor: bodyReportLight.card,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 3
  },
  riskSummaryLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  riskSummaryIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10
  },
  riskSummaryCopy: {
    flex: 1,
    minWidth: 0
  },
  riskSummaryTitle: {
    color: bodyReportLight.primary,
    fontSize: 14,
    fontFamily: "ManropeBold",
    lineHeight: 18
  },
  riskSummarySubtitle: {
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 16,
    marginTop: 2
  },
  riskSummaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999
  },
  riskSummaryTagText: {
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  aiSummaryCard: {
    gap: 10,
    paddingHorizontal: 22,
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    borderRadius: 24,
    backgroundColor: bodyReportLight.card,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 4
  },
  aiSummaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2
  },
  aiSummaryTitle: {
    color: bodyReportLight.primary,
    fontSize: 16,
    fontFamily: "ManropeBold",
    lineHeight: 21
  },
  aiSummaryTip: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(10,30,61,0.06)"
  },
  aiSummaryText: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 14,
    fontFamily: "BeVietnamPro",
    lineHeight: 21
  },
  reportActionStack: {
    gap: 10
  },
  reportPrimaryAction: {
    minHeight: 50,
    overflow: "hidden",
    borderRadius: 14,
    shadowColor: bodyReportLight.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 5
  },
  reportActionGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  reportPrimaryActionText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  reportSecondaryAction: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 14,
    backgroundColor: "rgba(59,130,246,0.06)"
  },
  reportSecondaryActionText: {
    color: bodyReportLight.accent,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  professionalReport: {
    gap: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.72)",
    padding: 14,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 3
  },
  professionalReportHeader: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 18,
    padding: 18
  },
  reportLogo: {
    width: 62,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.26)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.16)"
  },
  reportLogoText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 20
  },
  reportHeaderCopy: {
    flex: 1,
    minWidth: 0
  },
  reportHeaderTitle: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  reportHeaderMeta: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
    lineHeight: 16,
    marginTop: 4,
    textTransform: "uppercase"
  },
  reportTwoColumnRow: {
    gap: 14
  },
  reportColumn: {
    width: "100%",
    gap: 14
  },
  reportCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 16,
    backgroundColor: bodyReportLight.card
  },
  reportCardHeader: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 9
  },
  reportCardIcon: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    opacity: 0.86
  },
  reportCardTitle: {
    flex: 1,
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.45,
    lineHeight: 15
  },
  reportCardBody: {
    gap: 10,
    overflow: "hidden",
    backgroundColor: bodyReportLight.card,
    padding: 16
  },
  reportField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    padding: 10,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportFieldIcon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "rgba(59,130,246,0.1)"
  },
  reportFieldIconText: {
    color: bodyReportLight.accent,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 12
  },
  reportFieldCopy: {
    flex: 1,
    minWidth: 0
  },
  reportFieldLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.45,
    lineHeight: 12,
    textTransform: "uppercase"
  },
  reportFieldValue: {
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17,
    marginTop: 2
  },
  reportMetricGrid: {
    flexDirection: "row",
    gap: 10
  },
  reportMetricCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 122,
    justifyContent: "center",
    padding: 14,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportMetricHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 5
  },
  reportMetricLabel: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 8.5,
    fontWeight: "900",
    lineHeight: 11,
    textTransform: "uppercase"
  },
  reportMetricValue: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25,
    marginTop: 2
  },
  reportMetricUnit: {
    color: bodyReportLight.textSecondary,
    fontSize: 8.5,
    fontWeight: "800",
    lineHeight: 11,
    marginTop: 1,
    textTransform: "uppercase"
  },
  reportMacroStack: {
    gap: 10
  },
  reportMacroRow: {
    gap: 5
  },
  reportMacroHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10
  },
  reportMacroLabel: {
    color: bodyReportLight.primary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  reportMacroValue: {
    color: bodyReportLight.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    textAlign: "right"
  },
  reportMacroTrack: {
    height: 8,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E2E8F0"
  },
  reportMacroFill: {
    height: "100%",
    borderRadius: 999
  },
  reportRecommendationItem: {
    flexDirection: "row",
    gap: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportRecommendationAccent: {
    width: 4,
    borderRadius: 999
  },
  reportRecommendationCopy: {
    flex: 1,
    minWidth: 0
  },
  reportRecommendationTitle: {
    color: bodyReportLight.primary,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  reportRecommendationText: {
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: 3
  },
  reportShareButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 12,
    backgroundColor: "rgba(59,130,246,0.08)",
    marginTop: 2
  },
  reportShareText: {
    color: bodyReportLight.accent,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.3,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  rangeHero: {
    gap: 8
  },
  rangeValue: {
    color: bodyReportLight.primary,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 31
  },
  reportBmiBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 999
  },
  reportBmiBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  reportBmiScale: {
    gap: 8,
    marginTop: 6
  },
  reportBmiScaleTrack: {
    height: 12,
    flexDirection: "row",
    position: "relative",
    overflow: "visible",
    borderRadius: 999
  },
  reportBmiSegment: {
    flex: 1
  },
  reportBmiMarker: {
    position: "absolute",
    top: -10,
    width: 42,
    height: 31,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -21,
    borderWidth: 2,
    borderRadius: 999,
    backgroundColor: bodyReportLight.card
  },
  reportBmiMarkerText: {
    color: bodyReportLight.primary,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 12
  },
  reportBmiLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4
  },
  reportBmiLabel: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 8,
    fontWeight: "800",
    lineHeight: 10,
    textAlign: "center",
    textTransform: "uppercase"
  },
  compositionMetric: {
    gap: 5,
    padding: 10,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  compositionMetricHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10
  },
  compositionMetricLabel: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  compositionMetricValue: {
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  compositionMetricTrack: {
    height: 7,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E2E8F0"
  },
  compositionMetricFill: {
    height: "100%",
    borderRadius: 999
  },
  compositionMetricNote: {
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 13
  },
  reportRiskRow: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportRiskLabel: {
    flex: 1,
    minWidth: 0,
    color: bodyReportLight.textSecondary,
    fontSize: 10.5,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  reportRiskBadge: {
    minWidth: 74,
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 999
  },
  reportRiskBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  reportHealthScoreCard: {
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportHealthScoreHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8
  },
  reportHealthScoreValue: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  reportHealthScoreLabel: {
    flex: 1,
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textAlign: "right",
    textTransform: "uppercase"
  },
  reportHealthScoreTrack: {
    height: 8,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E2E8F0"
  },
  reportHealthScoreFill: {
    height: "100%",
    borderRadius: 999
  },
  reportExerciseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  reportExerciseIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "rgba(251,191,36,0.13)"
  },
  reportExerciseCopy: {
    flex: 1,
    minWidth: 0
  },
  reportExerciseTitle: {
    color: bodyReportLight.primary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  reportExerciseMeta: {
    color: bodyReportLight.accent,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginTop: 2
  },
  reportExerciseNote: {
    color: bodyReportLight.textSecondary,
    fontSize: 11.5,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: 4
  },
  reportCompletionCta: {
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 16,
    padding: 18
  },
  professionalReportFooter: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: bodyReportLight.border,
    paddingTop: 14,
    paddingHorizontal: 4,
    paddingBottom: 2
  },
  reportFooterBrand: {
    color: bodyReportLight.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.2,
    lineHeight: 15,
    textAlign: "center"
  },
  reportFooterDisclaimer: {
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "600",
    lineHeight: 14,
    textAlign: "center"
  },
  legacyReportHidden: {
    display: "none"
  },
  sectionLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  reportSectionCard: {
    gap: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 18
  },
  reportSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  reportSectionTitle: {
    flex: 1,
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  reportDate: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14,
    textAlign: "right",
    textTransform: "uppercase"
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  compositionGrid: {
    gap: 10
  },
  infoTile: {
    minWidth: "30%",
    flexGrow: 1,
    flexBasis: "30%",
    gap: 3,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.035)"
  },
  infoLabel: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  infoValue: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  infoNote: {
    color: "#cebdff",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14
  },
  bmiCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 20
  },
  bmiContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  bmiLeft: {
    flex: 1,
    minWidth: 0,
    marginRight: 16
  },
  bmiLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  bmiValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4
  },
  bmiValue: {
    color: "#cebdff",
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 39
  },
  bmiBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 999
  },
  bmiBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  bmiProgressContainer: {
    marginTop: 12
  },
  bmiProgressTrack: {
    height: 4,
    overflow: "hidden",
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  bmiProgressFill: {
    height: "100%",
    borderRadius: 2
  },
  bmiProgressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5
  },
  bmiProgressLabel: {
    color: "rgba(255,255,255,0.34)",
    fontSize: 8,
    fontWeight: "800",
    lineHeight: 10,
    textTransform: "uppercase"
  },
  bmiCircle: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.03)"
  },
  bmiCircleValue: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  metricsRow: {
    flexDirection: "row",
    gap: 16
  },
  metricCard: {
    flex: 1,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 16
  },
  metricHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4
  },
  metricLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  metricValue: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  metricUnit: {
    color: "rgba(255,255,255,0.36)",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13,
    marginTop: 2,
    textTransform: "uppercase"
  },
  riskRow: {
    gap: 10
  },
  riskBadge: {
    gap: 4,
    padding: 14,
    borderWidth: 1,
    borderRadius: 12
  },
  riskLabel: {
    color: "rgba(255,255,255,0.52)",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  riskValue: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  healthScoreCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.22)",
    borderRadius: 14,
    backgroundColor: "rgba(108,60,225,0.12)"
  },
  healthScore: {
    color: "#cebdff",
    fontSize: 34,
    fontWeight: "900",
    lineHeight: 40
  },
  healthScoreLabel: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  macroDistribution: {
    gap: 10
  },
  macroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  macroLabel: {
    width: 62,
    color: "#cbc3d7",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  macroTrack: {
    flex: 1,
    height: 7,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  macroFill: {
    height: "100%",
    borderRadius: 999
  },
  macroPercent: {
    width: 38,
    color: "rgba(255,255,255,0.48)",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textAlign: "right"
  },
  exercisePlanRow: {
    flexDirection: "row",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.035)"
  },
  exercisePlanIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  exercisePlanCopy: {
    flex: 1,
    minWidth: 0
  },
  exercisePlanTitle: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  exercisePlanMeta: {
    color: "#cebdff",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginTop: 2
  },
  exercisePlanNote: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: 4
  },
  projectionCard: {
    gap: 4,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(71,214,255,0.18)",
    borderRadius: 12,
    backgroundColor: "rgba(71,214,255,0.08)"
  },
  projectionTitle: {
    color: "#47d6ff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  projectionText: {
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  emptyStateContainer: {
    alignItems: "center",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    borderStyle: "dashed",
    backgroundColor: "rgba(255,255,255,0.03)",
    marginTop: 2
  },
  emptyStateIcon: {
    fontSize: 28,
    marginBottom: 6
  },
  emptyStateTitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18,
    marginBottom: 4,
    textAlign: "center"
  },
  emptyStateMessage: {
    color: "rgba(255,255,255,0.36)",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginBottom: 10,
    textAlign: "center"
  },
  emptyStateButton: {
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.24)",
    borderRadius: 8,
    backgroundColor: "rgba(108,60,225,0.16)"
  },
  emptyStateButtonText: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  recommendationsCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 20
  },
  recommendationsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  recommendationsTitle: {
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24
  },
  recommendationItem: {
    flexDirection: "row",
    gap: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.025)",
    marginBottom: 12
  },
  recommendationIconContainer: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "rgba(108,60,225,0.15)"
  },
  recommendationIconContainerBlue: {
    backgroundColor: "rgba(71,214,255,0.15)"
  },
  recommendationCopy: {
    flex: 1,
    minWidth: 0
  },
  recommendationTitle: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 19
  },
  recommendationDesc: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: 2
  },
  shareButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 8,
    marginTop: 8
  },
  shareText: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.3,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  completionCta: {
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.18)",
    borderRadius: 16,
    backgroundColor: "rgba(108,60,225,0.08)",
    padding: 18
  },
  completionTitle: {
    color: "#e7e0ee",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22,
    textAlign: "center"
  },
  completionText: {
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center"
  },
  historyContainer: {
    gap: 8,
    marginTop: 16
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  historyHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  historyCount: {
    color: "rgba(100,116,139,0.76)",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14,
    marginTop: 2,
    textTransform: "uppercase"
  },
  historyIconButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  historyFilterButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  historyFilterText: {
    color: bodyReportLight.accent,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  historyFilterSummary: {
    color: bodyReportLight.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    marginTop: -2
  },
  historyViewAll: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  historyItem: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: bodyReportLight.card,
    padding: 16,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 3
  },
  historyLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  historyDate: {
    color: bodyReportLight.primary,
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21
  },
  historyDetails: {
    color: bodyReportLight.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
    marginTop: 2
  },
  historyChange: {
    alignItems: "flex-end"
  },
  historyChangeText: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  historyChangeNegative: {
    color: "#ff6b6b"
  },
  historyChangePositive: {
    color: "#00f5a0"
  },
  historyChangeLabel: {
    color: bodyReportLight.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  modalScrim: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.28)"
  },
  filterModal: {
    gap: 18,
    overflow: "hidden",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    backgroundColor: "rgba(255,255,255,0.96)",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28
  },
  filterModalExpanded: {
    minHeight: "84%"
  },
  modalHandle: {
    alignSelf: "center",
    width: 48,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#CBD5E1"
  },
  filterModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  modalHeaderRight: {
    flexDirection: "row",
    gap: 8
  },
  filterModalTitle: {
    flex: 1,
    color: bodyReportLight.primary,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  filterFields: {
    gap: 14
  },
  filterField: {
    gap: 7
  },
  datePickerButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  datePickerText: {
    flex: 1,
    color: "rgba(100,116,139,0.6)",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20
  },
  datePickerTextSelected: {
    color: bodyReportLight.primary
  },
  dateClearButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "rgba(15,23,42,0.06)"
  },
  dateRangePreview: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.18)",
    borderRadius: 12,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  dateRangeText: {
    color: bodyReportLight.accent,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
    textAlign: "center"
  },
  filterActions: {
    flexDirection: "row",
    gap: 12
  },
  filterSecondaryButton: {
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC"
  },
  filterSecondaryText: {
    color: bodyReportLight.textSecondary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  filterPrimaryButton: {
    minHeight: 48,
    flex: 1,
    overflow: "hidden",
    borderRadius: 12
  },
  filterPrimaryGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  filterPrimaryText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  pickerScrim: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,30,61,0.32)",
    padding: 16
  },
  pickerSheet: {
    gap: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.98)",
    padding: 18,
    shadowColor: bodyReportLight.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 36,
    elevation: 8
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  pickerTitle: {
    flex: 1,
    color: bodyReportLight.primary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  pickerPreview: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.16)",
    borderRadius: 14,
    backgroundColor: "rgba(59,130,246,0.08)",
    paddingHorizontal: 12
  },
  pickerPreviewText: {
    color: bodyReportLight.accent,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  pickerActions: {
    flexDirection: "row",
    gap: 12
  },
  pickerCancelButton: {
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: bodyReportLight.border,
    borderRadius: 14,
    backgroundColor: "#F8FAFC"
  },
  pickerCancelText: {
    color: bodyReportLight.textSecondary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  pickerDoneButton: {
    minHeight: 48,
    flex: 1,
    overflow: "hidden",
    borderRadius: 14
  },
  pickerDoneGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  pickerDoneText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  bottomSpacer: {
    height: 40
  },
  disabled: {
    opacity: 0.5
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }]
  }
});
