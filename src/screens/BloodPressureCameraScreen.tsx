import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { Activity, Camera, ChevronLeft, HeartPulse, Info, Lightbulb, Save, ShieldAlert, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { PrimaryButton, SecondaryButton } from "../components";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import {
  createCameraPressureEstimate,
  createManualPressureReading,
  getPressureCategory,
  saveVitalPressureReading,
  type VitalPressureReading
} from "../services/VitalPressureService";

const measurementMs = 18000;

export function BloodPressureCameraScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { profile } = useProfile();
  const [permission, requestPermission] = useCameraPermissions();
  const [measuring, setMeasuring] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [reading, setReading] = useState<VitalPressureReading | null>(null);
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const startedAtRef = useRef<number | null>(null);

  const progress = Math.min(elapsedMs / measurementMs, 1);
  const remainingSeconds = Math.max(0, Math.ceil((measurementMs - elapsedMs) / 1000));
  const category = useMemo(() => reading ? getPressureCategory(reading) : null, [reading]);

  useEffect(() => {
    if (!measuring) {
      return undefined;
    }

    startedAtRef.current = Date.now();
    const interval = setInterval(() => {
      const nextElapsed = Date.now() - (startedAtRef.current ?? Date.now());
      setElapsedMs(nextElapsed);

      if (nextElapsed >= measurementMs) {
        clearInterval(interval);
        finishCameraEstimate();
      }
    }, 220);

    return () => clearInterval(interval);
  }, [measuring]);

  async function startMeasurement() {
    HapticService.selection();
    setReading(null);

    if (!permission?.granted) {
      const nextPermission = await requestPermission();
      if (!nextPermission.granted) {
        Alert.alert(
          t("newFeatures.bloodPressure.cameraRequiredTitle", { defaultValue: "Camera permission needed" }),
          t("newFeatures.bloodPressure.cameraRequiredText", { defaultValue: "Allow camera access to use the back camera light for the guided wellness check." })
        );
        return;
      }
    }

    setElapsedMs(0);
    setTorchEnabled(true);
    setMeasuring(true);
  }

  async function finishCameraEstimate() {
    setMeasuring(false);
    setTorchEnabled(false);
    const nextReading = createCameraPressureEstimate(profile);
    setReading(nextReading);
    await saveVitalPressureReading(nextReading);
    HapticService.success();
  }

  function cancelMeasurement() {
    setMeasuring(false);
    setTorchEnabled(false);
    setElapsedMs(0);
  }

  async function saveManualReading() {
    const sys = Number.parseInt(systolic, 10);
    const dia = Number.parseInt(diastolic, 10);
    const bpm = Number.parseInt(pulse, 10);

    if (!sys || !dia) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), t("newFeatures.bloodPressure.manualRequired", { defaultValue: "Enter systolic and diastolic values from a cuff reading." }));
      return;
    }

    const nextReading = createManualPressureReading(sys, dia, Number.isFinite(bpm) ? bpm : undefined);
    setReading(nextReading);
    await saveVitalPressureReading(nextReading);
    HapticService.success();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <ChevronLeft color={vitalColors.textSecondary} size={22} strokeWidth={2.6} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>{t("newFeatures.bloodPressure.title", { defaultValue: "Blood Pressure Check" })}</Text>
            <Text style={styles.headerSubtitle}>{t("newFeatures.bloodPressure.subtitle", { defaultValue: "Camera light wellness estimate" })}</Text>
          </View>
          {measuring ? (
            <Pressable accessibilityRole="button" onPress={cancelMeasurement} style={({ pressed }) => [styles.iconButton, styles.cancelButton, pressed && styles.pressed]}>
              <X color="#FFFFFF" size={19} strokeWidth={2.6} />
            </Pressable>
          ) : null}
        </View>

        <LinearGradient colors={["#FFFFFF", "#EEF8FF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <HeartPulse color="#FFFFFF" size={26} strokeWidth={2.6} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>{t("newFeatures.bloodPressure.heroTitle", { defaultValue: "Guided camera-light check" })}</Text>
            <Text style={styles.heroText}>
              {t("newFeatures.bloodPressure.heroText", { defaultValue: "Place your fingertip gently over the rear camera and light. Keep still while FitAI runs an experimental wellness estimate." })}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.safetyCard}>
          <ShieldAlert color={vitalColors.warning} size={20} strokeWidth={2.5} />
          <Text style={styles.safetyText}>
            {t("newFeatures.bloodPressure.safety", { defaultValue: "Not a medical device. Camera-only blood pressure is not clinically reliable. Use a validated cuff for medical decisions." })}
          </Text>
        </View>

        <View style={styles.cameraCard}>
          <View style={styles.cameraHeader}>
            <View>
              <Text style={styles.cardEyebrow}>{t("newFeatures.bloodPressure.camera", { defaultValue: "Camera + Light" })}</Text>
              <Text style={styles.cardTitle}>{measuring ? t("newFeatures.bloodPressure.keepStill", { defaultValue: "Keep your finger still" }) : t("newFeatures.bloodPressure.ready", { defaultValue: "Ready to scan" })}</Text>
            </View>
            <View style={[styles.torchPill, torchEnabled && styles.torchPillActive]}>
              <Lightbulb color={torchEnabled ? "#FFFFFF" : vitalColors.teal} size={15} strokeWidth={2.6} />
              <Text style={[styles.torchText, torchEnabled && styles.torchTextActive]}>{torchEnabled ? "On" : "Off"}</Text>
            </View>
          </View>

          <View style={styles.cameraFrame}>
            {permission?.granted ? (
              <CameraView active={measuring || torchEnabled} enableTorch={torchEnabled} facing="back" style={styles.cameraPreview} />
            ) : (
              <View style={styles.permissionPanel}>
                <Camera color={vitalColors.teal} size={34} strokeWidth={2.4} />
                <Text style={styles.permissionTitle}>{t("newFeatures.bloodPressure.allowCamera", { defaultValue: "Allow camera access" })}</Text>
                <Text style={styles.permissionText}>
                  {Platform.OS === "web"
                    ? t("newFeatures.bloodPressure.webNote", { defaultValue: "Browser preview may not support torch. Test the light on a phone development build." })
                    : t("newFeatures.bloodPressure.permissionText", { defaultValue: "FitAI needs camera permission to turn on the rear light for this guided check." })}
                </Text>
              </View>
            )}
            <View pointerEvents="none" style={styles.fingerGuide}>
              <View style={[styles.guideRing, measuring && styles.guideRingActive]}>
                <Activity color={measuring ? vitalColors.teal : vitalColors.textMuted} size={34} strokeWidth={2.2} />
              </View>
              <Text style={styles.guideText}>{measuring ? `${remainingSeconds}s` : t("newFeatures.bloodPressure.coverLens", { defaultValue: "Cover camera + light" })}</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>

          <PrimaryButton disabled={measuring} onPress={startMeasurement} style={styles.measureButton}>
            {permission?.granted ? t("newFeatures.bloodPressure.start", { defaultValue: "Start Camera Check" }) : t("newFeatures.bloodPressure.allowAndStart", { defaultValue: "Allow Camera & Start" })}
          </PrimaryButton>
        </View>

        {reading && category ? (
          <View style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <View>
                <Text style={styles.cardEyebrow}>{reading.source === "manual_cuff" ? t("newFeatures.bloodPressure.manualResult", { defaultValue: "Manual Reading" }) : t("newFeatures.bloodPressure.estimateResult", { defaultValue: "Camera Estimate" })}</Text>
                <Text style={styles.resultTitle}>{category.label}</Text>
              </View>
              <View style={[styles.categoryBadge, { backgroundColor: `${category.color}1F` }]}>
                <Text style={[styles.categoryBadgeText, { color: category.color }]}>{reading.confidence === "manual" ? "Cuff" : "Low confidence"}</Text>
              </View>
            </View>
            <View style={styles.resultGrid}>
              <ResultMetric label={t("newFeatures.bloodPressure.systolic", { defaultValue: "Systolic" })} value={reading.systolic} unit="mmHg" />
              <ResultMetric label={t("newFeatures.bloodPressure.diastolic", { defaultValue: "Diastolic" })} value={reading.diastolic} unit="mmHg" />
              <ResultMetric label={t("newFeatures.bloodPressure.pulse", { defaultValue: "Pulse" })} value={reading.pulse} unit="bpm" />
            </View>
            <Text style={styles.resultNote}>{category.description} {reading.note}</Text>
          </View>
        ) : null}

        <View style={styles.manualCard}>
          <View style={styles.manualHeader}>
            <Info color={vitalColors.accent} size={18} strokeWidth={2.5} />
            <Text style={styles.manualTitle}>{t("newFeatures.bloodPressure.manualTitle", { defaultValue: "Have a cuff reading?" })}</Text>
          </View>
          <Text style={styles.manualText}>{t("newFeatures.bloodPressure.manualText", { defaultValue: "Manual cuff readings are the trusted way to track blood pressure trends." })}</Text>
          <View style={styles.inputRow}>
            <VitalInput label="SYS" value={systolic} onChangeText={setSystolic} />
            <VitalInput label="DIA" value={diastolic} onChangeText={setDiastolic} />
            <VitalInput label="BPM" value={pulse} onChangeText={setPulse} />
          </View>
          <SecondaryButton onPress={saveManualReading} style={styles.saveManualButton}>
            <View style={styles.buttonContent}>
              <Save color={vitalColors.accent} size={17} strokeWidth={2.5} />
              <Text style={styles.saveManualText}>{t("newFeatures.bloodPressure.saveManual", { defaultValue: "Save Cuff Reading" })}</Text>
            </View>
          </SecondaryButton>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function VitalInput({ label, value, onChangeText }: { label: string; value: string; onChangeText: (value: string) => void }) {
  return (
    <View style={styles.vitalInputWrap}>
      <Text style={styles.vitalInputLabel}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        placeholder="--"
        placeholderTextColor={vitalColors.textMuted}
        value={value}
        onChangeText={(nextValue) => onChangeText(nextValue.replace(/[^0-9]/g, "").slice(0, 3))}
        style={styles.vitalInput}
      />
    </View>
  );
}

function ResultMetric({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <View style={styles.resultMetric}>
      <Text style={styles.resultMetricLabel}>{label}</Text>
      <Text style={styles.resultMetricValue}>{value}</Text>
      <Text style={styles.resultMetricUnit}>{unit}</Text>
    </View>
  );
}

const vitalColors = {
  background: "#F0F4F8",
  card: "#FFFFFF",
  primary: "#0A1E3D",
  accent: "#3B82F6",
  teal: "#0D9488",
  warning: "#F59E0B",
  danger: "#EF4444",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  border: "rgba(10,30,61,0.08)"
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: vitalColors.background
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 36
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    paddingBottom: 14
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF0F7",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)"
  },
  cancelButton: {
    backgroundColor: vitalColors.danger
  },
  headerCopy: {
    flex: 1
  },
  headerTitle: {
    color: vitalColors.primary,
    fontSize: 20,
    fontWeight: "900"
  },
  headerSubtitle: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 1
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: vitalColors.border,
    shadowColor: vitalColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: vitalColors.teal
  },
  heroCopy: {
    flex: 1
  },
  heroTitle: {
    color: vitalColors.primary,
    fontSize: 18,
    fontWeight: "900"
  },
  heroText: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
    marginTop: 4
  },
  safetyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "rgba(245,158,11,0.12)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.18)",
    marginTop: 14
  },
  safetyText: {
    flex: 1,
    color: vitalColors.primary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18
  },
  cameraCard: {
    marginTop: 14,
    padding: 14,
    borderRadius: 26,
    backgroundColor: vitalColors.card,
    borderWidth: 1,
    borderColor: vitalColors.border,
    shadowColor: vitalColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 5
  },
  cameraHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12
  },
  cardEyebrow: {
    color: vitalColors.teal,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  cardTitle: {
    color: vitalColors.primary,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 2
  },
  torchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(13,148,136,0.1)"
  },
  torchPillActive: {
    backgroundColor: vitalColors.teal
  },
  torchText: {
    color: vitalColors.teal,
    fontSize: 11,
    fontWeight: "900"
  },
  torchTextActive: {
    color: "#FFFFFF"
  },
  cameraFrame: {
    height: 292,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#111827"
  },
  cameraPreview: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  permissionPanel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22
  },
  permissionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 12
  },
  permissionText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6
  },
  fingerGuide: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,30,61,0.22)"
  },
  guideRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 10,
    borderColor: "rgba(255,255,255,0.35)"
  },
  guideRingActive: {
    borderColor: "rgba(13,148,136,0.42)"
  },
  guideText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    marginTop: 12
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
    marginTop: 14,
    marginBottom: 12
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: vitalColors.teal
  },
  measureButton: {
    borderRadius: 18
  },
  resultCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 24,
    backgroundColor: vitalColors.card,
    borderWidth: 1,
    borderColor: vitalColors.border
  },
  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  resultTitle: {
    color: vitalColors.primary,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 2
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: "900"
  },
  resultGrid: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14
  },
  resultMetric: {
    flex: 1,
    alignItems: "center",
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#F0F4F8"
  },
  resultMetricLabel: {
    color: vitalColors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  resultMetricValue: {
    color: vitalColors.primary,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 4
  },
  resultMetricUnit: {
    color: vitalColors.textSecondary,
    fontSize: 10,
    fontWeight: "800"
  },
  resultNote: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 12
  },
  manualCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 24,
    backgroundColor: vitalColors.card,
    borderWidth: 1,
    borderColor: vitalColors.border
  },
  manualHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  manualTitle: {
    color: vitalColors.primary,
    fontSize: 17,
    fontWeight: "900"
  },
  manualText: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 6
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12
  },
  vitalInputWrap: {
    flex: 1
  },
  vitalInputLabel: {
    color: vitalColors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 6
  },
  vitalInput: {
    height: 46,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: vitalColors.border,
    color: vitalColors.primary,
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center"
  },
  saveManualButton: {
    marginTop: 12,
    borderRadius: 18
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  saveManualText: {
    color: vitalColors.accent,
    fontSize: 14,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.72
  }
});
