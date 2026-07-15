import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, Download, Flame, HeartPulse, Ruler, Scale, Share2, Sparkles, Target, UserRound, Zap } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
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
  bodyFatPercent: string;
};

const avatarUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuB7GaVgk387EmW1ILd5SBQfGSer83Un1fIO_Z_gDMgojszuF12PpMVLKwHEOh1gZbQj9szLjjFBLZKSPLRsyc80IEb4xykgwoNacanSb1WucuyRhc2b_hzZh_9hq7BJ2EgSOfdWchHMVSVRFnVzbaWbPxpBZS3yTR4sgYMfKugvRxC28a9cKKnfgbQW93mJkbgDDBmx8643XvA7CNqHQl639W7fuM59sIdeTK8ALtu74KYGXukPo3_dt28zMejdZFIVve7opJsRLBY";

const genderOptions: Array<{ id: Gender; labelKey: string }> = [
  { id: "male", labelKey: "bodyReport.male" },
  { id: "female", labelKey: "bodyReport.female" },
  { id: "other", labelKey: "bodyReport.preferNot" }
];

export function BodyReportScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile } = useProfile();
  const [form, setForm] = useState<BodyReportForm>(() => createInitialForm(profile));
  const [report, setReport] = useState<BodyReportResult>();
  const [history, setHistory] = useState<SavedBodyReport[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  const canGenerate = Boolean(form.heightCm && form.weightKg && form.age && form.gender && form.activityLevel);
  const bmiProgress = useMemo(() => report ? Math.min(Math.max((report.bmi - 10) / 30, 0), 1) : 0, [report]);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }

    setLoadingHistory(true);
    try {
      setHistory(await getBodyReportHistory(user.id));
    } catch (error) {
      setNotice(getErrorMessage(error, t("bodyReport.historyLoadFailed", { defaultValue: "Could not load report history." })));
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleGenerate() {
    setNotice(undefined);

    try {
      const input = parseForm(form);
      const nextReport = generateBodyReport(input);
      setReport(nextReport);

      if (user) {
        setSaving(true);
        const saved = await saveBodyReport(user.id, nextReport);
        if (saved) {
          setHistory((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 6));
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
    setNotice(undefined);

    try {
      const exportMessage = await exportBodyReportPdf(report, profile);
      setNotice(exportMessage);
      keepBodyReportFocused();
    } catch (error) {
      setNotice(getErrorMessage(error, t("bodyReport.exportFailed", { defaultValue: "Could not export body report." })));
      keepBodyReportFocused();
    } finally {
      setExporting(false);
    }
  }

  function keepBodyReportFocused() {
    const state = navigation.getState();
    const activeRoute = state.routes[state.index];
    if (activeRoute?.name !== "BodyReport") {
      navigation.navigate("BodyReport");
    }
  }

  function updateField<K extends keyof BodyReportForm>(key: K, value: BodyReportForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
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
      bodyFatPercent: item.bodyFatPercent ? `${item.bodyFatPercent}` : ""
    });
    setNotice(t("bodyReport.loadedSaved", { defaultValue: "Loaded saved body report." }));
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <ChevronLeft color="#cebdff" size={20} />
            </Pressable>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            </View>
            <Text style={styles.headerTitle}>{t("appName")}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
            <Bell color="#cebdff" size={19} />
          </Pressable>
        </View>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>{t("bodyReport.title")}</Text>
          <Text style={styles.subtitle}>{t("bodyReport.subtitle")}</Text>
        </View>

        {notice ? (
          <BlurView intensity={18} tint="dark" style={styles.noticeCard}>
            <Sparkles color="#cebdff" size={18} />
            <Text style={styles.noticeText}>{notice}</Text>
          </BlurView>
        ) : null}

        <BlurView intensity={20} tint="dark" style={styles.inputCard}>
          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.height")} value={form.heightCm} placeholder="180" onChangeText={(value) => updateField("heightCm", value)} />
            <ReportInput label={t("bodyReport.weight")} value={form.weightKg} placeholder="82.5" onChangeText={(value) => updateField("weightKg", value)} />
          </View>

          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.age")} value={form.age} placeholder="28" onChangeText={(value) => updateField("age", value)} />
            <View style={styles.inputHalf}>
              <Text style={styles.inputLabel}>{t("bodyReport.gender")}</Text>
              <View style={styles.genderContainer}>
                {genderOptions.map((option) => (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: form.gender === option.id }}
                    onPress={() => updateField("gender", option.id)}
                    style={({ pressed }) => [styles.genderOption, form.gender === option.id && styles.genderOptionActive, pressed && styles.pressed]}
                  >
                    <Text style={[styles.genderOptionText, form.gender === option.id && styles.genderOptionTextActive]} numberOfLines={1}>
                      {t(option.labelKey)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.inputRow}>
            <ReportInput label={t("bodyReport.waist")} value={form.waistCm} placeholder="84" onChangeText={(value) => updateField("waistCm", value)} />
            <ReportInput label={t("bodyReport.bodyFat")} value={form.bodyFatPercent} placeholder="18" onChangeText={(value) => updateField("bodyFatPercent", value)} />
          </View>

          <View style={styles.optionSection}>
            <Text style={styles.inputLabel}>{t("onboarding.activityTitle")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activityOptions}>
              {bodyReportActivityOptions.map((option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: form.activityLevel === option.id }}
                  onPress={() => updateField("activityLevel", option.id)}
                  style={({ pressed }) => [styles.activityChip, form.activityLevel === option.id && styles.activityChipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.activityChipText, form.activityLevel === option.id && styles.activityChipTextActive]}>{t(`activityLevels.${option.id}`, { defaultValue: option.label })}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <Pressable accessibilityRole="button" disabled={!canGenerate || saving} onPress={handleGenerate} style={[styles.generateButton, (!canGenerate || saving) && styles.disabled]}>
            <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.generateGradient}>
              {saving ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.generateText}>{t("bodyReport.generateReport")}</Text>}
            </LinearGradient>
          </Pressable>
        </BlurView>

        {report ? (
          <View style={styles.resultsContainer}>
            <Text style={styles.sectionLabel}>{t("bodyReport.latestAnalysis")}</Text>

            <BlurView intensity={20} tint="dark" style={styles.bmiCard}>
              <View style={styles.bmiContent}>
                <View style={styles.bmiLeft}>
                  <Text style={styles.bmiLabel}>{t("bodyReport.bmi")}</Text>
                  <View style={styles.bmiValueRow}>
                    <Text style={styles.bmiValue}>{report.bmi}</Text>
                    <View style={[styles.bmiBadge, { backgroundColor: `${report.bmiColor}22`, borderColor: `${report.bmiColor}66` }]}>
                      <Text style={[styles.bmiBadgeText, { color: report.bmiColor }]}>{report.bmiCategory}</Text>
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

            <BlurView intensity={20} tint="dark" style={styles.recommendationsCard}>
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
                    <Text style={styles.recommendationTitle}>{getRecommendationTitle(index)}</Text>
                    <Text style={styles.recommendationDesc}>{recommendation}</Text>
                  </View>
                </View>
              ))}
              <Pressable accessibilityRole="button" disabled={exporting} onPress={handleExport} style={({ pressed }) => [styles.shareButton, exporting && styles.disabled, pressed && styles.pressed]}>
                <Share2 color="#cbc3d7" size={17} />
                <Text style={styles.shareText}>{exporting ? t("progress.preparing", { defaultValue: "Preparing..." }) : t("bodyReport.shareReport")}</Text>
              </Pressable>
            </BlurView>
          </View>
        ) : null}

        <View style={styles.historyContainer}>
          <View style={styles.historyHeader}>
            <Text style={styles.sectionLabel}>{t("bodyReport.history")}</Text>
            <Text style={styles.historyViewAll}>{t("common.viewAll")}</Text>
          </View>

          {loadingHistory ? (
            <BlurView intensity={20} tint="dark" style={styles.historyItem}>
              <ActivityIndicator color="#cebdff" />
              <Text style={styles.historyDetails}>{t("common.loading")}</Text>
            </BlurView>
          ) : history.length ? (
            history.map((item, index) => (
              <HistoryRow key={item.id} item={item} previous={history[index + 1]} onPress={() => selectHistoryItem(item)} />
            ))
          ) : (
            <BlurView intensity={20} tint="dark" style={styles.historyItem}>
              <Text style={styles.historyDetails}>{t("bodyReport.generateFirst")}</Text>
            </BlurView>
          )}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </AppScreen>
  );
}

