import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Camera, CheckCircle2, ChevronLeft, XCircle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { activityLevels, fitnessGoals, genderOptions, useProfile, type ActivityLevelId, type FitnessGoalId, type Gender } from "../data/profile";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { calculateTargets, getActivityLabel, getGoalLabel } from "../services/ProfileService";

type EditProfileForm = {
  fullName: string;
  username: string;
  bio: string;
  age: string;
  gender: Gender;
  heightCm: string;
  weightKg: string;
  fitnessGoal: FitnessGoalId;
  activityLevel: ActivityLevelId;
};

const colors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.88)",
  primary: "#1A1A2E",
  primaryLight: "#EEE7FF",
  accent: "#6B38D4",
  purple: "#A855F7",
  success: "#34D399",
  border: "rgba(255,255,255,0.75)",
  input: "rgba(247,243,255,0.76)",
  textSecondary: "#494454",
  textMuted: "#8F8997"
};

export function EditProfileScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [fontsLoaded] = useFonts({
    Manrope: Manrope_400Regular,
    ManropeBold: Manrope_700Bold,
    ManropeExtraBold: Manrope_800ExtraBold,
    BeVietnamPro: BeVietnamPro_400Regular,
    BeVietnamProBold: BeVietnamPro_700Bold
  });
  const { user } = useAuth();
  const { profile, loading, refreshProfile, updateCachedProfile } = useProfile();
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [form, setForm] = useState<EditProfileForm>(() => createForm(profile));
  const [usernameStatus, setUsernameStatus] = useState<"checking" | "available" | "taken" | "invalid" | "error">("checking");
  const [verifiedUsername, setVerifiedUsername] = useState("");
  useEffect(() => {
    let active = true;
    const name = form.username.toLowerCase();
    if (!/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(name) || name.includes("..")) { setUsernameStatus("invalid"); return; }
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      if (!supabase || !user?.id) { if (active) setUsernameStatus("error"); return; }
      const { data, error } = await supabase.rpc("resolve_profile_handle", { profile_handle: name });
      if (active) { setVerifiedUsername(name); setUsernameStatus(error ? "error" : data && data !== user.id ? "taken" : "available"); }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [form.username, user?.id]);

  useEffect(() => {
    setForm(createForm(profile));
  }, [profile]);

  useEffect(() => {
    if (!uploadingAvatar) {
      setAvatarUrl(profile.avatarUrl ? appendAvatarCacheBust(profile.avatarUrl) : undefined);
    }
  }, [profile.avatarUrl, uploadingAvatar]);

  function returnToProfile() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Profile" });
  }

  async function handleAvatarPress() {
    if (!user) {
      Alert.alert(t("auth.signIn", { defaultValue: "Sign in" }), t("profile.signInToUploadAvatar", { defaultValue: "Please sign in to upload a profile photo." }));
      return;
    }

    if (!supabase) {
      Alert.alert(t("settings.syncUnavailable", { defaultValue: "Sync unavailable" }), t("profile.avatarSupabaseRequired", { defaultValue: "Supabase must be configured before profile photos can upload." }));
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.photoPermissionTitle", { defaultValue: "Permission needed" }), t("profile.photoPermissionMessage", { defaultValue: "Please allow photo access to change your profile picture." }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82
    });

    if (result.canceled || !result.assets[0]?.uri) {
      return;
    }

    const nextLocalAvatarUri = result.assets[0].uri;
    const previousAvatarUrl = avatarUrl;
    setAvatarUrl(nextLocalAvatarUri);
    setUploadingAvatar(true);

    try {
      const uploadedAvatarUrl = await uploadAvatar(nextLocalAvatarUri, user.id);
      updateCachedProfile({ avatarUrl: uploadedAvatarUrl });
      setAvatarUrl(appendAvatarCacheBust(uploadedAvatarUrl));
      void refreshProfile({ silent: true });
    } catch (uploadError) {
      setAvatarUrl(previousAvatarUrl);
      Alert.alert(t("common.error", { defaultValue: "Error" }), uploadError instanceof Error ? uploadError.message : t("profile.avatarUploadFailed", { defaultValue: "Failed to upload avatar. Please try again." }));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function uploadAvatar(uri: string, userId: string) {
    if (!supabase) {
      throw new Error(t("profile.avatarSupabaseRequired", { defaultValue: "Supabase must be configured before profile photos can upload." }));
    }

    const extension = getImageExtension(uri);
    const fileBody = decode(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }));
    const filePath = `${userId}/avatar.${extension}`;

    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, fileBody, {
      cacheControl: "3600",
      contentType: getImageMimeType(extension),
      upsert: true
    });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const nextAvatarUrl = data.publicUrl;

    const { error: updateError } = await supabase.from("profiles").update({ avatar_url: nextAvatarUrl, updated_at: new Date().toISOString() }).eq("id", userId);
    if (updateError) {
      throw updateError;
    }

    return nextAvatarUrl;
  }

  async function handleSave() {
    if (!user || !supabase) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), t("profile.signInToEdit", { defaultValue: "Please sign in before editing your profile." }));
      return;
    }

    const fullName = form.fullName.trim();
    const username = form.username.trim().replace(/^@+/, "").toLowerCase();
    const bio = form.bio.trim();
    const age = Number.parseInt(form.age, 10);
    const heightCm = Number.parseFloat(form.heightCm);
    const weightKg = Number.parseFloat(form.weightKg);

    if (usernameStatus !== "available" || verifiedUsername !== username) {
      Alert.alert("Username not ready", usernameStatus === "taken" ? "This username is already taken." : "Wait for the availability check, or choose a valid username.");
      return;
    }
    if (!fullName || !age || !heightCm || !weightKg) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), t("profile.editValidation", { defaultValue: "Please complete your name, age, height, and weight." }));
      return;
    }

    setSaving(true);
    try {
      const input = {
        fullName,
        age,
        gender: form.gender,
        heightCm,
        weightKg,
        fitnessGoal: form.fitnessGoal,
        activityLevel: form.activityLevel
      };
      const targets = calculateTargets(input);
      const { error } = await supabase.from("profiles").update({
        full_name: fullName,
        handle: username,
        bio: bio || null,
        age,
        gender: form.gender,
        height_cm: heightCm,
        weight_kg: weightKg,
        goal: getGoalLabel(form.fitnessGoal),
        fitness_goal: form.fitnessGoal,
        activity_level: form.activityLevel,
        daily_calorie_goal: targets.dailyCalorieGoal,
        daily_protein_goal: targets.dailyProteinGoal,
        daily_carbs_goal: targets.dailyCarbsGoal,
        daily_fat_goal: targets.dailyFatGoal,
        daily_step_goal: targets.dailyStepGoal,
        daily_water_goal: targets.dailyWaterGoal,
        units: profile.units ?? "metric",
        updated_at: new Date().toISOString()
      }).eq("id", user.id);

      if (error) {
        if (error.code === "23505" && error.message.toLowerCase().includes("handle")) {
          throw new Error(t("profile.usernameTaken", { defaultValue: "That username is already in use. Please choose another one." }));
        }
        throw error;
      }

      updateCachedProfile({
        fullName,
        handle: `@${username}`,
        bio,
        age,
        gender: form.gender,
        heightCm,
        weightKg,
        goal: getGoalLabel(form.fitnessGoal),
        fitnessGoal: form.fitnessGoal,
        activityLevel: form.activityLevel,
        activityLabel: getActivityLabel(form.activityLevel),
        dailyCalorieGoal: targets.dailyCalorieGoal,
        dailyProteinGoal: targets.dailyProteinGoal,
        dailyCarbsGoal: targets.dailyCarbsGoal,
        dailyFatGoal: targets.dailyFatGoal,
        dailyStepGoal: targets.dailyStepGoal,
        dailyWaterGoal: targets.dailyWaterGoal,
        units: profile.units ?? "metric"
      });
      void refreshProfile({ silent: true });
      returnToProfile();
    } catch (error) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), error instanceof Error ? error.message : t("profile.profileSaveFailed", { defaultValue: "Failed to save profile. Please try again." }));
    } finally {
      setSaving(false);
    }
  }

  const avatarInitial = (form.fullName || profile.email || user?.email || "F").trim().slice(0, 1).toUpperCase();

  if (!fontsLoaded || loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>{t("profile.loading", { defaultValue: "Loading profile..." })}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.back", { defaultValue: "Back" })} hitSlop={12} onPress={returnToProfile} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <ChevronLeft color={colors.textSecondary} size={24} strokeWidth={2.8} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("profile.editProfile", { defaultValue: "Edit Profile" })}</Text>
        </View>
        <Pressable accessibilityRole="button" disabled={saving} onPress={handleSave} style={({ pressed }) => [styles.headerSaveButton, pressed && styles.pressed, saving && styles.disabled]}>
          <Text style={styles.headerSaveText}>{saving ? t("common.saving", { defaultValue: "Saving..." }) : t("common.save", { defaultValue: "Save" })}</Text>
        </Pressable>
      </Animated.View>

      <KeyboardAvoidingView
        style={styles.keyboardShell}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}
      >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Animated.View entering={FadeInUp.delay(100).duration(500)} style={styles.profileCard}>
          <View style={styles.avatarSection}>
            <Pressable accessibilityRole="button" disabled={uploadingAvatar} onPress={handleAvatarPress} style={({ pressed }) => [styles.avatarPressable, pressed && styles.pressed, uploadingAvatar && styles.disabled]}>
              <LinearGradient colors={[colors.accent, colors.purple]} style={styles.avatarBorder}>
                <View style={styles.avatar}>
                  {avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatarImage} /> : <Text style={styles.avatarInitial}>{avatarInitial}</Text>}
                </View>
              </LinearGradient>
              <LinearGradient colors={[colors.accent, colors.purple]} style={styles.avatarEditButton}>
                {uploadingAvatar ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Camera color="#FFFFFF" size={15} strokeWidth={2.7} />}
              </LinearGradient>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={uploadingAvatar} onPress={handleAvatarPress} style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={styles.changePhotoText}>{uploadingAvatar ? t("profile.uploadingAvatar", { defaultValue: "Uploading photo..." }) : t("profile.changeProfilePhoto", { defaultValue: "Change Profile Photo" })}</Text>
            </Pressable>
          </View>

          <Field label={t("profile.fullName", { defaultValue: "Full Name" })} value={form.fullName} placeholder={t("profile.fullNamePlaceholder", { defaultValue: "Enter your full name" })} onChangeText={(fullName) => setForm((current) => ({ ...current, fullName }))} />
          <View style={styles.field}>
            <View style={styles.labelRow}><Text style={styles.fieldLabel}>Username</Text><Text style={styles.characterCount}>{form.username.length}/30</Text></View>
            <View style={styles.inputWrap}><Text style={styles.usernamePrefix}>@</Text><TextInput value={form.username} onChangeText={(username) => setForm((current) => ({ ...current, username: username.replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9._]/g, "") }))} maxLength={30} autoCapitalize="none" autoCorrect={false} placeholder="your_username" placeholderTextColor={colors.textMuted} style={[styles.fieldInput, styles.usernameInput]} />{usernameStatus === "checking" ? <ActivityIndicator accessibilityLabel="Checking username" color={colors.accent} /> : usernameStatus === "available" ? <CheckCircle2 accessibilityLabel="Username available" color="#059669" size={22} /> : <XCircle accessibilityLabel={usernameStatus === "taken" ? "Username taken" : "Username not verified"} color="#DC2626" size={22} />}</View>
            <Text accessibilityLiveRegion="polite" style={styles.helperText}>{usernameStatus === "taken" ? "This username is already taken." : usernameStatus === "error" ? "Availability could not be checked. Please retry." : "1-30 characters: letters, numbers, periods, and underscores. No leading, trailing, or repeated periods."}</Text>
          </View>
          <View style={styles.field}>
            <View style={styles.labelRow}><Text style={styles.fieldLabel}>Profile description</Text><Text style={styles.characterCount}>{form.bio.length}/150</Text></View>
            <TextInput value={form.bio} onChangeText={(bio) => setForm((current) => ({ ...current, bio }))} maxLength={150} multiline textAlignVertical="top" placeholder="Tell the Peefit community about yourself" placeholderTextColor={colors.textMuted} style={[styles.fieldInput, styles.bioInput]} />
            <Text style={styles.helperText}>A short description shown on your public profile.</Text>
          </View>
          <Field label={t("profile.age", { defaultValue: "Age" })} value={form.age} placeholder="25" keyboardType="numeric" onChangeText={(age) => setForm((current) => ({ ...current, age }))} />

          <PillSelector label={t("profile.gender", { defaultValue: "Gender" })} variant="gender" options={genderOptions.map((option) => ({ id: option.id, label: t(getGenderTranslationKey(option.id), { defaultValue: option.label }) }))} value={form.gender} onChange={(gender) => setForm((current) => ({ ...current, gender }))} />

          <View style={styles.row}>
            <Field label={t("profile.height", { defaultValue: "Height" })} value={form.heightCm} placeholder="180" unit="CM" keyboardType="numeric" onChangeText={(heightCm) => setForm((current) => ({ ...current, heightCm }))} style={styles.halfField} />
            <Field label={t("profile.weight", { defaultValue: "Weight" })} value={form.weightKg} placeholder="75" unit="KG" keyboardType="numeric" onChangeText={(weightKg) => setForm((current) => ({ ...current, weightKg }))} style={styles.halfField} />
          </View>

          <PillSelector label={t("profile.fitnessGoal", { defaultValue: "Fitness Goal" })} variant="tag" options={fitnessGoals.map((goal) => ({ id: goal.id, label: t(getGoalTranslationKey(goal.id), { defaultValue: goal.label }) }))} value={form.fitnessGoal} onChange={(fitnessGoal) => setForm((current) => ({ ...current, fitnessGoal }))} />
          <ActivitySelector value={form.activityLevel} onChange={(activityLevel) => setForm((current) => ({ ...current, activityLevel }))} />
        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  placeholder,
  keyboardType,
  unit,
  onChangeText,
  style
}: {
  label: string;
  value: string;
  placeholder: string;
  keyboardType?: "default" | "numeric";
  unit?: string;
  onChangeText: (value: string) => void;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholder={placeholder} placeholderTextColor={colors.textMuted} style={[styles.fieldInput, unit && styles.fieldInputWithUnit]} />
        {unit ? <Text style={styles.unitText}>{unit}</Text> : null}
      </View>
    </View>
  );
}

