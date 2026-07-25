import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { AlertCircle, BadgeCheck, Camera, ChevronLeft, FileCheck2, ShieldCheck, UploadCloud } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";

type VerificationStatus = "not_submitted" | "pending" | "verified" | "rejected";

const statusCopy: Record<VerificationStatus, { title: string; text: string; color: string }> = {
  not_submitted: {
    title: "Not Submitted",
    text: "Upload your ID and answer a few questions to request a trusted badge.",
    color: "#64748B"
  },
  pending: {
    title: "Pending Review",
    text: "Your verification request is waiting for manual review.",
    color: "#F59E0B"
  },
  verified: {
    title: "Verified",
    text: "Your profile has been approved for a verified badge.",
    color: "#10B981"
  },
  rejected: {
    title: "Rejected",
    text: "Your request needs attention. Review details and submit again.",
    color: "#EF4444"
  }
};

export function VerificationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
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
      Alert.alert("Permission needed", "Please allow photo access so you can upload your verification document.");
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
      Alert.alert("Missing details", "Please complete your name, issuing country, and verification reason.");
      return;
    }

    if (!documentUri) {
      Alert.alert("Document needed", "Please upload a clear image of your national ID or approved identity document.");
      return;
    }

    HapticService.success();
    setSubmitting(true);

    try {
      if (!supabase || !user) {
        setStatus("pending");
        Alert.alert("Verification saved", "Your request is staged locally. Connect Supabase to submit for review.");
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
      Alert.alert("Submitted", "Your verification request has been submitted for review.");
    } catch (error) {
      Alert.alert("Verification failed", error instanceof Error ? error.message : "Could not submit your verification request.");
    } finally {
      setSubmitting(false);
    }
  }

  const copy = statusCopy[status];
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

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loading}>
          <ActivityIndicator color="#0058BE" />
          <Text style={styles.loadingText}>Loading verification...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <ChevronLeft color="#64748B" size={22} strokeWidth={2.6} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Verification</Text>
          <Text style={styles.headerSubtitle}>Creator and trusted profile badge</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Animated.View style={[styles.hero, animatedStyle]}>
          <LinearGradient colors={["#0A1E3D", "#0058BE"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroGradient}>
            <View style={styles.heroIcon}>
              <BadgeCheck color="#FFFFFF" size={32} strokeWidth={2.7} />
            </View>
            <Text style={styles.heroTitle}>Request your trusted badge</Text>
            <Text style={styles.heroText}>Submit identity details privately so FitAI can review creator and verified account requests.</Text>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.statusCard, animatedStyle]}>
          <View style={[styles.statusIcon, { backgroundColor: `${copy.color}18` }]}>
            {status === "verified" ? <BadgeCheck color={copy.color} size={22} strokeWidth={2.7} /> : <AlertCircle color={copy.color} size={22} strokeWidth={2.7} />}
          </View>
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{copy.title}</Text>
            <Text style={styles.statusText}>{copy.text}</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.formCard, animatedStyle]}>
          <Pressable accessibilityRole="button" onPress={pickDocument} style={({ pressed }) => [styles.documentPicker, pressed && styles.pressed]}>
            {documentUri ? (
              <Image source={{ uri: documentUri }} style={styles.documentPreview} />
            ) : (
              <View style={styles.documentPlaceholder}>
                <UploadCloud color="#0058BE" size={32} strokeWidth={2.5} />
                <Text style={styles.documentTitle}>Upload national ID</Text>
                <Text style={styles.documentText}>Front image only for v1 review</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Camera color="#FFFFFF" size={16} strokeWidth={2.6} />
            </View>
          </Pressable>

          <VerificationField label="Legal name" value={legalName} onChangeText={setLegalName} placeholder="Name on your ID" />
          <VerificationField label="Issuing country" value={issuingCountry} onChangeText={setIssuingCountry} placeholder="Country or region" />
          <VerificationField label="Why should this account be verified?" value={verificationReason} onChangeText={setVerificationReason} placeholder="Creator, trainer, public profile, or identity reason" multiline />

          <View style={styles.privacyNote}>
            <ShieldCheck color="#0058BE" size={18} strokeWidth={2.6} />
            <Text style={styles.privacyText}>Documents are stored in a private bucket. Only you and authorized admins should be able to access review metadata.</Text>
          </View>

          <Pressable accessibilityRole="button" disabled={submitting} onPress={submitVerification} style={({ pressed }) => [styles.submitButton, submitting && styles.submitButtonDisabled, pressed && styles.buttonPressed]}>
            <LinearGradient colors={["#3B82F6", "#8B5CF6"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.submitGradient}>
              {submitting ? <ActivityIndicator color="#FFFFFF" /> : <FileCheck2 color="#FFFFFF" size={18} strokeWidth={2.6} />}
              <Text style={styles.submitText}>{submitting ? "Submitting..." : "Submit request"}</Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </ScrollView>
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
    backgroundColor: "#F0F4F8"
  },
  header: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.96)"
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  headerSubtitle: {
    color: "#64748B",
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
    color: "#64748B",
    marginTop: 10,
    fontSize: 12,
    fontWeight: "700"
  },
  content: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 32
  },
  hero: {
    overflow: "hidden",
    borderRadius: 28,
    marginBottom: 14
  },
  heroGradient: {
    minHeight: 188,
    padding: 20,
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
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 31
  },
  heroText: {
    color: "rgba(255,255,255,0.78)",
    maxWidth: 304,
    marginTop: 8,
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
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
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
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  statusText: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  formCard: {
    padding: 16,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.05)",
    shadowColor: "#0A1E3D",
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
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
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
    color: "#0A1E3D",
    marginTop: 9,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  documentText: {
    color: "#64748B",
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
    backgroundColor: "#0A1E3D"
  },
  field: {
    marginBottom: 13
  },
  fieldLabel: {
    color: "#64748B",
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
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 17,
    color: "#0A1E3D",
    backgroundColor: "#F8FAFC",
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
    backgroundColor: "rgba(0,88,190,0.08)",
    marginBottom: 14
  },
  privacyText: {
    flex: 1,
    color: "#64748B",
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