function ReportInput({ label, value, placeholder, onChangeText }: { label: string; value: string; placeholder: string; onChangeText: (value: string) => void }) {
  return (
    <View style={styles.inputHalf}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputWell}>
        <TextInput
          keyboardType="numeric"
          value={value}
          onChangeText={(nextValue) => onChangeText(nextValue.replace(/[^\d.]/g, ""))}
          placeholder={placeholder}
          placeholderTextColor="rgba(255,255,255,0.3)"
          style={styles.input}
        />
      </View>
    </View>
  );
}

function MetricGlassCard({ icon, label, value, unit, valueColor = "#e7e0ee" }: { icon: React.ReactNode; label: string; value: string; unit: string; valueColor?: string }) {
  return (
    <BlurView intensity={20} tint="dark" style={styles.metricCard}>
      <View style={styles.metricHeader}>
        {icon}
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text style={[styles.metricValue, { color: valueColor }]}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
    </BlurView>
  );
}

function HistoryRow({ item, previous, onPress }: { item: SavedBodyReport; previous?: SavedBodyReport; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const weightChange = previous ? round(item.weightKg - previous.weightKg) : undefined;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      <BlurView intensity={20} tint="dark" style={styles.historyItem}>
        <View style={styles.historyLeft}>
          <Download color="#cebdff" size={18} />
          <View>
            <Text style={styles.historyDate}>{formatHistoryDate(item.createdAt, i18n.language)}</Text>
            <Text style={styles.historyDetails}>{t("bodyReport.historyDetails", { weight: formatLocalizedNumber(item.weightKg, i18n.language), bodyFat: item.bodyFatPercent ? formatLocalizedNumber(item.bodyFatPercent, i18n.language) : "--" })}</Text>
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
    bodyFatPercent: ""
  };
}

