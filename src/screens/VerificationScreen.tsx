import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { AlertCircle, BadgeCheck, Camera, ChevronLeft, FileCheck2, ShieldCheck, UploadCloud } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type VerificationStatus = "not_submitted" | "pending" | "verified" | "rejected";

const verificationColors = {
  background: "#F5F0EB",
  primary: "#6B38D4",
  secondary: "#006A61",
  success: "#34D399",
  warning: "#FBBF24",
  error: "#F87171",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  muted: "#817B88",
  glass: "rgba(255,255,255,0.85)",
  border: "rgba(255,255,255,0.65)"
} as const;

function getVerificationStatusCopy(t: ReturnType<typeof useTranslation>["t"], status: VerificationStatus) {
  switch (status) {
    case "pending":
      return {
        title: t("newFeatures.verification.status.pendingTitle"),
        text: t("newFeatures.verification.status.pendingText"),
        color: verificationColors.warning
      };
    case "verified":
      return {
        title: t("newFeatures.verification.status.verifiedTitle"),
        text: t("newFeatures.verification.status.verifiedText"),
        color: verificationColors.success
      };
    case "rejected":
      return {
        title: t("newFeatures.verification.status.rejectedTitle"),
        text: t("newFeatures.verification.status.rejectedText"),
        color: verificationColors.error
      };
    default:
      return {
        title: t("newFeatures.verification.status.notSubmittedTitle"),
        text: t("newFeatures.verification.status.notSubmittedText"),
        color: verificationColors.muted
      };
  }
}

