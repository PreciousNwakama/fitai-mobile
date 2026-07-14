import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { activityLevels, fitnessGoals, genderOptions, useProfile, type ActivityLevelId, type FitnessGoalId, type Gender } from "../data/profile";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { calculateTargets, getActivityLabel, getGoalLabel } from "../services/ProfileService";

type EditProfileForm = {
  fullName: string;
  age: string;
  gender: Gender;
  heightCm: string;
  weightKg: string;
  fitnessGoal: FitnessGoalId;
  activityLevel: ActivityLevelId;
};

export function EditProfileScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile, loading, refreshProfile, updateCachedProfile } = useProfile();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<EditProfileForm>(() => createForm(profile));

  useEffect(() => {
    setForm(createForm(profile));
  }, [profile]);

  function returnToProfile() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Profile" });
  }

  async function handleSave() {
    if (!user || !supabase) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), t("profile.signInToEdit", { defaultValue: "Please sign in before editing your profile." }));
      return;
    }

    const fullName = form.fullName.trim();
    const age = Number.parseInt(form.age, 10);
    const heightCm = Number.parseFloat(form.heightCm);
    const weightKg = Number.parseFloat(form.weightKg);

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
        throw error;
      }

      updateCachedProfile({
        fullName,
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
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else if ("pop" in navigation && typeof navigation.pop === "function") {
        navigation.pop();
      } else {
        navigation.navigate("Main", { screen: "Profile" });
      }
    } catch (error) {
      Alert.alert(t("common.error", { defaultValue: "Error" }), error instanceof Error ? error.message : t("profile.profileSaveFailed", { defaultValue: "Failed to save profile. Please try again." }));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6c3ce1" />
          <Text style={styles.loadingText}>{t("profile.loading", { defaultValue: "Loading profile..." })}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={returnToProfile} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <ChevronLeft color="#cebdff" size={24} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("profile.editProfileInfo", { defaultValue: "Edit Profile Info" })}</Text>
        <Pressable accessibilityRole="button" disabled={saving} onPress={handleSave} style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabled]}>
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.saveGradient}>
            <Text style={styles.saveButtonText}>{saving ? t("common.saving", { defaultValue: "Saving..." }) : t("common.save", { defaultValue: "Save" })}</Text>
          </LinearGradient>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <BlurView intensity={22} tint="dark" style={styles.formCard}>
          <Field label={t("profile.fullName", { defaultValue: "Full Name" })} value={form.fullName} placeholder={t("profile.fullNamePlaceholder", { defaultValue: "Enter your full name" })} onChangeText={(fullName) => setForm((current) => ({ ...current, fullName }))} />
          <Field label={t("profile.age", { defaultValue: "Age" })} value={form.age} placeholder="25" keyboardType="numeric" onChangeText={(age) => setForm((current) => ({ ...current, age }))} />

          <Selector label={t("profile.gender")} options={genderOptions.map((option) => ({ id: option.id, label: t(getGenderTranslationKey(option.id), { defaultValue: option.label }) }))} value={form.gender} onChange={(gender) => setForm((current) => ({ ...current, gender }))} />

          <View style={styles.row}>
            <Field label={t("profile.heightCm", { defaultValue: "Height (cm)" })} value={form.heightCm} placeholder="180" keyboardType="numeric" onChangeText={(heightCm) => setForm((current) => ({ ...current, heightCm }))} style={styles.halfField} />
            <Field label={t("profile.weightKg", { defaultValue: "Weight (kg)" })} value={form.weightKg} placeholder="75" keyboardType="numeric" onChangeText={(weightKg) => setForm((current) => ({ ...current, weightKg }))} style={styles.halfField} />
          </View>

          <Selector label={t("profile.fitnessGoal", { defaultValue: "Fitness Goal" })} options={fitnessGoals.map((goal) => ({ id: goal.id, label: t(getGoalTranslationKey(goal.id), { defaultValue: goal.label }) }))} value={form.fitnessGoal} onChange={(fitnessGoal) => setForm((current) => ({ ...current, fitnessGoal }))} />
          <Selector label={t("profile.activityLevel", { defaultValue: "Activity Level" })} options={activityLevels.map((level) => ({ id: level.id, label: t(`activityLevels.${level.id}`, { defaultValue: level.label }) }))} value={form.activityLevel} onChange={(activityLevel) => setForm((current) => ({ ...current, activityLevel }))} />
        </BlurView>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  placeholder,
  keyboardType,
  onChangeText,
  style
}: {
  label: string;
  value: string;
  placeholder: string;
  keyboardType?: "default" | "numeric";
  onChangeText: (value: string) => void;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholder={placeholder} placeholderTextColor="rgba(255,255,255,0.32)" style={styles.fieldInput} />
    </View>
  );
}

function Selector<T extends string>({ label, options, value, onChange }: { label: string; options: Array<{ id: T; label: string }>; value: T; onChange: (value: T) => void }) {
  return (
    <View style={styles.selectorContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorScroll}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(option.id)} style={({ pressed }) => [styles.selectorPill, selected && styles.selectorPillActive, pressed && styles.pressed]}>
              <Text style={[styles.selectorPillText, selected && styles.selectorPillTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function createForm(profile: ReturnType<typeof useProfile>["profile"]): EditProfileForm {
  return {
    fullName: profile.fullName ?? "",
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  loadingText: {
    color: "rgba(255,255,255,0.56)",
    marginTop: 12,
    fontSize: 16
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  headerTitle: {
    flex: 1,
    color: "#e7e0ee",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center"
  },
  saveButton: {
    minWidth: 76,
    height: 40,
    overflow: "hidden",
    borderRadius: 12
  },
  saveGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800"
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48
  },
  formCard: {
    overflow: "hidden",
    gap: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  field: {
    gap: 6
  },
  fieldLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  fieldInput: {
    minHeight: 48,
    color: "#e7e0ee",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)",
    fontSize: 16
  },
  row: {
    flexDirection: "row",
    gap: 12
  },
  halfField: {
    flex: 1
  },
  selectorContainer: {
    gap: 8
  },
  selectorScroll: {
    gap: 8
  },
  selectorPill: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  selectorPillActive: {
    borderColor: "#6c3ce1",
    backgroundColor: "#6c3ce1"
  },
  selectorPillText: {
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "800"
  },
  selectorPillTextActive: {
    color: "#ffffff"
  },
  disabled: {
    opacity: 0.5
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  }
});