function parseForm(form: BodyReportForm): BodyReportInput {
  const input = {
    heightCm: toPositiveNumber(form.heightCm, "Height"),
    weightKg: toPositiveNumber(form.weightKg, "Weight"),
    age: Math.round(toPositiveNumber(form.age, "Age")),
    gender: form.gender,
    activityLevel: form.activityLevel,
    waistCm: toOptionalNumber(form.waistCm),
    bodyFatPercent: toOptionalNumber(form.bodyFatPercent)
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

function getRecommendationTitle(index: number) {
  if (index === 0) {
    return "Nutrition Focus";
  }
  if (index === 1) {
    return "Body Composition";
  }
  return "Trend Tracking";
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 132
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    paddingBottom: 8
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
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
    color: "#cebdff",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  titleContainer: {
    marginVertical: 16
  },
  title: {
    color: "#e7e0ee",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
    marginBottom: 4
  },
  subtitle: {
    color: "#cbc3d7",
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
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 12,
    marginBottom: 14
  },
  noticeText: {
    flex: 1,
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  inputCard: {
    gap: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 20,
    marginBottom: 16
  },
  inputRow: {
    flexDirection: "row",
    gap: 16
  },
  inputHalf: {
    flex: 1,
    minWidth: 0,
    gap: 5
  },
  inputLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    marginLeft: 4,
    textTransform: "uppercase"
  },
  inputWell: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.03)",
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  input: {
    color: "#e7e0ee",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22,
    padding: 0
  },
  genderContainer: {
    minHeight: 48,
    flexDirection: "row",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.03)",
    padding: 4
  },
  genderOption: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 6
  },
  genderOptionActive: {
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.35)",
    backgroundColor: "rgba(108,60,225,0.22)"
  },
  genderOptionText: {
    color: "rgba(255,255,255,0.54)",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  genderOptionTextActive: {
    color: "#cebdff"
  },
  optionSection: {
    gap: 8
  },
  activityOptions: {
    gap: 8
  },
  activityChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  activityChipActive: {
    borderColor: "#6c3ce1",
    backgroundColor: "#6c3ce1"
  },
  activityChipText: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  activityChipTextActive: {
    color: "#ffffff"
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
  sectionLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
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
  historyContainer: {
    gap: 8,
    marginTop: 16
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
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
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 16
  },
  historyLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  historyDate: {
    color: "#e7e0ee",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21
  },
  historyDetails: {
    color: "#cbc3d7",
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
    color: "rgba(255,255,255,0.34)",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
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