export function VerificationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const entrance = useRef(new Animated.Value(0)).current;
  const [status, setStatus] = useState<VerificationStatus>("not_submitted");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [documentUri, setDocumentUri] = useState("");
  const [legalName, setLegalName] = useState("");
  const [issuingCountry, setIssuingCountry] = useState("");
  const [verificationReason, setVerificationReason] = useState("");

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      tension: 70,
      friction: 10,
      useNativeDriver: true
    }).start();
  }, [entrance]);

  useEffect(() => {
    let mounted = true;

    async function loadVerificationStatus() {
      if (!supabase || !user) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("verification_requests")
        .select("status, legal_name, issuing_country, verification_reason")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!mounted) {
        return;
      }

      if (data?.status) {
        setStatus(data.status as VerificationStatus);
        setLegalName(data.legal_name ?? "");
        setIssuingCountry(data.issuing_country ?? "");
        setVerificationReason(data.verification_reason ?? "");
      }
      setLoading(false);
    }

    void loadVerificationStatus();

    return () => {
      mounted = false;
    };
  }, [user]);

  async function pickDocument() {
    HapticService.selection();
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("newFeatures.verification.permissionTitle"), t("newFeatures.verification.permissionText"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.85
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setDocumentUri(result.assets[0].uri);
    }
  }

  async function submitVerification() {
    if (!legalName.trim() || !issuingCountry.trim() || !verificationReason.trim()) {
      Alert.alert(t("newFeatures.verification.missingTitle"), t("newFeatures.verification.missingText"));
      return;
    }

    if (!documentUri) {
      Alert.alert(t("newFeatures.verification.documentTitle"), t("newFeatures.verification.documentText"));
      return;
    }

    HapticService.success();
    setSubmitting(true);

    try {
      if (!supabase || !user) {
        setStatus("pending");
        Alert.alert(t("newFeatures.verification.savedTitle"), t("newFeatures.verification.savedText"));
        return;
      }

      const extension = getImageExtension(documentUri);
      const documentPath = `${user.id}/${Date.now()}-identity.${extension}`;
      const fileBody = decode(await FileSystem.readAsStringAsync(documentUri, { encoding: FileSystem.EncodingType.Base64 }));

      const { error: uploadError } = await supabase.storage.from("verification_documents").upload(documentPath, fileBody, {
        contentType: getImageMimeType(extension),
        upsert: false
      });

      if (uploadError) {
        throw uploadError;
      }

      const { error: requestError } = await supabase.from("verification_requests").insert({
        user_id: user.id,
        status: "pending",
        document_path: documentPath,
        legal_name: legalName.trim(),
        issuing_country: issuingCountry.trim(),
        verification_reason: verificationReason.trim(),
        submitted_at: new Date().toISOString()
      });

      if (requestError) {
        throw requestError;
      }

      setStatus("pending");
      Alert.alert(t("newFeatures.verification.submittedTitle"), t("newFeatures.verification.submittedText"));
    } catch (error) {
      Alert.alert(t("newFeatures.verification.failedTitle"), error instanceof Error ? error.message : t("newFeatures.verification.failedFallback"));
    } finally {
      setSubmitting(false);
    }
  }

  const copy = getVerificationStatusCopy(t, status);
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

  if (!fontsLoaded || loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loading}>
          <ActivityIndicator color={verificationColors.primary} />
          <Text style={styles.loadingText}>{t("newFeatures.verification.loading")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <ChevronLeft color={verificationColors.textSecondary} size={22} strokeWidth={2.6} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>{t("newFeatures.verification.title")}</Text>
          <Text style={styles.headerSubtitle}>{t("newFeatures.verification.subtitle")}</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={18} style={styles.keyboardLayer}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Animated.View style={[styles.hero, animatedStyle]}>
          <LinearGradient colors={[verificationColors.primary, "#A855F7", "#F97316"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroGradient}>
            <View style={styles.heroIcon}>
              <BadgeCheck color="#FFFFFF" size={32} strokeWidth={2.7} />
            </View>
            <Text style={styles.heroTitle}>{t("newFeatures.verification.heroTitle")}</Text>
            <Text style={styles.heroText}>{t("newFeatures.verification.heroText")}</Text>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.statusCard, animatedStyle]}>
          <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[styles.statusIcon, { backgroundColor: `${copy.color}18` }]}>
            {status === "verified" ? <BadgeCheck color={copy.color} size={22} strokeWidth={2.7} /> : <AlertCircle color={copy.color} size={22} strokeWidth={2.7} />}
          </View>
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{copy.title}</Text>
            <Text style={styles.statusText}>{copy.text}</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.formCard, animatedStyle]}>
          <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} />
          <Pressable accessibilityRole="button" onPress={pickDocument} style={({ pressed }) => [styles.documentPicker, pressed && styles.pressed]}>
            {documentUri ? (
              <Image source={{ uri: documentUri }} style={styles.documentPreview} />
            ) : (
              <View style={styles.documentPlaceholder}>
              <UploadCloud color={verificationColors.primary} size={32} strokeWidth={2.5} />
                <Text style={styles.documentTitle}>{t("newFeatures.verification.uploadTitle")}</Text>
                <Text style={styles.documentText}>{t("newFeatures.verification.uploadText")}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Camera color="#FFFFFF" size={16} strokeWidth={2.6} />
            </View>
          </Pressable>

          <VerificationField label={t("newFeatures.verification.legalName")} value={legalName} onChangeText={setLegalName} placeholder={t("newFeatures.verification.legalNamePlaceholder")} />
          <VerificationField label={t("newFeatures.verification.issuingCountry")} value={issuingCountry} onChangeText={setIssuingCountry} placeholder={t("newFeatures.verification.issuingCountryPlaceholder")} />
          <VerificationField label={t("newFeatures.verification.reason")} value={verificationReason} onChangeText={setVerificationReason} placeholder={t("newFeatures.verification.reasonPlaceholder")} multiline />

          <View style={styles.privacyNote}>
            <ShieldCheck color={verificationColors.secondary} size={18} strokeWidth={2.6} />
            <Text style={styles.privacyText}>{t("newFeatures.verification.privacy")}</Text>
          </View>

          <Pressable accessibilityRole="button" disabled={submitting} onPress={submitVerification} style={({ pressed }) => [styles.submitButton, submitting && styles.submitButtonDisabled, pressed && styles.buttonPressed]}>
            <LinearGradient colors={[verificationColors.primary, "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.submitGradient}>
              {submitting ? <ActivityIndicator color="#FFFFFF" /> : <FileCheck2 color="#FFFFFF" size={18} strokeWidth={2.6} />}
              <Text style={styles.submitText}>{submitting ? t("newFeatures.verification.submitting") : t("newFeatures.verification.submit")}</Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function VerificationField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
    </View>
  );
}

function getImageExtension(uri: string) {
  const extension = uri.split("?")[0]?.split(".").pop()?.toLowerCase();
  if (extension && ["jpg", "jpeg", "png", "webp"].includes(extension)) {
    return extension === "jpg" ? "jpeg" : extension;
  }
  return "jpeg";
}

function getImageMimeType(extension: string) {
  if (extension === "png") {
    return "image/png";
  }
  if (extension === "webp") {
    return "image/webp";
  }
  return "image/jpeg";
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: verificationColors.background
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: verificationColors.background
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: verificationColors.border,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: verificationColors.textPrimary,
    fontFamily: "ManropeBold",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  headerSubtitle: {
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  loadingText: {
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamPro",
    marginTop: 10,
    fontSize: 12,
    fontWeight: "700"
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 44
  },
  keyboardLayer: {
    flex: 1
  },
  hero: {
    overflow: "hidden",
    borderRadius: 26,
    marginBottom: 14
  },
  heroGradient: {
    minHeight: 178,
    padding: 18,
    justifyContent: "flex-end"
  },
  heroIcon: {
    position: "absolute",
    top: 18,
    right: 18,
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.16)"
  },
  heroTitle: {
    color: "#FFFFFF",
    maxWidth: 270,
    fontFamily: "ManropeExtraBold",
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 31
  },
  heroText: {
    color: "rgba(255,255,255,0.78)",
    maxWidth: 304,
    marginTop: 8,
    fontFamily: "BeVietnamPro",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19
  },
  statusCard: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: verificationColors.glass,
    borderWidth: 1,
    borderColor: verificationColors.border,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
    marginBottom: 14
  },
  statusIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17
  },
  statusCopy: {
    flex: 1,
    minWidth: 0
  },
  statusTitle: {
    color: verificationColors.textPrimary,
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  statusText: {
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamPro",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  formCard: {
    padding: 16,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: verificationColors.glass,
    borderWidth: 1,
    borderColor: verificationColors.border,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 5
  },
  documentPicker: {
    position: "relative",
    height: 182,
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: "#F7F2FA",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    marginBottom: 14
  },
  documentPreview: {
    width: "100%",
    height: "100%"
  },
  documentPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 18
  },
  documentTitle: {
    color: verificationColors.textPrimary,
    fontFamily: "ManropeBold",
    marginTop: 9,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  documentText: {
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamPro",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16
  },
  cameraBadge: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: verificationColors.primary
  },
  field: {
    marginBottom: 13
  },
  fieldLabel: {
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    marginBottom: 7,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    borderRadius: 17,
    color: verificationColors.textPrimary,
    backgroundColor: "rgba(255,255,255,0.7)",
    fontFamily: "BeVietnamPro",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19
  },
  inputMultiline: {
    minHeight: 96,
    paddingTop: 13
  },
  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#E7F7F1",
    borderWidth: 1,
    borderColor: "rgba(0,106,97,0.12)",
    marginBottom: 14
  },
  privacyText: {
    flex: 1,
    color: verificationColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16
  },
  submitButton: {
    height: 52,
    overflow: "hidden",
    borderRadius: 18
  },
  submitButtonDisabled: {
    opacity: 0.66
  },
  submitGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  submitText: {
    color: "#FFFFFF",
    fontFamily: "BeVietnamProBold",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