function PillSelector<T extends string>({
  label,
  options,
  value,
  onChange,
  variant
}: {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  variant: "gender" | "tag";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={variant === "gender" ? styles.genderPills : styles.goalTags}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(option.id)} style={({ pressed }) => [variant === "gender" ? styles.genderPill : styles.goalTag, selected && styles.selectionActive, pressed && styles.pressed]}>
              <Text style={[variant === "gender" ? styles.genderPillText : styles.goalTagText, selected && styles.selectionActiveText]} numberOfLines={1}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ActivitySelector({ value, onChange }: { value: ActivityLevelId; onChange: (value: ActivityLevelId) => void }) {
  const { t } = useTranslation();

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{t("profile.activityLevel", { defaultValue: "Activity Level" })}</Text>
      <View style={styles.activityOptions}>
        {activityLevels.map((level) => {
          const selected = level.id === value;
          return (
            <Pressable key={level.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(level.id)} style={({ pressed }) => [styles.activityOption, selected && styles.activityOptionActive, pressed && styles.pressed]}>
              <View style={styles.activityCopy}>
                <Text style={styles.activityTitle}>{t(`activityLevels.${level.id}`, { defaultValue: level.label })}</Text>
                <Text style={styles.activitySub} numberOfLines={2}>{t(`activityDescriptions.${level.id}`, { defaultValue: level.description })}</Text>
              </View>
              <CheckCircle2 color={selected ? colors.accent : "transparent"} size={22} strokeWidth={2.6} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createForm(profile: ReturnType<typeof useProfile>["profile"]): EditProfileForm {
  return {
    fullName: profile.fullName ?? "",
    username: (profile.handle ?? profile.fullName?.toLowerCase().replace(/[^a-z0-9]+/g, "_") ?? "peefit_member").replace(/^@+/, "").slice(0, 30),
    bio: profile.bio ?? "",
    age: profile.age ? String(profile.age) : "",
    gender: profile.gender ?? "other",
    heightCm: profile.heightCm ? String(profile.heightCm) : "",
    weightKg: profile.weightKg ? String(profile.weightKg) : "",
    fitnessGoal: profile.fitnessGoal ?? "maintain",
    activityLevel: profile.activityLevel ?? "sedentary"
  };
}

function getGenderTranslationKey(gender: Gender) {
  return `onboarding.personalInfo.${gender}`;
}

function getGoalTranslationKey(goal: FitnessGoalId) {
  const keys: Record<FitnessGoalId, string> = {
    lose_fat: "onboarding.goal.loseFat",
    build_muscle: "onboarding.goal.buildMuscle",
    maintain: "onboarding.goal.maintain",
    improve_endurance: "onboarding.goal.improveEndurance"
  };

  return keys[goal];
}

function appendAvatarCacheBust(url: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${Date.now()}`;
}

function getImageExtension(uri: string) {
  const extension = uri.split("?")[0]?.split(".").pop()?.toLowerCase();
  if (extension === "png" || extension === "webp" || extension === "heic" || extension === "heif") {
    return extension;
  }
  return "jpg";
}

function getImageMimeType(extension: string) {
  if (extension === "png") {
    return "image/png";
  }
  if (extension === "webp") {
    return "image/webp";
  }
  if (extension === "heic" || extension === "heif") {
    return "image/heic";
  }
  return "image/jpeg";
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  keyboardShell: {
    flex: 1
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  loadingText: {
    color: colors.textSecondary,
    marginTop: 12,
    fontSize: 15,
    fontFamily: "BeVietnamPro"
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.78)",
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "#EEE7FF"
  },
  headerTitle: {
    flex: 1,
    color: colors.primary,
    fontSize: 20,
    fontFamily: "ManropeExtraBold",
    letterSpacing: -0.3,
    lineHeight: 25
  },
  headerSaveButton: {
    minWidth: 54,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 999
  },
  headerSaveText: {
    color: colors.accent,
    fontSize: 14,
    fontFamily: "BeVietnamProBold"
  },
  scrollContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28
  },
  profileCard: {
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 24,
    paddingBottom: 22,
    borderRadius: 26,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 5
  },
  avatarSection: {
    alignItems: "center",
    gap: 10,
    marginBottom: 4
  },
  avatarPressable: {
    position: "relative"
  },
  avatarBorder: {
    width: 92,
    height: 92,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 46,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 5
  },
  avatar: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 4,
    borderColor: "#FFFFFF",
    borderRadius: 42,
    backgroundColor: colors.primary
  },
  avatarImage: {
    width: "100%",
    height: "100%"
  },
  avatarInitial: {
    color: "#FFFFFF",
    fontSize: 32,
    fontFamily: "ManropeExtraBold"
  },
  avatarEditButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    borderRadius: 15,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4
  },
  changePhotoText: {
    color: colors.accent,
    fontSize: 13,
    fontFamily: "BeVietnamProBold"
  },
  field: {
    gap: 7
  },
  fieldLabel: {
    color: colors.textSecondary,
    paddingLeft: 4,
    fontSize: 12,
    fontFamily: "BeVietnamProBold",
    lineHeight: 16
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 4
  },
  characterCount: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: "BeVietnamProBold"
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: "BeVietnamPro",
    paddingLeft: 4
  },
  usernamePrefix: {
    position: "absolute",
    left: 15,
    zIndex: 1,
    color: colors.accent,
    fontSize: 16,
    fontFamily: "ManropeBold"
  },
  usernameInput: {
    paddingLeft: 32
  },
  bioInput: {
    minHeight: 92,
    paddingTop: 13,
    textAlignVertical: "top"
  },
  inputWrap: {
    position: "relative",
    justifyContent: "center"
  },
  fieldInput: {
    minHeight: 48,
    color: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: "rgba(107,56,212,0.14)",
    borderRadius: 14,
    backgroundColor: colors.input,
    fontSize: 14,
    fontFamily: "BeVietnamPro",
    lineHeight: 19
  },
  fieldInputWithUnit: {
    paddingRight: 48
  },
  unitText: {
    position: "absolute",
    right: 14,
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: "ManropeBold"
  },
  row: {
    flexDirection: "row",
    gap: 12
  },
  halfField: {
    flex: 1
  },
  genderPills: {
    flexDirection: "row",
    gap: 8
  },
  genderPill: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.input
  },
  genderPillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamProBold"
  },
  goalTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  goalTag: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.input
  },
  goalTagText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: "BeVietnamProBold"
  },
  selectionActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 3
  },
  selectionActiveText: {
    color: "#FFFFFF"
  },
  activityOptions: {
    gap: 8
  },
  activityOption: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.input
  },
  activityOptionActive: {
    borderColor: colors.accent,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  activityCopy: {
    flex: 1,
    minWidth: 0
  },
  activityTitle: {
    color: colors.primary,
    fontSize: 14,
    fontFamily: "ManropeBold",
    lineHeight: 19
  },
  activitySub: {
    color: colors.textSecondary,
    marginTop: 2,
    fontSize: 11,
    fontFamily: "BeVietnamPro",
    lineHeight: 16
  },
  disabled: {
    opacity: 0.58
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
