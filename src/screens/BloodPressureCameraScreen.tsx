import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFonts } from "expo-font";
import { LinearGradient } from "expo-linear-gradient";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Activity, Camera, Check, ChevronLeft, HeartPulse, Info, Lightbulb, Pencil, Save, ShieldAlert, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { PrimaryButton, SecondaryButton } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import {
  createCameraPressureEstimate,
  createManualPressureReading,
  getVitalPressureReadings,
  getPressureCategory,
  saveVitalPressureReading,
  type VitalPressureReading
} from "../services/VitalPressureService";

const measurementMs = 18000;

export function BloodPressureCameraScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { profile } = useProfile();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const [permission, requestPermission] = useCameraPermissions();
  const [measuring, setMeasuring] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [reading, setReading] = useState<VitalPressureReading | null>(null);
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [manualEditing, setManualEditing] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const guidePulse = useSharedValue(0);
  const progressValue = useSharedValue(0);

  const progress = Math.min(elapsedMs / measurementMs, 1);
  const remainingSeconds = Math.max(0, Math.ceil((measurementMs - elapsedMs) / 1000));
  const category = useMemo(() => reading ? getPressureCategory(reading) : null, [reading]);

  useEffect(() => {
    if (!user) {
      return;
    }

    void getVitalPressureReadings(user.id)
      .then((readings) => {
        if (readings[0]) {
          setReading(readings[0]);
        }
      })
      .catch(() => {
        // Cached readings remain available when the network is offline.
      });
  }, [user]);

  useEffect(() => {
    guidePulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1200 }),
        withTiming(0, { duration: 1200 })
      ),
      -1,
      false
    );
  }, [guidePulse]);

  useEffect(() => {
    progressValue.value = withTiming(progress, { duration: 420 });
  }, [progress, progressValue]);

  const guidePulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + guidePulse.value * 0.07 }],
    opacity: 0.82 + guidePulse.value * 0.18
  }));

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressValue.value * 100}%`
  }));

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
    try {
      await saveVitalPressureReading(nextReading, user?.id);
    } catch {
      Alert.alert(t("common.error", { defaultValue: "Error" }), "The reading is visible, but could not sync to your profile. Please try again.");
    }
    HapticService.success();
    setManualEditing(false);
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
    try {
      await saveVitalPressureReading(nextReading, user?.id);
    } catch {
      Alert.alert(t("common.error", { defaultValue: "Error" }), "The reading could not sync to your profile. Please try again.");
    }
    HapticService.success();
  }

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <Activity color={vitalColors.accent} size={24} />
          <Text style={styles.loadingText}>{t("newFeatures.bloodPressure.loading", { defaultValue: "Loading blood pressure check..." })}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.keyboardShell} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Animated.View entering={FadeInDown.duration(420)} style={styles.header}>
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
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(80).duration(480)}>
        <LinearGradient colors={["#FFFFFF", "#F1ECFF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <HeartPulse color="#FFFFFF" size={26} strokeWidth={2.6} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>{t("newFeatures.bloodPressure.heroTitle", { defaultValue: "Guided camera-light check" })}</Text>
            <Text style={styles.heroText}>
              {t("newFeatures.bloodPressure.heroText", { defaultValue: "Place your fingertip gently over the rear camera and light. Keep still while Peefit runs an experimental wellness estimate." })}
            </Text>
          </View>
        </LinearGradient>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(150).duration(480)} style={styles.safetyCard}>
          <ShieldAlert color={vitalColors.warning} size={20} strokeWidth={2.5} />
          <Text style={styles.safetyText}>
            {t("newFeatures.bloodPressure.safety", { defaultValue: "Not a medical device. Camera-only blood pressure is not clinically reliable. Use a validated cuff for medical decisions." })}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(220).duration(520)} style={styles.cameraCard}>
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
                    : t("newFeatures.bloodPressure.permissionText", { defaultValue: "Peefit needs camera permission to turn on the rear light for this guided check." })}
                </Text>
              </View>
            )}
            <View pointerEvents="none" style={styles.fingerGuide}>
              <Animated.View style={[styles.guideRing, measuring && styles.guideRingActive, guidePulseStyle]}>
                <Activity color={measuring ? vitalColors.teal : vitalColors.textMuted} size={34} strokeWidth={2.2} />
              </Animated.View>
              <Text style={styles.guideText}>{measuring ? `${remainingSeconds}s` : t("newFeatures.bloodPressure.coverLens", { defaultValue: "Cover camera + light" })}</Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, progressStyle]} />
          </View>

          <PrimaryButton disabled={measuring} onPress={startMeasurement} style={styles.measureButton}>
            {permission?.granted ? t("newFeatures.bloodPressure.start", { defaultValue: "Start Camera Check" }) : t("newFeatures.bloodPressure.allowAndStart", { defaultValue: "Allow Camera & Start" })}
          </PrimaryButton>
        </Animated.View>

        {reading && category ? (
          <Animated.View entering={FadeInUp.duration(500)} style={styles.resultCard}>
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
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInUp.delay(reading ? 100 : 300).duration(520)} style={styles.manualCard}>
          <View style={styles.manualHeader}>
            <View style={styles.manualTitleRow}>
              <Info color={vitalColors.accent} size={18} strokeWidth={2.5} />
              <Text style={styles.manualTitle}>{t("newFeatures.bloodPressure.manualTitle", { defaultValue: "Have a cuff reading?" })}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={manualEditing ? "Close cuff reading editor" : "Edit cuff reading"}
              onPress={() => setManualEditing((current) => !current)}
              style={({ pressed }) => [styles.editManualButton, manualEditing && styles.editManualButtonActive, pressed && styles.pressed]}
            >
              {manualEditing ? <Check color="#FFFFFF" size={16} strokeWidth={2.8} /> : <Pencil color={vitalColors.accent} size={16} strokeWidth={2.6} />}
              <Text style={[styles.editManualText, manualEditing && styles.editManualTextActive]}>{manualEditing ? "Done" : "Edit"}</Text>
            </Pressable>
          </View>
          <Text style={styles.manualText}>{t("newFeatures.bloodPressure.manualText", { defaultValue: "Manual cuff readings are the trusted way to track blood pressure trends." })}</Text>
          {manualEditing ? (
            <>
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
            </>
          ) : reading?.source === "manual_cuff" ? (
            <View style={styles.savedManualReading}>
              <View style={styles.savedManualMetric}><Text style={styles.savedManualValue}>{reading.systolic}</Text><Text style={styles.savedManualUnit}>SYS</Text></View>
              <View style={styles.savedManualDivider} />
              <View style={styles.savedManualMetric}><Text style={styles.savedManualValue}>{reading.diastolic}</Text><Text style={styles.savedManualUnit}>DIA</Text></View>
              <View style={styles.savedManualDivider} />
              <View style={styles.savedManualMetric}><Text style={styles.savedManualValue}>{reading.pulse}</Text><Text style={styles.savedManualUnit}>BPM</Text></View>
            </View>
          ) : (
            <View style={styles.manualPrompt}>
              <Pencil color={vitalColors.accent} size={16} strokeWidth={2.4} />
              <Text style={styles.manualPromptText}>Tap Edit to add a cuff reading.</Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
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
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.86)",
  primary: "#1A1A2E",
  accent: "#6B38D4",
  teal: "#006A61",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  textSecondary: "#494454",
  textMuted: "#8B8494",
  border: "rgba(255,255,255,0.72)"
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: vitalColors.background
  },
  keyboardShell: {
    flex: 1
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24
  },
  loadingText: {
    color: vitalColors.textSecondary,
    fontSize: 14,
    fontFamily: "BeVietnamProBold"
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 42
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    paddingBottom: 14
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.84)",
    borderWidth: 1,
    borderColor: vitalColors.border,
    shadowColor: vitalColors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3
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
    fontFamily: "ManropeExtraBold",
    lineHeight: 26
  },
  headerSubtitle: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 17,
    marginTop: 2
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: vitalColors.border,
    shadowColor: vitalColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: vitalColors.accent,
    shadowColor: vitalColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 5
  },
  heroCopy: {
    flex: 1
  },
  heroTitle: {
    color: vitalColors.primary,
    fontSize: 18,
    fontFamily: "ManropeExtraBold",
    lineHeight: 24
  },
  heroText: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 18,
    marginTop: 4
  },
  safetyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 15,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.3)",
    marginTop: 14
  },
  safetyText: {
    flex: 1,
    color: vitalColors.primary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 18
  },
  cameraCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 26,
    backgroundColor: vitalColors.card,
    borderWidth: 1,
    borderColor: vitalColors.border,
    shadowColor: vitalColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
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
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  cardTitle: {
    color: vitalColors.primary,
    fontSize: 18,
    fontFamily: "ManropeBold",
    lineHeight: 24,
    marginTop: 2
  },
  torchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(0,106,97,0.1)"
  },
  torchPillActive: {
    backgroundColor: vitalColors.teal
  },
  torchText: {
    color: vitalColors.teal,
    fontSize: 11,
    fontFamily: "BeVietnamProBold"
  },
  torchTextActive: {
    color: "#FFFFFF"
  },
  cameraFrame: {
    height: 248,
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
    fontFamily: "ManropeBold",
    marginTop: 12
  },
  permissionText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontFamily: "BeVietnamPro",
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
    backgroundColor: "rgba(26,26,46,0.3)"
  },
  guideRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 10,
    borderColor: "rgba(255,255,255,0.5)",
    shadowColor: vitalColors.teal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 7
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
    backgroundColor: "#E8E1EC",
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
    fontFamily: "ManropeExtraBold",
    lineHeight: 26,
    marginTop: 2
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999
  },
  categoryBadgeText: {
    fontSize: 11,
    fontFamily: "BeVietnamProBold"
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
    backgroundColor: "#F7F3FF",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.1)"
  },
  resultMetricLabel: {
    color: vitalColors.textSecondary,
    fontSize: 10,
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase"
  },
  resultMetricValue: {
    color: vitalColors.primary,
    fontSize: 25,
    fontFamily: "ManropeExtraBold",
    marginTop: 4
  },
  resultMetricUnit: {
    color: vitalColors.textSecondary,
    fontSize: 10,
    fontFamily: "BeVietnamProBold"
  },
  resultNote: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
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
    justifyContent: "space-between",
    gap: 10
  },
  manualTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  manualTitle: {
    color: vitalColors.primary,
    fontSize: 17,
    fontFamily: "ManropeBold",
    lineHeight: 23
  },
  manualText: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro",
    lineHeight: 18,
    marginTop: 6
  },
  editManualButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.18)",
    borderRadius: 999,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  editManualButtonActive: {
    borderColor: vitalColors.accent,
    backgroundColor: vitalColors.accent
  },
  editManualText: {
    color: vitalColors.accent,
    fontSize: 12,
    fontFamily: "BeVietnamProBold"
  },
  editManualTextActive: {
    color: "#FFFFFF"
  },
  manualPrompt: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: "#F7F3FF"
  },
  manualPromptText: {
    color: vitalColors.textSecondary,
    fontSize: 12,
    fontFamily: "BeVietnamPro"
  },
  savedManualReading: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    marginTop: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: "#F7F3FF"
  },
  savedManualMetric: {
    alignItems: "center",
    gap: 1
  },
  savedManualValue: {
    color: vitalColors.primary,
    fontSize: 20,
    fontFamily: "ManropeExtraBold",
    lineHeight: 25
  },
  savedManualUnit: {
    color: vitalColors.textSecondary,
    fontSize: 9,
    fontFamily: "BeVietnamProBold",
    letterSpacing: 0.6
  },
  savedManualDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(107,56,212,0.15)"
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
    fontFamily: "BeVietnamProBold",
    textTransform: "uppercase",
    marginBottom: 6
  },
  vitalInput: {
    height: 46,
    borderRadius: 16,
    backgroundColor: "#FBF9FF",
    borderWidth: 1,
    borderColor: vitalColors.border,
    color: vitalColors.primary,
    fontSize: 18,
    fontFamily: "ManropeBold",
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
    fontFamily: "BeVietnamProBold"
  },
  pressed: {
    opacity: 0.72
  }
});
