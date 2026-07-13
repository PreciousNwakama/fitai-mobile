import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ChevronLeft, Download, FileText, Flame, HeartPulse, Ruler, Scale, ShieldAlert, Target } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen, Card, IconButton, ListRow, MetricCard, PrimaryButton, SectionHeader, SecondaryButton } from "../components";
import { useAuth } from "../data/auth";
import { useProfile, type ActivityLevelId, type Gender } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  bodyReportActivityOptions,
  bodyReportGenderOptions,
  buildBodyReportInputFromProfile,
  exportBodyReportPdf,
  generateBodyReport,
  getBodyReportHistory,
  saveBodyReport,
  type BodyReportInput,
  type BodyReportResult,
  type SavedBodyReport
} from "../services/BodyReportService";
import { theme } from "../theme";

type BodyReportForm = {
  heightCm: string;
  weightKg: string;
  age: string;
  gender: Gender;
  activityLevel: ActivityLevelId;
  waistCm: string;
  bodyFatPercent: string;
};

export function BodyReportScreen() {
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

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }

    setLoadingHistory(true);

    try {
      setHistory(await getBodyReportHistory(user.id));
    } catch (error) {
      setNotice(getErrorMessage(error, "Could not load report history."));
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const bmiProgress = useMemo(() => {
    if (!report) {
      return 0;
    }

    return Math.min(report.bmi / 40, 1);
  }, [report]);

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
        setNotice("Body report generated and saved.");
      } else {
        setNotice("Body report generated. Sign in to save it.");
      }
    } catch (error) {
      setNotice(getErrorMessage(error, "Please check the report inputs."));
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
      setNotice(await exportBodyReportPdf(report, profile));
    } catch (error) {
      setNotice(getErrorMessage(error, "Could not export body report."));
    } finally {
      setExporting(false);
    }
  }

  function updateField<K extends keyof BodyReportForm>(key: K, value: BodyReportForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectHistoryItem(item: SavedBodyReport) {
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
    setNotice("Loaded saved body report.");
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Body Report</Text>
      </View>

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <FileText color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Health Assessment</Text>
            <Text style={styles.title}>BMI, BMR, TDEE, and recommendations.</Text>
            <Text style={styles.subtitle}>Use this as a planning guide, not a medical diagnosis.</Text>
          </View>
        </View>
      </Card>

      {notice ? (
        <Card style={styles.noticeCard}>
          <ShieldAlert color={theme.colors.secondary} size={20} />
          <Text style={styles.noticeText}>{notice}</Text>
        </Card>
      ) : null}

      <Card style={styles.formCard}>
        <SectionHeader title="Report Inputs" actionLabel="Required" />
        <View style={styles.inputGrid}>
          <ReportInput label="Height" value={form.heightCm} unit="cm" onChangeText={(value) => updateField("heightCm", value)} />
          <ReportInput label="Weight" value={form.weightKg} unit="kg" onChangeText={(value) => updateField("weightKg", value)} />
          <ReportInput label="Age" value={form.age} unit="years" onChangeText={(value) => updateField("age", value)} />
        </View>

        <View style={styles.optionSection}>
          <Text style={styles.optionLabel}>Gender</Text>
          <View style={styles.optionGrid}>
            {bodyReportGenderOptions.map((option) => (
              <OptionChip
                key={option.id}
                label={option.label}
                selected={form.gender === option.id}
                onPress={() => updateField("gender", option.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.optionSection}>
          <Text style={styles.optionLabel}>Activity Level</Text>
          <View style={styles.optionGrid}>
            {bodyReportActivityOptions.map((option) => (
              <OptionChip
                key={option.id}
                label={option.label}
                selected={form.activityLevel === option.id}
                onPress={() => updateField("activityLevel", option.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.inputGrid}>
          <ReportInput label="Waist" value={form.waistCm} unit="cm optional" onChangeText={(value) => updateField("waistCm", value)} />
          <ReportInput label="Body Fat" value={form.bodyFatPercent} unit="% optional" onChangeText={(value) => updateField("bodyFatPercent", value)} />
        </View>

        <PrimaryButton disabled={!canGenerate || saving} onPress={handleGenerate}>
          {saving ? "Saving..." : "Generate Report"}
        </PrimaryButton>
      </Card>

      {report ? (
        <>
          <View style={styles.statGrid}>
            <MetricCard icon={Scale} label="BMI" value={`${report.bmi}`} unit={report.bmiCategory} color={report.bmiColor} style={styles.statMetricCard} />
            <MetricCard icon={HeartPulse} label="BMR" value={`${report.bmr}`} unit="kcal/day" color={theme.colors.secondary} style={styles.statMetricCard} />
          </View>

          <View style={styles.statGrid}>
            <MetricCard icon={Flame} label="TDEE" value={`${report.tdee}`} unit="kcal/day" color="#f97316" style={styles.statMetricCard} />
            <MetricCard icon={Target} label="Ideal Range" value={`${report.idealWeightMinKg}-${report.idealWeightMaxKg}`} unit="kg" color={theme.colors.tertiary} style={styles.statMetricCard} />
          </View>

          <Card style={styles.resultsCard}>
            <SectionHeader title="BMI Category" actionLabel={report.bmiCategory} />
            <View style={styles.bmiTrack}>
              <View style={[styles.bmiFill, { width: `${bmiProgress * 100}%`, backgroundColor: report.bmiColor }]} />
            </View>
            <Text style={styles.explainerText}>BMI is a broad population screening metric. Body composition, muscle mass, waist measurement, and health history also matter.</Text>
          </Card>

          <Card style={styles.resultsCard}>
            <SectionHeader title="Energy Estimates" />
            <ListRow icon={HeartPulse} title="BMR" subtitle="Estimated calories your body uses at rest." color={theme.colors.secondary} />
            <View style={styles.divider} />
            <ListRow icon={Flame} title="TDEE" subtitle="Estimated daily maintenance calories after activity level." color="#f97316" />
          </Card>

          <Card style={styles.resultsCard}>
            <SectionHeader title="Recommendations" />
            {report.recommendations.map((recommendation, index) => (
              <View key={recommendation}>
                <View style={styles.recommendationRow}>
                  <View style={styles.recommendationNumber}>
                    <Text style={styles.recommendationNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.recommendationText}>{recommendation}</Text>
                </View>
                {index < report.recommendations.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))}
          </Card>

          <View style={styles.actions}>
            <PrimaryButton disabled={exporting} onPress={handleExport}>
              {exporting ? "Preparing..." : "Export PDF"}
            </PrimaryButton>
            <SecondaryButton onPress={() => navigation.navigate("EditOnboarding")}>Edit Profile Data</SecondaryButton>
          </View>
        </>
      ) : null}

      <Card style={styles.resultsCard}>
        <SectionHeader title="Report History" actionLabel={history.length ? `${history.length}` : undefined} />
        {loadingHistory ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.noticeText}>Loading saved reports...</Text>
          </View>
        ) : history.length ? (
          history.map((item, index) => (
            <View key={item.id}>
              <Pressable accessibilityRole="button" onPress={() => selectHistoryItem(item)} style={styles.historyRow}>
                <View style={styles.historyIcon}>
                  <Download color={theme.colors.primary} size={18} />
                </View>
                <View style={styles.historyCopy}>
                  <Text style={styles.historyTitle}>{formatHistoryDate(item.createdAt)}</Text>
                  <Text style={styles.historyText}>BMI {item.bmi} - {item.bmiCategory} - TDEE {item.tdee} kcal</Text>
                </View>
              </Pressable>
              {index < history.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>Generate your first report to start history.</Text>
        )}
      </Card>
    </AppScreen>
  );
}

function ReportInput({ label, value, unit, onChangeText }: { label: string; value: string; unit: string; onChangeText: (value: string) => void }) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        value={value}
        onChangeText={(nextValue) => onChangeText(nextValue.replace(/[^\d.]/g, ""))}
        placeholder="0"
        placeholderTextColor={theme.colors.onSurfaceVariant}
        style={styles.input}
      />
      <Text style={styles.inputUnit}>{unit}</Text>
    </View>
  );
}

function OptionChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.optionChip, selected && styles.optionChipSelected]}>
      <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>{label}</Text>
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

function formatHistoryDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  headerTitle: {
    flex: 1,
    marginRight: 44,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight,
    textAlign: "center"
  },
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl,
    backgroundColor: "rgba(108,60,225,0.10)"
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  heroIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primaryContainer
  },
  heroCopy: {
    flex: 1
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  subtitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  noticeText: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  formCard: {
    gap: theme.spacing.md
  },
  inputGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  inputWrap: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 126,
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  inputLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  input: {
    minHeight: 40,
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  inputUnit: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  optionSection: {
    gap: theme.spacing.sm
  },
  optionLabel: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  optionChip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  optionChipSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(206,189,255,0.16)"
  },
  optionChipText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  optionChipTextSelected: {
    color: theme.colors.primary
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  statMetricCard: {
    flex: 1
  },
  resultsCard: {
    gap: theme.spacing.md
  },
  bmiTrack: {
    height: 12,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerHigh
  },
  bmiFill: {
    height: "100%",
    borderRadius: theme.radii.full
  },
  explainerText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  recommendationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm
  },
  recommendationNumber: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  recommendationNumberText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  recommendationText: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  actions: {
    gap: theme.spacing.sm
  },
  loadingRow: {
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm
  },
  historyRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm
  },
  historyIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(206,189,255,0.14)"
  },
  historyCopy: {
    flex: 1
  },
  historyTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  historyText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  }
});
