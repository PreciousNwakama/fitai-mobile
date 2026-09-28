import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Gauge, Mic, Volume2, X } from "lucide-react-native";
import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { VoiceSettings, VoiceSpeedKey, VoiceType } from "../services/VoiceService";

type VoiceSettingsModalProps = {
  visible: boolean;
  settings: VoiceSettings;
  languageLabel?: string;
  onChange: (patch: Partial<VoiceSettings>) => void;
  onClose: () => void;
};

const voiceOptions: Array<{ value: VoiceType; labelKey: string; fallback: string }> = [
  { value: "female", labelKey: "voice.female", fallback: "Female" },
  { value: "male", labelKey: "voice.male", fallback: "Male" }
];

const speedOptions: Array<{ value: VoiceSpeedKey; labelKey: string; fallback: string }> = [
  { value: "slow", labelKey: "voice.slow", fallback: "Slow" },
  { value: "normal", labelKey: "voice.normal", fallback: "Normal" },
  { value: "fast", labelKey: "voice.fast", fallback: "Fast" }
];

export function VoiceSettingsModal({ visible, settings, languageLabel, onChange, onClose }: VoiceSettingsModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <BlurView intensity={36} tint="light" style={StyleSheet.absoluteFill} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close", { defaultValue: "Close" })}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.card}>
          <LinearGradient colors={["rgba(255,255,255,0.96)", "rgba(239,246,255,0.92)"]} style={StyleSheet.absoluteFill} />
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.iconWrap}>
                <Volume2 color="#ffffff" size={19} />
              </View>
              <View style={styles.titleCopy}>
                <Text style={styles.title}>{t("voice.title", { defaultValue: "Voice Coach" })}</Text>
                <Text style={styles.subtitle}>
                  {t("voice.subtitle", {
                    defaultValue: "Use your selected app language for voice input and read-aloud."
                  })}
                </Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <X color="#64748B" size={18} />
            </Pressable>
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <Mic color="#3B82F6" size={19} />
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>{t("voice.enableVoice", { defaultValue: "Voice chat" })}</Text>
                <Text style={styles.settingSubtitle}>{t("voice.enableVoiceSubtitle", { defaultValue: "Speak questions to Peefit." })}</Text>
              </View>
            </View>
            <Switch value={settings.enabled} onValueChange={(enabled) => onChange({ enabled })} trackColor={{ false: "rgba(100,116,139,0.22)", true: "#3B82F6" }} thumbColor="#ffffff" />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <Volume2 color="#3B82F6" size={19} />
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>{t("voice.autoPlay", { defaultValue: "Read AI responses aloud" })}</Text>
                <Text style={styles.settingSubtitle}>{t("voice.autoPlaySubtitle", { defaultValue: "Automatically play coach replies." })}</Text>
              </View>
            </View>
            <Switch value={settings.autoPlay} onValueChange={(autoPlay) => onChange({ autoPlay })} trackColor={{ false: "rgba(100,116,139,0.22)", true: "#3B82F6" }} thumbColor="#ffffff" />
          </View>

          <View style={styles.controlBlock}>
            <Text style={styles.controlLabel}>{t("voice.voiceType", { defaultValue: "Voice type" })}</Text>
            <View style={styles.segmented}>
              {voiceOptions.map((option) => (
                <SegmentButton
                  key={option.value}
                  active={settings.voiceType === option.value}
                  label={t(option.labelKey, { defaultValue: option.fallback })}
                  onPress={() => onChange({ voiceType: option.value })}
                />
              ))}
            </View>
          </View>

          <View style={styles.controlBlock}>
            <View style={styles.controlHeader}>
              <Gauge color="#3B82F6" size={17} />
              <Text style={styles.controlLabel}>{t("voice.speed", { defaultValue: "Speed" })}</Text>
            </View>
            <View style={styles.segmented}>
              {speedOptions.map((option) => (
                <SegmentButton
                  key={option.value}
                  active={settings.speed === option.value}
                  label={t(option.labelKey, { defaultValue: option.fallback })}
                  onPress={() => onChange({ speed: option.value })}
                />
              ))}
            </View>
          </View>

          <View style={styles.languagePill}>
            <Text style={styles.languageLabel}>{t("voice.language", { defaultValue: "Language" })}</Text>
            <Text style={styles.languageValue}>{languageLabel ?? t("common.auto", { defaultValue: "Auto" })}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SegmentButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.segmentButton, active && styles.segmentButtonActive, pressed && styles.pressed]}>
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
    backgroundColor: "rgba(10,30,61,0.34)"
  },
  card: {
    width: "100%",
    maxWidth: 430,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.96)",
    padding: 20,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.16,
    shadowRadius: 42,
    elevation: 10
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16
  },
  titleRow: {
    flex: 1,
    flexDirection: "row",
    gap: 12
  },
  iconWrap: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#3B82F6"
  },
  titleCopy: {
    flex: 1
  },
  title: {
    color: "#0A1E3D",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28
  },
  subtitle: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(59,130,246,0.06)"
  },
  settingRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(10,30,61,0.06)"
  },
  settingLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  settingCopy: {
    flex: 1
  },
  settingTitle: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20
  },
  settingSubtitle: {
    color: "#64748B",
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
  },
  controlBlock: {
    gap: 8,
    marginTop: 14
  },
  controlHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  controlLabel: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase"
  },
  segmented: {
    flexDirection: "row",
    gap: 8
  },
  segmentButton: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8
  },
  segmentButtonActive: {
    borderColor: "rgba(59,130,246,0.34)",
    backgroundColor: "#3B82F6"
  },
  segmentText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  segmentTextActive: {
    color: "#ffffff"
  },
  languagePill: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 18,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(16,185,129,0.08)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.2)"
  },
  languageLabel: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  languageValue: {
    color: "#10B981",
    fontSize: 13,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }]
  }
});
