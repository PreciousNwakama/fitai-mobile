import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Armchair, Brain, CalendarDays, ChevronLeft, Clock3, Dumbbell, Flame, Footprints, HeartPulse, Home, MessageCircle, Mountain, Ruler, Scale, ShieldCheck, Sparkles, Target, Utensils, UserRound, Zap } from "lucide-react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions
} from "react-native";
import Animated, { FadeInDown, FadeInUp, ZoomIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import {
  activityLevels,
  fitnessGoals,
  type ActivityLevelId,
  type FitnessGoalId,
  type Gender,
  useProfile
} from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { applyReminderPreferences } from "../services/NotificationService";
import {
  saveGoalDraft,
  savePersonalInfoDraft,
  type BiggestBarrier,
  type CoachTone,
  type DashboardFocus,
  type ExperienceLevel,
  type MotivationStyle,
  type NutritionStyle,
  type PersonalInfoDraftInput,
  type PersonalizationProfile,
  type PreferredWorkoutType,
  type ReminderPreference
} from "../services/ProfileService";
import { useAuth } from "../data/auth";
import { theme } from "../theme";

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, "EditOnboarding"> & {
    getParent: <T>() => T | undefined;
  };
};
type Step = "personal" | "goal" | "activity" | "experience" | "preferences_one" | "insight_one" | "preferences_two" | "insight_two" | "coaching" | "preview";
type GenderChoice = "male" | "female" | "non_binary" | "skip";
type HeightUnit = "cm" | "ft";
type WeightUnit = "kg" | "lb";
type ActivityIcon = typeof Armchair;
type GoalIcon = typeof Dumbbell;
type AdaptiveIcon = typeof Sparkles;

const steps: Step[] = ["personal", "goal", "activity", "experience", "preferences_one", "insight_one", "preferences_two", "insight_two", "coaching", "preview"];
const personalLightColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.72)",
  cardBorder: "rgba(255,255,255,0.3)",
  input: "rgba(255,255,255,0.4)",
  inputBorder: "rgba(123,116,134,0.15)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  textMuted: "rgba(26,26,46,0.42)",
  primary: "#6B38D4",
  primaryContainer: "#8455EF",
  inactiveDot: "#CBC3D7"
};
const genderChoices: Array<{ id: GenderChoice; labelKey: string; fallback: string }> = [
  { id: "male", labelKey: "onboarding.personalInfo.male", fallback: "Male" },
  { id: "female", labelKey: "onboarding.personalInfo.female", fallback: "Female" },
  { id: "non_binary", labelKey: "onboarding.personalInfo.other", fallback: "Other" }
];

const activityVisuals: Record<ActivityLevelId, { Icon: ActivityIcon; description: string }> = {
  sedentary: {
    Icon: Armchair,
    description: "Little to no exercise, office job"
  },
  lightly_active: {
    Icon: Footprints,
    description: "Light exercise 1-3 days/week"
  },
  moderately_active: {
    Icon: Dumbbell,
    description: "Moderate exercise 3-5 days/week"
  },
  very_active: {
    Icon: Zap,
    description: "Hard exercise 6-7 days/week"
  },
  extra_active: {
    Icon: Mountain,
    description: "Very intense exercise or physical job"
  }
};

const goalVisuals: Record<FitnessGoalId, { Icon: GoalIcon; description: string; accentColor: string }> = {
  lose_fat: {
    Icon: Flame,
    description: "Burn calories",
    accentColor: "#FF7043"
  },
  build_muscle: {
    Icon: Dumbbell,
    description: "Gain strength",
    accentColor: "#6B38D4"
  },
  maintain: {
    Icon: Scale,
    description: "Stay fit",
    accentColor: "#006387"
  },
  improve_endurance: {
    Icon: Footprints,
    description: "Better cardio",
    accentColor: "#006A61"
  }
};

const experienceOptions: Array<{ id: ExperienceLevel; title: string; body: string; Icon: AdaptiveIcon }> = [
  { id: "beginner", title: "I am starting fresh", body: "Keep language simple and wins easy to reach.", Icon: Sparkles },
  { id: "intermediate", title: "I know the basics", body: "Balance guidance with useful metrics.", Icon: Dumbbell },
  { id: "advanced", title: "I train seriously", body: "Show performance, recovery, and macro controls.", Icon: Brain }
];

const barrierOptions: Array<{ id: BiggestBarrier; title: string; body: string; Icon: AdaptiveIcon }> = [
  { id: "time", title: "Time", body: "Short plans and quick wins.", Icon: Clock3 },
  { id: "cravings", title: "Cravings", body: "Meal timing and snack support.", Icon: Utensils },
  { id: "motivation", title: "Motivation", body: "More encouragement and reminders.", Icon: HeartPulse },
  { id: "knowledge", title: "Knowing what to do", body: "More explanations and coaching.", Icon: Brain },
  { id: "consistency", title: "Consistency", body: "Simple routines and habit streaks.", Icon: Target },
  { id: "recovery", title: "Recovery", body: "Sleep, rest, and gentle pacing.", Icon: Sparkles }
];

const workoutOptions: Array<{ id: PreferredWorkoutType; title: string; body: string; Icon: AdaptiveIcon }> = [
  { id: "home", title: "Home", body: "No-gym plans and bodyweight moves.", Icon: Home },
  { id: "gym", title: "Gym", body: "Machines, weights, and structured lifts.", Icon: Dumbbell },
  { id: "studio", title: "Studio", body: "Classes, mobility, yoga, and guided sessions.", Icon: HeartPulse },
  { id: "outdoor", title: "Outdoor", body: "Walking, running, cycling, and fresh air.", Icon: Footprints },
  { id: "mixed", title: "Mixed", body: "A flexible plan across home, gym, and outdoors.", Icon: Sparkles }
];

const nutritionOptions: Array<{ id: NutritionStyle; title: string; body: string; Icon: AdaptiveIcon }> = [
  { id: "balanced", title: "Balanced", body: "A realistic mix of calories, macros, and flexibility.", Icon: Utensils },
  { id: "high_protein", title: "High protein", body: "Prioritize protein for fullness and muscle support.", Icon: Dumbbell },
  { id: "plant_forward", title: "Plant-forward", body: "More vegetables, grains, legumes, and lighter meals.", Icon: Sparkles },
  { id: "quick_simple", title: "Quick and simple", body: "Fast meals, fewer ingredients, easy tracking.", Icon: Clock3 },
  { id: "flexible", title: "Flexible", body: "Room for social meals without losing the plan.", Icon: HeartPulse }
];

export function OnboardingShellScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile, saveOnboarding, saving, error } = useProfile();
  const [stepIndex, setStepIndex] = useState(0);
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [genderChoice, setGenderChoice] = useState<GenderChoice | undefined>(mapGenderToChoice(profile.gender as Gender | undefined));
  const [heightCm, setHeightCm] = useState(profile.heightCm?.toString() ?? "");
  const [weightKg, setWeightKg] = useState(profile.weightKg?.toString() ?? "");
  const [heightUnit, setHeightUnit] = useState<HeightUnit>("cm");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalId | undefined>(profile.fitnessGoal ?? "build_muscle");
  const [activityLevel, setActivityLevel] = useState<ActivityLevelId | undefined>(profile.activityLevel ?? "moderately_active");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(profile.personalization?.experienceLevel ?? "beginner");
  const [biggestBarrier, setBiggestBarrier] = useState<BiggestBarrier>(profile.personalization?.biggestBarrier ?? "consistency");
  const [biggestBarriers, setBiggestBarriers] = useState<BiggestBarrier[]>(profile.personalization?.biggestBarriers ?? [profile.personalization?.biggestBarrier ?? "consistency"]);
  const [preferredWorkoutType, setPreferredWorkoutType] = useState<PreferredWorkoutType>(profile.personalization?.preferredWorkoutType ?? "mixed");
  const [preferredWorkoutTypes, setPreferredWorkoutTypes] = useState<PreferredWorkoutType[]>(profile.personalization?.preferredWorkoutTypes ?? [profile.personalization?.preferredWorkoutType ?? "mixed"]);
  const [nutritionStyle, setNutritionStyle] = useState<NutritionStyle>(profile.personalization?.nutritionStyle ?? "balanced");
  const [nutritionStyles, setNutritionStyles] = useState<NutritionStyle[]>(profile.personalization?.nutritionStyles ?? [profile.personalization?.nutritionStyle ?? "balanced"]);
  const [reminderPreference, setReminderPreference] = useState<ReminderPreference>(profile.personalization?.reminderPreference ?? "gentle");
  const [coachTone, setCoachTone] = useState<CoachTone>(profile.personalization?.coachTone ?? "encouraging");
  const [motivationStyle, setMotivationStyle] = useState<MotivationStyle>(profile.personalization?.motivationStyle ?? "gentle");
  const [targetWeightKg, setTargetWeightKg] = useState(profile.personalization?.targetWeightKg?.toString() ?? "");
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState(profile.personalization?.trainingDaysPerWeek?.toString() ?? "");
  const [proteinConfidence, setProteinConfidence] = useState<PersonalizationProfile["proteinConfidence"]>(profile.personalization?.proteinConfidence ?? "medium");
  const [cardioBaseline, setCardioBaseline] = useState<PersonalizationProfile["cardioBaseline"]>(profile.personalization?.cardioBaseline ?? "medium");
  const [mealTiming, setMealTiming] = useState<PersonalizationProfile["mealTiming"]>(profile.personalization?.mealTiming ?? "flexible");
  const [savingDraft, setSavingDraft] = useState(false);
  const [message, setMessage] = useState("");
  const currentStep = steps[stepIndex];
  const isLightOnboarding = true;
  const personalInput = getPersonalInput({
    fullName,
    age,
    genderChoice,
    height: heightCm,
    heightUnit,
    weight: weightKg,
    weightUnit
  });
  const parsedInput = getParsedInput({
    personalInput,
    fitnessGoal,
    activityLevel,
    personalization: buildPersonalization({
      personalInput,
      fitnessGoal,
      experienceLevel,
      motivationStyle,
      biggestBarrier,
      biggestBarriers,
      preferredWorkoutType,
      preferredWorkoutTypes,
      nutritionStyle,
      nutritionStyles,
      reminderPreference,
      coachTone,
      targetWeightKg,
      trainingDaysPerWeek,
      proteinConfidence,
      cardioBaseline,
      mealTiming
    })
  });
  async function next() {
    setMessage("");

    if (currentStep === "personal" && !personalInput) {
      setMessage(t("onboarding.errors.completePersonal", { defaultValue: "Please complete full name, age, gender, height, and weight." }));
      return;
    }

    if (currentStep === "personal" && personalInput && user) {
      setSavingDraft(true);
      try {
        await savePersonalInfoDraft(user, personalInput);
      } catch {
        // Draft sync should never block onboarding. Final completion is cached locally and retried remotely.
      } finally {
        setSavingDraft(false);
      }
    }

    if (currentStep === "goal" && !fitnessGoal) {
      setMessage(t("onboarding.errors.chooseGoal", { defaultValue: "Please choose your main fitness goal." }));
      return;
    }

    if (currentStep === "goal" && personalInput && fitnessGoal && user) {
      setSavingDraft(true);
      try {
        await saveGoalDraft(user, { ...personalInput, fitnessGoal });
      } catch {
        // Draft sync should never block onboarding. Final completion is cached locally and retried remotely.
      } finally {
        setSavingDraft(false);
      }
    }

    if (currentStep === "activity" && !activityLevel) {
      setMessage(t("onboarding.errors.chooseActivity", { defaultValue: "Please choose your activity level." }));
      return;
    }

    if (currentStep === "preferences_one" && biggestBarriers.length === 0) {
      setMessage("Choose at least one thing that usually gets in the way.");
      return;
    }

    if (currentStep === "preferences_two" && (preferredWorkoutTypes.length === 0 || nutritionStyles.length === 0)) {
      setMessage("Choose at least one training place and one eating style.");
      return;
    }

    if (stepIndex < steps.length - 1) {
      setStepIndex((current) => current + 1);
    }
  }

  async function finish() {
    if (!parsedInput) {
      setMessage(t("onboarding.errors.completeAll", { defaultValue: "Please complete every onboarding field before finishing." }));
      return;
    }

    setMessage("");

    try {
      await saveOnboarding(parsedInput);
      if (user?.id) {
        void applyReminderPreferences(user.id, profile.dailyStepGoal ?? 10000);
      }
      if (rootNavigation) {
        rootNavigation.replace("Main", { screen: "Today" });
        return;
      }

      navigation.replace("Main", { screen: "Today" });
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : t("onboarding.errors.saveOnboarding", { defaultValue: "Could not save onboarding." }));
    }
  }

  async function skipGoal() {
    if (currentStep !== "goal") {
      return;
    }

    setFitnessGoal("maintain");
    setMessage("");

    if (!personalInput) {
      setMessage(t("onboarding.errors.completeBeforeSkip", { defaultValue: "Please complete your personal info before skipping goal selection." }));
      return;
    }

    if (user) {
      setSavingDraft(true);
      try {
        await saveGoalDraft(user, { ...personalInput, fitnessGoal: "maintain" });
      } catch {
        // Draft sync should never block onboarding. Final completion is cached locally and retried remotely.
      } finally {
        setSavingDraft(false);
      }
    }

    setStepIndex((current) => Math.min(current + 1, steps.length - 1));
  }

  function skipPersonal() {
    setMessage("");
    setStepIndex(1);
  }

  function back() {
    setMessage("");

    if (stepIndex > 0) {
      setStepIndex((current) => current - 1);
      return;
    }

    navigation.goBack();
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.keyboardView, isLightOnboarding && styles.lightKeyboardView]}>
      <AppScreen contentStyle={[styles.screen, isLightOnboarding && styles.lightScreen]}>
        {currentStep === "goal" || currentStep === "activity" ? (
          <View pointerEvents="none" style={styles.activityAtmosphere}>
            <View style={[styles.activityGlow, styles.activityGlowPurple]} />
            <View style={[styles.activityGlow, styles.activityGlowWarm]} />
          </View>
        ) : null}
        <View style={styles.topBar}>
          {currentStep === "personal" ? (
            <>
              <View style={styles.personalProgressDots}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <View key={index} style={[styles.personalProgressDot, index === 0 ? styles.personalProgressDotActive : styles.personalProgressDotInactive]} />
                ))}
              </View>
              <Pressable accessibilityRole="button" disabled={savingDraft} onPress={skipPersonal} style={({ pressed }) => [styles.personalSkipButton, pressed && styles.pressed]}>
                <Text style={styles.personalSkipText}>{t("common.skip")}</Text>
              </Pressable>
            </>
          ) : currentStep === "goal" ? (
            <>
              <View style={styles.goalProgressDots}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <View key={index} style={[styles.goalProgressDot, index === 1 ? styles.goalProgressDotActive : styles.goalProgressDotInactive]} />
                ))}
              </View>
              <Pressable accessibilityRole="button" disabled={savingDraft} onPress={() => void skipGoal()} style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}>
                <Text style={styles.skipText}>{t("common.skip")}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable accessibilityRole="button" onPress={back} style={({ pressed }) => [styles.backButton, currentStep === "activity" && styles.activityBackButton, pressed && styles.pressed]}>
                <ChevronLeft color={currentStep === "activity" ? personalLightColors.textPrimary : "#cebdff"} size={21} />
              </Pressable>
              {currentStep === "activity" ? (
                <View style={styles.premiumBadge}>
                  <Text style={styles.premiumBadgeText}>{t("onboarding.activity.premium")}</Text>
                </View>
              ) : (
                <View style={styles.progressDots}>
                {Array.from({ length: steps.length }).map((_, index) => (
                  <View key={index} style={[styles.progressDot, index <= stepIndex && styles.progressDotActive]} />
                ))}
                </View>
              )}
              <View style={styles.headerSpacer} />
            </>
          )}
        </View>

        {currentStep === "activity" ? (
          <View style={styles.activityProgressContainer}>
            <View style={styles.activityProgressHeader}>
              <Text style={styles.activityProgressLabel}>{t("onboarding.activity.step")}</Text>
              <Text style={styles.activityProgressPercent}>{t("onboarding.activity.complete")}</Text>
            </View>
            <View style={styles.activityProgressTrack}>
              <Animated.View entering={FadeInUp.delay(80).springify()} style={styles.activityProgressFill} />
            </View>
          </View>
        ) : null}

        <View style={[styles.header, isLightOnboarding && styles.lightHeader]}>
          <Text style={[styles.title, isLightOnboarding && styles.lightTitle]}>{getStepTitle(t, currentStep)}</Text>
          <Text style={[styles.subtitle, isLightOnboarding && styles.lightSubtitle]}>{getStepSubtitle(t, currentStep)}</Text>
        </View>

      {currentStep === "personal" ? (
        <PersonalInfoStep
          fullName={fullName}
          onFullNameChange={setFullName}
          age={age}
          onAgeChange={setAge}
          genderChoice={genderChoice}
          onGenderChoiceChange={setGenderChoice}
          heightCm={heightCm}
          onHeightChange={setHeightCm}
          heightUnit={heightUnit}
          onHeightUnitChange={setHeightUnit}
          weightKg={weightKg}
          onWeightChange={setWeightKg}
          weightUnit={weightUnit}
          onWeightUnitChange={setWeightUnit}
        />
      ) : null}

      {currentStep === "goal" ? (
        <GoalSelectionStep selectedGoal={fitnessGoal} onSelectGoal={setFitnessGoal} />
      ) : null}

      {currentStep === "activity" ? (
        <ActivityLevelStep selectedActivity={activityLevel} onSelectActivity={setActivityLevel} />
      ) : null}

      {currentStep === "experience" ? (
        <ExperienceStep selectedExperience={experienceLevel} onSelectExperience={setExperienceLevel} />
      ) : null}

      {currentStep === "preferences_one" ? (
        <PreferenceQuestionsOne
          mealTiming={mealTiming ?? "flexible"}
          onMealTimingChange={setMealTiming}
          biggestBarriers={biggestBarriers}
          onBiggestBarriersChange={(values) => {
            setBiggestBarriers(values);
            if (values[0]) setBiggestBarrier(values[0]);
          }}
        />
      ) : null}

      {currentStep === "insight_one" ? (
        <PersonalizedCheckpoint
          emoji="🎯"
          eyebrow="Checkpoint unlocked"
          title="You are in the right place."
          body={getBarrierCheckpointCopy(biggestBarriers, mealTiming ?? "flexible")}
          chips={biggestBarriers.map(getBarrierLabel)}
          remaining="Just a few small steps left—we are already shaping your plan."
        />
      ) : null}

      {currentStep === "preferences_two" ? (
        <PreferenceQuestionsTwo
          preferredWorkoutTypes={preferredWorkoutTypes}
          onPreferredWorkoutTypesChange={(values) => {
            setPreferredWorkoutTypes(values);
            if (values[0]) setPreferredWorkoutType(values[0]);
          }}
          nutritionStyles={nutritionStyles}
          onNutritionStylesChange={(values) => {
            setNutritionStyles(values);
            if (values[0]) setNutritionStyle(values[0]);
          }}
        />
      ) : null}

      {currentStep === "insight_two" ? (
        <PersonalizedCheckpoint
          emoji="⚡"
          eyebrow="Plan power-up"
          title="Your routine is taking shape."
          body={getRoutineCheckpointCopy(preferredWorkoutTypes, nutritionStyles)}
          chips={[...preferredWorkoutTypes.map(getWorkoutLabel), ...nutritionStyles.map(getNutritionLabel)]}
          remaining="Almost there. One final coaching choice, then your goals are ready."
        />
      ) : null}

      {currentStep === "coaching" ? (
        <CoachingPreferenceStep
          reminderPreference={reminderPreference}
          onReminderPreferenceChange={setReminderPreference}
          coachTone={coachTone}
          onCoachToneChange={setCoachTone}
          motivationStyle={motivationStyle}
          onMotivationStyleChange={setMotivationStyle}
        />
      ) : null}

      {currentStep === "preview" && parsedInput ? (
        <PlanPreviewStep input={parsedInput} />
      ) : null}

      {message || error ? <Text style={styles.message}>{message || error}</Text> : null}

      {currentStep === "preview" ? (
        <View style={styles.activityActionContainer}>
          <PersonalContinueButton disabled={!parsedInput || saving} onPress={finish}>
            {saving ? t("common.saving", { defaultValue: "Saving..." }) : t("onboarding.preview.start", { defaultValue: "Start my Peefit plan" })}
          </PersonalContinueButton>
        </View>
        ) : currentStep === "goal" ? (
        <View style={styles.goalActionContainer}>
          <PersonalContinueButton disabled={!fitnessGoal || savingDraft} onPress={() => void next()}>
            {savingDraft ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue")}
          </PersonalContinueButton>
        </View>
      ) : (
        <View style={styles.personalActionContainer}>
          <PersonalContinueButton disabled={(currentStep === "personal" && !personalInput) || savingDraft} onPress={() => void next()}>
            {savingDraft ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue")}
          </PersonalContinueButton>
        </View>
      )}
      {currentStep === "personal" ? (
        <Text style={styles.termsText}>
          {t("common.agreePrefix", { defaultValue: "By continuing, you agree to our" })} <Text style={styles.termsLink}>{t("common.terms")}</Text> {t("common.and", { defaultValue: "and" })} <Text style={styles.termsLink}>{t("common.privacy")}</Text>.
        </Text>
      ) : null}
      </AppScreen>
    </KeyboardAvoidingView>
  );
}

function PersonalInfoStep({
  fullName,
  onFullNameChange,
  age,
  onAgeChange,
  genderChoice,
  onGenderChoiceChange,
  heightCm,
  onHeightChange,
  heightUnit,
  onHeightUnitChange,
  weightKg,
  onWeightChange,
  weightUnit,
  onWeightUnitChange
}: {
  fullName: string;
  onFullNameChange: (value: string) => void;
  age: string;
  onAgeChange: (value: string) => void;
  genderChoice?: GenderChoice;
  onGenderChoiceChange: (value: GenderChoice) => void;
  heightCm: string;
  onHeightChange: (value: string) => void;
  heightUnit: HeightUnit;
  onHeightUnitChange: (value: HeightUnit) => void;
  weightKg: string;
  onWeightChange: (value: string) => void;
  weightUnit: WeightUnit;
  onWeightUnitChange: (value: WeightUnit) => void;
}) {
  const { t } = useTranslation();

  return (
    <BlurView intensity={24} tint="light" style={styles.personalGlassCard}>
      <View style={styles.personalForm}>
        <Animated.View entering={FadeInUp.delay(40).springify()} style={styles.animatedField}>
          <FormField label={t("onboarding.personalInfo.fullName")} icon={<UserRound color={personalLightColors.primary} size={18} />} value={fullName} onChangeText={onFullNameChange} placeholder={t("onboarding.personalInfo.placeholderName")} />
        </Animated.View>
        <View style={styles.personalRow}>
          <Animated.View entering={FadeInUp.delay(90).springify()} style={styles.personalHalfField}>
            <FormField label={t("onboarding.personalInfo.age")} icon={<CalendarDays color={personalLightColors.primary} size={18} />} value={age} onChangeText={(value) => onAgeChange(cleanNumber(value))} placeholder={t("onboarding.personalInfo.placeholderAge")} keyboardType="number-pad" />
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(140).springify()} style={styles.genderGroup}>
            <Text style={styles.fieldLabel}>{t("onboarding.personalInfo.gender")}</Text>
            <View style={styles.genderCard}>
              {genderChoices.map((option) => (
                <ChoicePill
                  key={option.id}
                  label={t(option.labelKey, { defaultValue: option.fallback })}
                  selected={genderChoice === option.id}
                  onPress={() => onGenderChoiceChange(option.id)}
                />
              ))}
            </View>
          </Animated.View>
        </View>
        <Animated.View entering={FadeInUp.delay(190).springify()} style={styles.animatedField}>
          <FormField
            label={t("onboarding.personalInfo.height")}
            icon={<Ruler color={personalLightColors.primary} size={18} />}
            value={heightCm}
            onChangeText={(value) => onHeightChange(cleanDecimal(value))}
            placeholder={heightUnit === "cm" ? t("onboarding.personalInfo.placeholderHeight") : "5.9"}
            keyboardType="decimal-pad"
            unitToggle={<UnitToggle current={heightUnit} options={["cm", "ft"]} onSelect={onHeightUnitChange} />}
          />
        </Animated.View>
        <Animated.View entering={FadeInUp.delay(240).springify()} style={styles.animatedField}>
          <FormField
            label={t("onboarding.personalInfo.weight")}
            icon={<Scale color={personalLightColors.primary} size={18} />}
            value={weightKg}
            onChangeText={(value) => onWeightChange(cleanDecimal(value))}
            placeholder={weightUnit === "kg" ? t("onboarding.personalInfo.placeholderWeight") : "165"}
            keyboardType="decimal-pad"
            unitToggle={<UnitToggle current={weightUnit} options={["kg", "lb"]} onSelect={onWeightUnitChange} />}
          />
        </Animated.View>
        <Animated.View entering={FadeInUp.delay(290).springify()} style={styles.secureProfile}>
          <View style={styles.secureProfileIcon}>
            <ShieldCheck color={personalLightColors.primary} size={18} />
          </View>
          <View style={styles.secureProfileCopy}>
            <Text style={styles.secureProfileTitle}>{t("onboarding.personalInfo.secureTitle", { defaultValue: "Secure profile" })}</Text>
            <Text style={styles.secureProfileText}>{t("onboarding.personalInfo.secureText", { defaultValue: "Your details stay private and only shape your Peefit recommendations." })}</Text>
          </View>
        </Animated.View>
      </View>
    </BlurView>
  );
}

function GoalSelectionStep({
  selectedGoal,
  onSelectGoal
}: {
  selectedGoal?: FitnessGoalId;
  onSelectGoal: (goal: FitnessGoalId) => void;
}) {
  const { t } = useTranslation();
  const currentGoal = selectedGoal ?? "build_muscle";
  const recommendation = getGoalRecommendation(t, currentGoal);

  return (
    <View style={styles.goalStepContent}>
      <View style={styles.goalsGrid}>
        {fitnessGoals.map((goal, index) => {
          const selected = currentGoal === goal.id;
          const visual = goalVisuals[goal.id];

          return (
            <Animated.View key={goal.id} entering={FadeInUp.delay(index * 70).springify()} style={styles.goalGridItem}>
              <GoalCard
                title={t(getGoalLabelKey(goal.id), { defaultValue: goal.label })}
                description={t(getGoalDescriptionKey(goal.id), { defaultValue: visual.description })}
                selected={selected}
                Icon={visual.Icon}
                accentColor={visual.accentColor}
                onPress={() => onSelectGoal(goal.id)}
              />
            </Animated.View>
          );
        })}
      </View>
      <Animated.View entering={FadeInUp.delay(310).springify()} style={styles.goalRecommendationCard}>
        <View style={styles.goalRecommendationIcon}>
          <Sparkles color="#ffffff" size={18} />
        </View>
        <View style={styles.goalRecommendationCopy}>
          <Text style={styles.goalRecommendationTitle}>{t("onboarding.goal.aiRecommendation", { defaultValue: "AI Recommendation" })}</Text>
          <Text style={styles.goalRecommendationText}>{recommendation}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function ActivityLevelStep({
  selectedActivity,
  onSelectActivity
}: {
  selectedActivity?: ActivityLevelId;
  onSelectActivity: (activityLevel: ActivityLevelId) => void;
}) {
  const { t } = useTranslation();
  const selectedInsight = getActivityInsight(t, selectedActivity ?? "moderately_active");

  return (
    <View style={styles.activityStepContent}>
      <View style={styles.activityList}>
        {activityLevels.map((activityLevel, index) => {
          const visual = activityVisuals[activityLevel.id];

          return (
            <Animated.View key={activityLevel.id} entering={FadeInUp.delay(index * 55).springify()}>
              <ActivityOption
                Icon={visual.Icon}
                title={t(getActivityLabelKey(activityLevel.id), { defaultValue: activityLevel.label })}
                description={t(getActivityDescriptionKey(activityLevel.id), { defaultValue: visual.description })}
                selected={selectedActivity === activityLevel.id}
                onPress={() => onSelectActivity(activityLevel.id)}
              />
            </Animated.View>
          );
        })}
      </View>
      <Animated.View entering={FadeInUp.delay(310).springify()} style={styles.activityInsightCard}>
        <View style={styles.activityInsightIcon}>
          <Sparkles color="#ffffff" size={18} />
        </View>
        <View style={styles.activityInsightCopy}>
          <Text style={styles.activityInsightTitle}>{t("onboarding.activity.aiInsight", { defaultValue: "Peefit Insight" })}</Text>
          <Text style={styles.activityInsightText}>{selectedInsight}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function ExperienceStep({
  selectedExperience,
  onSelectExperience
}: {
  selectedExperience: ExperienceLevel;
  onSelectExperience: (value: ExperienceLevel) => void;
}) {
  return (
    <View style={styles.adaptiveStack}>
      <AdaptiveHero
        Icon={Brain}
        title="You are not behind."
        body="Peefit will explain things at your pace and only show the details that help you move forward."
      />
      {experienceOptions.map((option, index) => (
        <Animated.View key={option.id} entering={FadeInUp.delay(index * 60).springify()}>
          <AdaptiveOption
            Icon={option.Icon}
            title={option.title}
            body={option.body}
            selected={selectedExperience === option.id}
            onPress={() => onSelectExperience(option.id)}
          />
        </Animated.View>
      ))}
    </View>
  );
}

function BranchPersonalizationStep({
  fitnessGoal,
  biggestBarrier,
  onBiggestBarrierChange,
  preferredWorkoutType,
  onPreferredWorkoutTypeChange,
  nutritionStyle,
  onNutritionStyleChange,
  targetWeightKg,
  onTargetWeightKgChange,
  trainingDaysPerWeek,
  onTrainingDaysPerWeekChange,
  proteinConfidence,
  onProteinConfidenceChange,
  cardioBaseline,
  onCardioBaselineChange,
  mealTiming,
  onMealTimingChange
}: {
  fitnessGoal: FitnessGoalId;
  biggestBarrier: BiggestBarrier;
  onBiggestBarrierChange: (value: BiggestBarrier) => void;
  preferredWorkoutType: PreferredWorkoutType;
  onPreferredWorkoutTypeChange: (value: PreferredWorkoutType) => void;
  nutritionStyle: NutritionStyle;
  onNutritionStyleChange: (value: NutritionStyle) => void;
  targetWeightKg: string;
  onTargetWeightKgChange: (value: string) => void;
  trainingDaysPerWeek: string;
  onTrainingDaysPerWeekChange: (value: string) => void;
  proteinConfidence: NonNullable<PersonalizationProfile["proteinConfidence"]>;
  onProteinConfidenceChange: (value: NonNullable<PersonalizationProfile["proteinConfidence"]>) => void;
  cardioBaseline: NonNullable<PersonalizationProfile["cardioBaseline"]>;
  onCardioBaselineChange: (value: NonNullable<PersonalizationProfile["cardioBaseline"]>) => void;
  mealTiming: NonNullable<PersonalizationProfile["mealTiming"]>;
  onMealTimingChange: (value: NonNullable<PersonalizationProfile["mealTiming"]>) => void;
}) {
  const isFatLoss = fitnessGoal === "lose_fat";
  const isMuscle = fitnessGoal === "build_muscle";
  const isEndurance = fitnessGoal === "improve_endurance";

  return (
    <View style={styles.adaptiveStack}>
      <AdaptiveHero Icon={Target} title={getBranchHeroTitle(fitnessGoal)} body={getBranchHeroBody(fitnessGoal)} />

      {isFatLoss ? (
        <FormField
          label="Target weight (optional)"
          icon={<Scale color={personalLightColors.primary} size={18} />}
          value={targetWeightKg}
          onChangeText={(value) => onTargetWeightKgChange(cleanDecimal(value))}
          placeholder="Example: 82"
          keyboardType="decimal-pad"
        />
      ) : null}

      {isMuscle ? (
        <>
          <FormField
            label="Training days per week"
            icon={<CalendarDays color={personalLightColors.primary} size={18} />}
            value={trainingDaysPerWeek}
            onChangeText={(value) => onTrainingDaysPerWeekChange(cleanNumber(value).slice(0, 1))}
            placeholder="Example: 4"
            keyboardType="number-pad"
          />
          <SegmentedChoice
            title="Protein confidence"
            value={proteinConfidence}
            options={[
              { id: "low", label: "Low" },
              { id: "medium", label: "Medium" },
              { id: "high", label: "High" }
            ]}
            onChange={onProteinConfidenceChange}
          />
        </>
      ) : null}

      {isEndurance ? (
        <SegmentedChoice
          title="Current cardio baseline"
          value={cardioBaseline}
          options={[
            { id: "low", label: "New" },
            { id: "medium", label: "Steady" },
            { id: "high", label: "Strong" }
          ]}
          onChange={onCardioBaselineChange}
        />
      ) : null}

      <SegmentedChoice
        title="Meal timing"
        value={mealTiming}
        options={[
          { id: "structured", label: "Structured" },
          { id: "flexible", label: "Flexible" },
          { id: "late_evening", label: "Evenings are hard" }
        ]}
        onChange={onMealTimingChange}
      />

      <AdaptiveQuestion title="What usually gets in the way?" options={barrierOptions} value={biggestBarrier} onChange={onBiggestBarrierChange} />
      <AdaptiveQuestion title="Where do you prefer to train this week?" options={workoutOptions} value={preferredWorkoutType} onChange={onPreferredWorkoutTypeChange} />
      <AdaptiveQuestion title="What eating style feels realistic?" options={nutritionOptions} value={nutritionStyle} onChange={onNutritionStyleChange} />
    </View>
  );
}

function PreferenceQuestionsOne({
  mealTiming,
  onMealTimingChange,
  biggestBarriers,
  onBiggestBarriersChange
}: {
  mealTiming: NonNullable<PersonalizationProfile["mealTiming"]>;
  onMealTimingChange: (value: NonNullable<PersonalizationProfile["mealTiming"]>) => void;
  biggestBarriers: BiggestBarrier[];
  onBiggestBarriersChange: (values: BiggestBarrier[]) => void;
}) {
  return (
    <View style={styles.adaptiveStack}>
      <QuestionCounter current={1} total={2} />
      <SegmentedChoice
        title="When does eating feel easiest to manage? — Choose 1"
        value={mealTiming}
        options={[
          { id: "structured", label: "Structured" },
          { id: "flexible", label: "Flexible" },
          { id: "late_evening", label: "Evenings are hard" }
        ]}
        onChange={onMealTimingChange}
      />
      <MultiSelectQuestion
        title="What usually gets in the way?"
        instruction="Choose up to 3"
        options={barrierOptions}
        values={biggestBarriers}
        maximum={3}
        onChange={onBiggestBarriersChange}
      />
    </View>
  );
}

function PreferenceQuestionsTwo({
  preferredWorkoutTypes,
  onPreferredWorkoutTypesChange,
  nutritionStyles,
  onNutritionStylesChange
}: {
  preferredWorkoutTypes: PreferredWorkoutType[];
  onPreferredWorkoutTypesChange: (values: PreferredWorkoutType[]) => void;
  nutritionStyles: NutritionStyle[];
  onNutritionStylesChange: (values: NutritionStyle[]) => void;
}) {
  return (
    <View style={styles.adaptiveStack}>
      <QuestionCounter current={2} total={2} />
      <MultiSelectQuestion
        title="Where do you prefer to train this week?"
        instruction="Choose up to 3"
        options={workoutOptions}
        values={preferredWorkoutTypes}
        maximum={3}
        onChange={onPreferredWorkoutTypesChange}
      />
      <MultiSelectQuestion
        title="What eating style feels realistic?"
        instruction="Choose up to 2"
        options={nutritionOptions}
        values={nutritionStyles}
        maximum={2}
        onChange={onNutritionStylesChange}
      />
    </View>
  );
}

function QuestionCounter({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.questionCounter}>
      <Text style={styles.questionCounterText}>Preference page {current} of {total}</Text>
      <View style={styles.questionCounterTrack}>
        <View style={[styles.questionCounterFill, { width: `${(current / total) * 100}%` }]} />
      </View>
    </View>
  );
}

function MultiSelectQuestion<T extends string>({ title, instruction, options, values, maximum, onChange }: {
  title: string;
  instruction: string;
  options: Array<{ id: T; title: string; body: string; Icon: AdaptiveIcon }>;
  values: T[];
  maximum: number;
  onChange: (values: T[]) => void;
}) {
  function toggle(value: T) {
    if (values.includes(value)) {
      if (values.length > 1) onChange(values.filter((item) => item !== value));
      return;
    }
    if (values.length >= maximum) return;
    void Haptics.selectionAsync();
    onChange([...values, value]);
  }

  return (
    <View style={styles.adaptiveQuestion}>
      <View style={styles.questionTitleRow}>
        <Text style={[styles.adaptiveQuestionTitle, styles.questionTitleFlexible]}>{title}</Text>
        <Text style={styles.selectionLimit}>{instruction} · {values.length}/{maximum}</Text>
      </View>
      {options.map((option) => (
        <AdaptiveOption key={option.id} Icon={option.Icon} title={option.title} body={option.body} selected={values.includes(option.id)} onPress={() => toggle(option.id)} compact />
      ))}
    </View>
  );
}

function PersonalizedCheckpoint({ emoji, eyebrow, title, body, chips, remaining }: { emoji: string; eyebrow: string; title: string; body: string; chips: string[]; remaining: string }) {
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  return (
    <View style={styles.checkpointWrap}>
      <Animated.View entering={ZoomIn.springify()} style={styles.checkpointOrb}><Text style={styles.checkpointEmoji}>{emoji}</Text></Animated.View>
      <Animated.View entering={FadeInUp.delay(120).springify()} style={styles.checkpointCard}>
        <Text style={styles.checkpointEyebrow}>{eyebrow}</Text>
        <Text style={styles.checkpointTitle}>{title}</Text>
        <Text style={styles.checkpointBody}>{body}</Text>
        <View style={styles.checkpointChips}>
          {chips.map((chip, index) => <Animated.View key={`${chip}-${index}`} entering={FadeInDown.delay(220 + index * 70)} style={styles.checkpointChip}><Text style={styles.checkpointChipText}>✓ {chip}</Text></Animated.View>)}
        </View>
        <Text style={styles.checkpointRemaining}>{remaining}</Text>
      </Animated.View>
    </View>
  );
}

function CoachingPreferenceStep({
  reminderPreference,
  onReminderPreferenceChange,
  coachTone,
  onCoachToneChange,
  motivationStyle,
  onMotivationStyleChange
}: {
  reminderPreference: ReminderPreference;
  onReminderPreferenceChange: (value: ReminderPreference) => void;
  coachTone: CoachTone;
  onCoachToneChange: (value: CoachTone) => void;
  motivationStyle: MotivationStyle;
  onMotivationStyleChange: (value: MotivationStyle) => void;
}) {
  return (
    <View style={styles.adaptiveStack}>
      <AdaptiveHero
        Icon={MessageCircle}
        title="Choose how Peefit should speak to you."
        body="Some people want a gentle coach. Others want direct accountability. You can change this later."
      />
      <SegmentedChoice
        title="Coach tone"
        value={coachTone}
        options={[
          { id: "encouraging", label: "Encouraging" },
          { id: "direct", label: "Direct" },
          { id: "educational", label: "Educational" }
        ]}
        onChange={onCoachToneChange}
      />
      <SegmentedChoice
        title="Reminder style"
        value={reminderPreference}
        options={[
          { id: "gentle", label: "Gentle" },
          { id: "structured", label: "Structured" },
          { id: "minimal", label: "Minimal" }
        ]}
        onChange={onReminderPreferenceChange}
      />
      <SegmentedChoice
        title="Motivation style"
        value={motivationStyle}
        options={[
          { id: "gentle", label: "Kind nudges" },
          { id: "direct", label: "Accountability" },
          { id: "data_driven", label: "Numbers" }
        ]}
        onChange={onMotivationStyleChange}
      />
    </View>
  );
}

function PlanPreviewStep({ input }: { input: PersonalInfoDraftInput & { fitnessGoal: FitnessGoalId; activityLevel: ActivityLevelId; personalization: PersonalizationProfile } }) {
  const plan = buildPlanPreview(input);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  return (
    <View style={styles.adaptiveStack}>
      <View style={styles.celebrationRow} pointerEvents="none">
        {["🎉", "✨", "💜", "🌟", "🎊"].map((emoji, index) => (
          <Animated.Text key={emoji} entering={ZoomIn.delay(index * 90).springify()} style={[styles.celebrationEmoji, index % 2 === 0 && styles.celebrationEmojiRaised]}>{emoji}</Animated.Text>
        ))}
      </View>
      <Animated.View entering={FadeInUp.delay(180).springify()} style={styles.celebrationBanner}>
        <Text style={styles.celebrationKicker}>PERSONAL PLAN UNLOCKED</Text>
        <Text style={styles.celebrationTitle}>You did it, {input.fullName.split(/\s+/)[0] || "champion"}!</Text>
        <Text style={styles.celebrationText}>Your answers are now working together to create goals that feel realistic, supportive, and yours.</Text>
      </Animated.View>
      <AdaptiveHero Icon={Sparkles} title={`Your ${plan.focusLabel} plan is ready.`} body={plan.summary} />
      <View style={styles.previewGrid}>
        {plan.metrics.map((metric, index) => (
          <Animated.View key={metric.label} entering={FadeInUp.delay(index * 65).springify()} style={styles.previewMetric}>
            <Text style={styles.previewMetricLabel}>{metric.label}</Text>
            <Text style={styles.previewMetricValue}>{metric.value}</Text>
            <Text style={styles.previewMetricBody}>{metric.body}</Text>
          </Animated.View>
        ))}
      </View>
      <View style={styles.previewCoachCard}>
        <View style={styles.previewCoachIcon}>
          <Brain color="#ffffff" size={18} />
        </View>
        <View style={styles.previewCoachCopy}>
          <Text style={styles.previewCoachTitle}>Peefit will adapt as you log.</Text>
          <Text style={styles.previewCoachText}>
            Your food, steps, workouts, reports, and reminders will update this plan instead of showing every user the same dashboard.
          </Text>
        </View>
      </View>
    </View>
  );
}

function AdaptiveHero({ Icon, title, body }: { Icon: AdaptiveIcon; title: string; body: string }) {
  return (
    <BlurView intensity={24} tint="light" style={styles.adaptiveHero}>
      <View style={styles.adaptiveHeroIcon}>
        <Icon color="#ffffff" size={22} />
      </View>
      <View style={styles.adaptiveHeroCopy}>
        <Text style={styles.adaptiveHeroTitle}>{title}</Text>
        <Text style={styles.adaptiveHeroText}>{body}</Text>
      </View>
    </BlurView>
  );
}

function AdaptiveQuestion<T extends string>({
  title,
  options,
  value,
  onChange
}: {
  title: string;
  options: Array<{ id: T; title: string; body: string; Icon: AdaptiveIcon }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.adaptiveQuestion}>
      <Text style={styles.adaptiveQuestionTitle}>{title}</Text>
      {options.map((option) => (
        <AdaptiveOption key={option.id} Icon={option.Icon} title={option.title} body={option.body} selected={value === option.id} onPress={() => onChange(option.id)} compact />
      ))}
    </View>
  );
}

function AdaptiveOption({
  Icon,
  title,
  body,
  selected,
  onPress,
  compact = false
}: {
  Icon: AdaptiveIcon;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.adaptiveOption, compact && styles.adaptiveOptionCompact, selected && styles.adaptiveOptionSelected, pressed && styles.pressed]}>
      <View style={[styles.adaptiveOptionIcon, selected && styles.adaptiveOptionIconSelected]}>
        <Icon color={selected ? "#ffffff" : personalLightColors.primary} size={compact ? 18 : 21} />
      </View>
      <View style={styles.adaptiveOptionCopy}>
        <Text style={[styles.adaptiveOptionTitle, selected && styles.adaptiveOptionTitleSelected]}>{title}</Text>
        <Text style={styles.adaptiveOptionBody}>{body}</Text>
      </View>
      <View style={[styles.activityRadio, selected && styles.activityRadioSelected]}>
        {selected ? <View style={styles.activityRadioDot} /> : null}
      </View>
    </Pressable>
  );
}

function SegmentedChoice<T extends string>({
  title,
  value,
  options,
  onChange
}: {
  title: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmentedBlock}>
      <Text style={styles.adaptiveQuestionTitle}>{title}</Text>
      <View style={styles.segmentedRow}>
        {options.map((option) => (
          <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: value === option.id }} onPress={() => onChange(option.id)} style={({ pressed }) => [styles.segmentedButton, value === option.id && styles.segmentedButtonSelected, pressed && styles.pressed]}>
            <Text style={[styles.segmentedText, value === option.id && styles.segmentedTextSelected]}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  unitToggle,
  keyboardType = "default"
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon?: ReactNode;
  unitToggle?: ReactNode;
  keyboardType?: KeyboardTypeOptions;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        {icon ? <View style={styles.inputIcon}>{icon}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={personalLightColors.textMuted}
          keyboardType={keyboardType}
          style={styles.input}
        />
        {unitToggle}
      </View>
    </View>
  );
}

function UnitToggle<T extends string>({ current, options, onSelect }: { current: T; options: readonly T[]; onSelect: (value: T) => void }) {
  return (
    <View style={styles.unitToggle}>
      {options.map((option) => (
        <Pressable key={option} accessibilityRole="button" onPress={() => onSelect(option)} style={styles.unitButton}>
          <Text style={[styles.unitText, current === option && styles.unitTextActive]}>{option}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ChoicePill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.choicePill, selected && styles.choicePillSelected, pressed && styles.pressed]}
    >
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function PersonalContinueButton({
  children,
  disabled,
  onPress
}: {
  children: ReactNode;
  disabled: boolean;
  onPress: () => void;
}) {
  const textChild = typeof children === "string" || typeof children === "number";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.personalContinueButton, disabled && styles.personalContinueButtonDisabled, pressed && !disabled && styles.pressed]}
    >
      <LinearGradient colors={[personalLightColors.primary, personalLightColors.primaryContainer]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {textChild ? <Text style={styles.personalContinueText}>{children}</Text> : children}
    </Pressable>
  );
}

function GoalCard({
  title,
  description,
  selected,
  Icon,
  accentColor,
  onPress
}: {
  title: string;
  description: string;
  selected: boolean;
  Icon: GoalIcon;
  accentColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.goalCard,
        selected && styles.goalCardSelected,
        pressed && styles.pressed
      ]}
    >
      <BlurView pointerEvents="none" intensity={18} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[styles.goalIconContainer, { backgroundColor: `${accentColor}18` }, selected && { backgroundColor: accentColor }]}>
        <Icon color={selected ? "#ffffff" : accentColor} size={27} />
      </View>
      <Text style={styles.goalTitle}>{title}</Text>
      <Text style={styles.goalDescription}>{description}</Text>
    </Pressable>
  );
}

function ActivityOption({
  Icon,
  title,
  description,
  selected,
  onPress
}: {
  Icon: ActivityIcon;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.activityOption, selected && styles.activityOptionSelected, pressed && styles.pressed]}
    >
      <View style={[styles.activityIconContainer, selected && styles.activityIconContainerSelected]}>
        <Icon color={selected ? "#ffffff" : personalLightColors.primary} size={22} />
      </View>
      <View style={styles.activityCopy}>
        <Text style={[styles.activityTitle, selected && styles.activityTitleSelected]}>{title}</Text>
        <Text style={styles.activityDescription}>{description}</Text>
      </View>
      <View style={[styles.activityRadio, selected && styles.activityRadioSelected]}>
        {selected ? <View style={styles.activityRadioDot} /> : null}
      </View>
    </Pressable>
  );
}

function getPersonalInput(input: {
  fullName: string;
  age: string;
  genderChoice?: GenderChoice;
  height: string;
  heightUnit: HeightUnit;
  weight: string;
  weightUnit: WeightUnit;
}): PersonalInfoDraftInput | undefined {
  const age = toNumber(input.age);
  const height = toNumber(input.height);
  const weight = toNumber(input.weight);

  if (!input.fullName.trim() || !age || !input.genderChoice || !height || !weight) {
    return undefined;
  }

  return {
    fullName: input.fullName.trim(),
    age,
    gender: mapGenderChoice(input.genderChoice),
    heightCm: input.heightUnit === "cm" ? height : height * 30.48,
    weightKg: input.weightUnit === "kg" ? weight : weight * 0.453592
  };
}

function getParsedInput(input: {
  personalInput?: PersonalInfoDraftInput;
  fitnessGoal?: FitnessGoalId;
  activityLevel?: ActivityLevelId;
  personalization?: PersonalizationProfile;
}) {
  if (!input.personalInput || !input.fitnessGoal || !input.activityLevel || !input.personalization) {
    return undefined;
  }

  return {
    ...input.personalInput,
    fitnessGoal: input.fitnessGoal,
    activityLevel: input.activityLevel,
    personalization: input.personalization
  };
}

function buildPersonalization(input: {
  personalInput?: PersonalInfoDraftInput;
  fitnessGoal?: FitnessGoalId;
  experienceLevel: ExperienceLevel;
  motivationStyle: MotivationStyle;
  biggestBarrier: BiggestBarrier;
  biggestBarriers: BiggestBarrier[];
  preferredWorkoutType: PreferredWorkoutType;
  preferredWorkoutTypes: PreferredWorkoutType[];
  nutritionStyle: NutritionStyle;
  nutritionStyles: NutritionStyle[];
  reminderPreference: ReminderPreference;
  coachTone: CoachTone;
  targetWeightKg: string;
  trainingDaysPerWeek: string;
  proteinConfidence?: PersonalizationProfile["proteinConfidence"];
  cardioBaseline?: PersonalizationProfile["cardioBaseline"];
  mealTiming?: PersonalizationProfile["mealTiming"];
}): PersonalizationProfile | undefined {
  if (!input.fitnessGoal) {
    return undefined;
  }

  return {
    primaryGoal: input.fitnessGoal,
    experienceLevel: input.experienceLevel,
    motivationStyle: input.motivationStyle,
    biggestBarrier: input.biggestBarrier,
    biggestBarriers: input.biggestBarriers,
    preferredWorkoutType: input.preferredWorkoutType,
    preferredWorkoutTypes: input.preferredWorkoutTypes,
    nutritionStyle: input.nutritionStyle,
    nutritionStyles: input.nutritionStyles,
    reminderPreference: input.reminderPreference,
    coachTone: input.coachTone,
    dashboardFocus: getDashboardFocus(input.fitnessGoal, input.experienceLevel, input.biggestBarrier),
    targetWeightKg: optionalPositiveNumber(input.targetWeightKg),
    trainingDaysPerWeek: optionalPositiveNumber(input.trainingDaysPerWeek),
    proteinConfidence: input.proteinConfidence,
    cardioBaseline: input.cardioBaseline,
    mealTiming: input.mealTiming
  };
}

function optionalPositiveNumber(value: string) {
  const parsed = toNumber(value);
  return parsed && parsed > 0 ? parsed : undefined;
}

function getDashboardFocus(goal: FitnessGoalId, experienceLevel: ExperienceLevel, biggestBarrier: BiggestBarrier): DashboardFocus {
  if (biggestBarrier === "recovery") {
    return "wellness";
  }

  if (experienceLevel === "beginner" && goal === "maintain") {
    return "wellness";
  }

  const focusByGoal: Record<FitnessGoalId, DashboardFocus> = {
    lose_fat: "fat_loss",
    build_muscle: "muscle",
    maintain: "balance",
    improve_endurance: "performance"
  };

  return focusByGoal[goal];
}

function getBranchHeroTitle(goal: FitnessGoalId) {
  const titleByGoal: Record<FitnessGoalId, string> = {
    lose_fat: "Let us build fat loss around real life.",
    build_muscle: "Let us fuel strength the right way.",
    maintain: "Let us protect the habits you already have.",
    improve_endurance: "Let us build stamina without burnout."
  };

  return titleByGoal[goal];
}

function getBranchHeroBody(goal: FitnessGoalId) {
  const bodyByGoal: Record<FitnessGoalId, string> = {
    lose_fat: "Cravings, evenings, and busy days matter. Your plan should know where things usually get hard.",
    build_muscle: "Training days, equipment, and protein confidence will shape your strength plan.",
    maintain: "Peefit will focus on steady routines, flexible tracking, and balance.",
    improve_endurance: "Your cardio baseline helps Peefit suggest the right pace, not just harder workouts."
  };

  return bodyByGoal[goal];
}

function buildPlanPreview(input: PersonalInfoDraftInput & { fitnessGoal: FitnessGoalId; activityLevel: ActivityLevelId; personalization: PersonalizationProfile }) {
  const calorieTarget = Math.round(getPreviewCalorieTarget(input));
  const proteinTarget = Math.round(input.weightKg * (input.fitnessGoal === "build_muscle" ? 2 : 1.7));
  const stepGoal = input.personalization.dashboardFocus === "performance" ? 12000 : input.personalization.dashboardFocus === "fat_loss" ? 9000 : 7500;
  const workoutDays = input.personalization.trainingDaysPerWeek ?? (input.fitnessGoal === "build_muscle" ? 4 : input.fitnessGoal === "improve_endurance" ? 3 : 2);

  const focusLabels: Record<DashboardFocus, string> = {
    fat_loss: "fat-loss",
    muscle: "muscle-building",
    wellness: "wellness",
    performance: "performance",
    balance: "balanced"
  };

  return {
    focusLabel: focusLabels[input.personalization.dashboardFocus],
    summary: getPlanSummary(input),
    metrics: [
      {
        label: "Calories",
        value: `${calorieTarget} kcal`,
        body: input.fitnessGoal === "lose_fat" ? "A steady deficit that does not punish busy days." : "Matched to your current activity and goal."
      },
      {
        label: "Protein",
        value: `${proteinTarget} g`,
        body: input.fitnessGoal === "build_muscle" ? "Higher protein to support strength and recovery." : "Enough protein to support fullness and lean mass."
      },
      {
        label: "Steps",
        value: `${stepGoal.toLocaleString()}`,
        body: input.personalization.experienceLevel === "beginner" ? "A realistic starting target you can grow into." : "Your daily movement anchor."
      },
      {
        label: "Workout rhythm",
        value: `${workoutDays} days`,
        body: getWorkoutPreviewText(input.personalization.preferredWorkoutType)
      }
    ]
  };
}

function getPreviewCalorieTarget(input: PersonalInfoDraftInput & { fitnessGoal: FitnessGoalId; activityLevel: ActivityLevelId; personalization: PersonalizationProfile }) {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age + (input.gender === "male" ? 5 : input.gender === "female" ? -161 : -78);
  const tdee = base * ({
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
    extra_active: 1.9
  } satisfies Record<ActivityLevelId, number>)[input.activityLevel];

  if (input.fitnessGoal === "lose_fat") {
    return tdee - (input.personalization.motivationStyle === "gentle" ? 350 : 500);
  }

  if (input.fitnessGoal === "build_muscle") {
    return tdee + 300;
  }

  return tdee;
}

function getPlanSummary(input: PersonalInfoDraftInput & { fitnessGoal: FitnessGoalId; personalization: PersonalizationProfile }) {
  const firstName = input.fullName.split(/\s+/)[0] || "there";
  const copy: Record<FitnessGoalId, string> = {
    lose_fat: `${firstName}, your plan starts with simple meals, daily movement, and smart support around ${getBarrierLabel(input.personalization.biggestBarrier).toLowerCase()}.`,
    build_muscle: `${firstName}, your plan prioritizes progressive workouts, protein, and recovery so strength gains feel organized.`,
    maintain: `${firstName}, your plan protects consistency with flexible meals, movement, and gentle reminders.`,
    improve_endurance: `${firstName}, your plan balances cardio progress with enough fuel and recovery to keep you moving.`
  };

  return copy[input.fitnessGoal];
}

function getWorkoutPreviewText(type: PreferredWorkoutType) {
  const text: Record<PreferredWorkoutType, string> = {
    home: "Built around home sessions.",
    gym: "Built around gym training.",
    studio: "Built around guided classes.",
    outdoor: "Built around outdoor movement.",
    mixed: "Flexible across home, gym, and outdoors."
  };

  return text[type];
}

function getBarrierLabel(barrier: BiggestBarrier) {
  return barrierOptions.find((option) => option.id === barrier)?.title ?? "consistency";
}

function getWorkoutLabel(type: PreferredWorkoutType) {
  return workoutOptions.find((option) => option.id === type)?.title ?? type;
}

function getNutritionLabel(style: NutritionStyle) {
  return nutritionOptions.find((option) => option.id === style)?.title ?? style;
}

function getBarrierCheckpointCopy(barriers: BiggestBarrier[], mealTiming: NonNullable<PersonalizationProfile["mealTiming"]>) {
  const labels = barriers.map((item) => getBarrierLabel(item).toLowerCase());
  const challenge = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : labels[0] ?? "consistency";
  const timing = mealTiming === "late_evening" ? "extra support for difficult evenings" : mealTiming === "structured" ? "a clear meal rhythm" : "room for flexible days";
  return `Peefit can respond to ${challenge} with shorter actions, timely coaching, and ${timing}. You will not receive a generic plan.`;
}

function getRoutineCheckpointCopy(workouts: PreferredWorkoutType[], nutrition: NutritionStyle[]) {
  const workoutCopy = workouts.map(getWorkoutLabel).join(", ");
  const nutritionCopy = nutrition.map(getNutritionLabel).join(" and ");
  return `We will blend ${workoutCopy || "flexible movement"} options with ${nutritionCopy || "balanced"} food guidance, so your weekly plan can work in real life.`;
}

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function cleanNumber(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function cleanDecimal(value: string) {
  return value.replace(/[^0-9.]/g, "");
}

function mapGenderChoice(choice: GenderChoice): Gender {
  if (choice === "male" || choice === "female") {
    return choice;
  }

  return "other";
}

function mapGenderToChoice(gender?: Gender): GenderChoice | undefined {
  if (gender === "male" || gender === "female") {
    return gender;
  }

  if (gender === "other") {
    return "non_binary";
  }

  return undefined;
}

function getStepTitle(t: ReturnType<typeof useTranslation>["t"], step: Step) {
  switch (step) {
    case "personal":
      return t("onboarding.personalInfo.title");
    case "goal":
      return t("onboarding.goal.title");
    case "activity":
      return t("onboarding.activity.title");
    case "experience":
      return t("onboarding.adaptive.experienceTitle", { defaultValue: "How much support do you want?" });
    case "preferences_one":
      return "Let us understand real life.";
    case "insight_one":
      return "Your plan just got smarter.";
    case "preferences_two":
      return "Build a routine that fits you.";
    case "insight_two":
      return "This is becoming your plan.";
    case "coaching":
      return t("onboarding.adaptive.coachingTitle", { defaultValue: "How should your coach guide you?" });
    case "preview":
      return t("onboarding.adaptive.previewTitle", { defaultValue: "Your plan is different because you are." });
  }
}

function getStepSubtitle(t: ReturnType<typeof useTranslation>["t"], step: Step) {
  switch (step) {
    case "personal":
      return t("onboarding.personalInfo.subtitle");
    case "goal":
      return t("onboarding.goal.subtitle");
    case "activity":
      return t("onboarding.activity.subtitle");
    case "experience":
      return t("onboarding.adaptive.experienceSubtitle", { defaultValue: "This changes the language, metrics, and reminders you see." });
    case "preferences_one":
      return "Two quick questions. Pick every answer that sounds like you, within the limit shown.";
    case "insight_one":
      return "Peefit is matching support to the moments that usually feel hardest.";
    case "preferences_two":
      return "Two final routine questions. Your choices can change from week to week.";
    case "insight_two":
      return "Your training and food guidance will now reflect the choices you made.";
    case "coaching":
      return t("onboarding.adaptive.coachingSubtitle", { defaultValue: "Peefit should feel like a coach that understands your personality." });
    case "preview":
      return t("onboarding.adaptive.previewSubtitle", { defaultValue: "This is the first version of your personalized dashboard." });
  }
}

function getGoalLabelKey(goal: FitnessGoalId) {
  const keys: Record<FitnessGoalId, string> = {
    lose_fat: "onboarding.goal.loseFat",
    build_muscle: "onboarding.goal.buildMuscle",
    maintain: "onboarding.goal.maintain",
    improve_endurance: "onboarding.goal.improveEndurance"
  };
  return keys[goal];
}

function getGoalDescriptionKey(goal: FitnessGoalId) {
  const keys: Record<FitnessGoalId, string> = {
    lose_fat: "onboarding.goal.loseFatDesc",
    build_muscle: "onboarding.goal.buildMuscleDesc",
    maintain: "onboarding.goal.maintainDesc",
    improve_endurance: "onboarding.goal.improveEnduranceDesc"
  };
  return keys[goal];
}

function getGoalRecommendation(t: ReturnType<typeof useTranslation>["t"], goal: FitnessGoalId) {
  const recommendations: Record<FitnessGoalId, string> = {
    lose_fat: t("onboarding.goal.recommendations.loseFat", { defaultValue: "Peefit will emphasize steady calorie targets, protein, daily steps, and sustainable fat-loss habits." }),
    build_muscle: t("onboarding.goal.recommendations.buildMuscle", { defaultValue: "Peefit recommends progressive strength training, higher protein, and recovery-focused nutrition for lean muscle." }),
    maintain: t("onboarding.goal.recommendations.maintain", { defaultValue: "Peefit will help you keep energy balanced with flexible meals, movement, and stable weekly routines." }),
    improve_endurance: t("onboarding.goal.recommendations.improveEndurance", { defaultValue: "Peefit will balance cardio progression, hydration, and recovery so endurance improves without burnout." })
  };

  return recommendations[goal];
}

function getActivityLabelKey(activity: ActivityLevelId) {
  const keys: Record<ActivityLevelId, string> = {
    sedentary: "onboarding.activity.sedentary",
    lightly_active: "onboarding.activity.lightlyActive",
    moderately_active: "onboarding.activity.moderatelyActive",
    very_active: "onboarding.activity.veryActive",
    extra_active: "onboarding.activity.extraActive"
  };
  return keys[activity];
}

function getActivityDescriptionKey(activity: ActivityLevelId) {
  const keys: Record<ActivityLevelId, string> = {
    sedentary: "onboarding.activity.sedentaryDesc",
    lightly_active: "onboarding.activity.lightlyActiveDesc",
    moderately_active: "onboarding.activity.moderatelyActiveDesc",
    very_active: "onboarding.activity.veryActiveDesc",
    extra_active: "onboarding.activity.extraActiveDesc"
  };
  return keys[activity];
}

function getActivityInsight(t: ReturnType<typeof useTranslation>["t"], activity: ActivityLevelId) {
  const insights: Record<ActivityLevelId, string> = {
    sedentary: t("onboarding.activity.insights.sedentary", { defaultValue: "Peefit will start gently with achievable movement goals and recovery-friendly calorie targets." }),
    lightly_active: t("onboarding.activity.insights.lightlyActive", { defaultValue: "A light activity baseline helps Peefit balance easy movement days with steady nutrition guidance." }),
    moderately_active: t("onboarding.activity.insights.moderatelyActive", { defaultValue: "This is a strong baseline. Peefit will plan around consistent training, steps, and balanced fueling." }),
    very_active: t("onboarding.activity.insights.veryActive", { defaultValue: "Peefit will account for higher training volume so your calories and recovery stay aligned." }),
    extra_active: t("onboarding.activity.insights.extraActive", { defaultValue: "Your plan will prioritize fuel, hydration, and recovery to support demanding activity days." })
  };

  return insights[activity];
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  lightKeyboardView: {
    backgroundColor: personalLightColors.background
  },
  screen: {
    flexGrow: 1,
    gap: 16,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl
  },
  lightScreen: {
    backgroundColor: personalLightColors.background,
    gap: 20,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24
  },
  activityAtmosphere: {
    position: "absolute",
    top: -40,
    right: -24,
    bottom: 0,
    left: -24,
    overflow: "hidden"
  },
  activityGlow: {
    position: "absolute",
    borderRadius: 999
  },
  activityGlowPurple: {
    top: 46,
    right: -76,
    width: 190,
    height: 190,
    backgroundColor: "rgba(132,85,239,0.12)"
  },
  activityGlowWarm: {
    left: -90,
    bottom: 70,
    width: 220,
    height: 220,
    backgroundColor: "rgba(252,165,165,0.11)"
  },
  topBar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  personalProgressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  personalProgressDot: {
    height: 8,
    borderRadius: 4
  },
  personalProgressDotActive: {
    width: 28,
    backgroundColor: personalLightColors.primary,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3
  },
  personalProgressDotInactive: {
    width: 8,
    backgroundColor: personalLightColors.inactiveDot
  },
  personalSkipButton: {
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  personalSkipText: {
    color: personalLightColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  activityBackButton: {
    borderColor: "rgba(26,26,46,0.08)",
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  headerSpacer: {
    width: 40
  },
  premiumBadge: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(132,85,239,0.14)"
  },
  premiumBadgeText: {
    color: personalLightColors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  progressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.1)"
  },
  progressDotActive: {
    backgroundColor: "#cebdff",
    shadowColor: "#cebdff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4
  },
  goalProgressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  goalProgressDot: {
    height: 8,
    borderRadius: 4
  },
  goalProgressDotActive: {
    width: 28,
    backgroundColor: personalLightColors.primary,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3
  },
  goalProgressDotInactive: {
    width: 8,
    backgroundColor: personalLightColors.inactiveDot
  },
  skipButton: {
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  skipText: {
    color: personalLightColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  activityProgressContainer: {
    gap: 8,
    marginBottom: 2
  },
  activityProgressHeader: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  activityProgressLabel: {
    color: personalLightColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: theme.typography.labelMd.lineHeight,
    textTransform: "uppercase"
  },
  activityProgressPercent: {
    color: personalLightColors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: theme.typography.labelMd.lineHeight,
    textTransform: "uppercase"
  },
  activityProgressTrack: {
    height: 6,
    overflow: "hidden",
    borderRadius: 3,
    backgroundColor: "#E2E0FC"
  },
  activityProgressFill: {
    width: "60%",
    height: "100%",
    borderRadius: 3,
    backgroundColor: personalLightColors.primary,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 6
  },
  header: {
    gap: 5,
    marginBottom: theme.spacing.sm
  },
  lightHeader: {
    gap: 6,
    marginBottom: 2
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  personalEyebrow: {
    color: personalLightColors.primary
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  lightTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  lightSubtitle: {
    color: personalLightColors.textSecondary,
    fontSize: 16,
    lineHeight: 24
  },
  formCard: {
    gap: theme.spacing.md
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  formIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primaryContainer
  },
  sectionTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  inputGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  personalForm: {
    gap: 18
  },
  personalGlassCard: {
    overflow: "hidden",
    padding: 18,
    borderWidth: 1,
    borderColor: personalLightColors.cardBorder,
    borderRadius: 24,
    backgroundColor: personalLightColors.card,
    shadowColor: "rgba(26,26,46,0.22)",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 4
  },
  animatedField: {
    width: "100%"
  },
  personalRow: {
    gap: 16
  },
  personalHalfField: {
    width: "100%"
  },
  field: {
    flex: 1,
    gap: 7
  },
  fieldLabel: {
    color: personalLightColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  inputWrap: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: personalLightColors.inputBorder,
    borderRadius: theme.radii.lg,
    backgroundColor: personalLightColors.input,
    paddingHorizontal: theme.spacing.md,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1
  },
  inputIcon: {
    marginRight: 12,
    opacity: 0.86
  },
  input: {
    flex: 1,
    color: personalLightColors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22
  },
  genderGroup: {
    width: "100%",
    gap: 7
  },
  genderCard: {
    minHeight: 52,
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderWidth: 1,
    borderColor: personalLightColors.inputBorder,
    borderRadius: 18,
    backgroundColor: personalLightColors.input
  },
  choicePill: {
    minHeight: 42,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "transparent",
    paddingHorizontal: theme.spacing.sm
  },
  choicePillSelected: {
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: personalLightColors.primary,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 2
  },
  choiceText: {
    color: personalLightColors.textSecondary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  choiceTextSelected: {
    color: "#ffffff"
  },
  unitToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 12,
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: "rgba(123,116,134,0.16)"
  },
  unitButton: {
    minWidth: 24,
    minHeight: 28,
    alignItems: "center",
    justifyContent: "center"
  },
  unitText: {
    color: personalLightColors.textMuted,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  unitTextActive: {
    color: personalLightColors.primary
  },
  secureProfile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(107,56,212,0.07)"
  },
  secureProfileIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  secureProfileCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  secureProfileTitle: {
    color: personalLightColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  secureProfileText: {
    color: personalLightColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  goalsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16
  },
  goalStepContent: {
    gap: 16
  },
  goalGridItem: {
    width: "47%"
  },
  goalCard: {
    overflow: "hidden",
    width: "100%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    borderWidth: 1,
    borderColor: personalLightColors.cardBorder,
    borderRadius: 24,
    backgroundColor: personalLightColors.card,
    shadowColor: "rgba(26,26,46,0.18)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 2
  },
  goalCardSelected: {
    borderWidth: 2,
    borderColor: personalLightColors.primary,
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowColor: personalLightColors.primary,
    shadowOpacity: 0.12,
    transform: [{ scale: 1.02 }]
  },
  goalIconContainer: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderRadius: theme.radii.full
  },
  goalTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 19,
    marginBottom: 2,
    textAlign: "center"
  },
  goalDescription: {
    color: personalLightColors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center"
  },
  goalRecommendationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: 22,
    backgroundColor: "rgba(107,56,212,0.07)"
  },
  goalRecommendationIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: personalLightColors.primary
  },
  goalRecommendationCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  goalRecommendationTitle: {
    color: personalLightColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  goalRecommendationText: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  activityStepContent: {
    gap: 14
  },
  activityList: {
    gap: 12
  },
  activityOption: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: personalLightColors.card,
    borderWidth: 1,
    borderColor: personalLightColors.cardBorder,
    shadowColor: "rgba(26,26,46,0.18)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 2
  },
  activityOptionSelected: {
    borderWidth: 2,
    borderColor: personalLightColors.primary,
    backgroundColor: "#F2ECFF",
    shadowColor: personalLightColors.primary,
    shadowOpacity: 0.12
  },
  activityIconContainer: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  activityIconContainerSelected: {
    backgroundColor: personalLightColors.primary
  },
  activityCopy: {
    flex: 1,
    minWidth: 0
  },
  activityTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  activityTitleSelected: {
    color: personalLightColors.primary
  },
  activityDescription: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 17
  },
  activityRadio: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(73,68,84,0.22)",
    borderRadius: theme.radii.full
  },
  activityRadioSelected: {
    borderColor: personalLightColors.primary,
    backgroundColor: personalLightColors.primary
  },
  activityRadioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ffffff"
  },
  activityInsightCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: 22,
    backgroundColor: "rgba(107,56,212,0.07)"
  },
  activityInsightIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: personalLightColors.primary
  },
  activityInsightCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  activityInsightTitle: {
    color: personalLightColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  activityInsightText: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  adaptiveStack: {
    gap: 14
  },
  adaptiveHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    overflow: "hidden",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.14)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.62)"
  },
  adaptiveHeroIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: personalLightColors.primary,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16
  },
  adaptiveHeroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  adaptiveHeroTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  adaptiveHeroText: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  adaptiveQuestion: {
    gap: 10
  },
  adaptiveQuestionTitle: {
    color: personalLightColors.textSecondary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  questionTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  questionTitleFlexible: {
    flex: 1
  },
  selectionLimit: {
    color: personalLightColors.primary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15
  },
  questionCounter: {
    gap: 8,
    padding: 14,
    borderRadius: 18,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  questionCounterText: {
    color: personalLightColors.primary,
    fontSize: 12,
    fontWeight: "900"
  },
  questionCounterTrack: {
    height: 6,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(107,56,212,0.14)"
  },
  questionCounterFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: personalLightColors.primary
  },
  checkpointWrap: {
    alignItems: "center",
    gap: 18,
    paddingTop: 8
  },
  checkpointOrb: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 36,
    backgroundColor: "#EEE6FF",
    borderWidth: 2,
    borderColor: "#D9C8FF",
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 8
  },
  checkpointEmoji: { fontSize: 48 },
  checkpointCard: {
    width: "100%",
    alignItems: "center",
    gap: 12,
    padding: 24,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.14)"
  },
  checkpointEyebrow: { color: personalLightColors.primary, fontSize: 11, fontWeight: "900", letterSpacing: 1.2, textTransform: "uppercase" },
  checkpointTitle: { color: personalLightColors.textPrimary, fontSize: 25, lineHeight: 31, fontWeight: "900", textAlign: "center" },
  checkpointBody: { color: personalLightColors.textSecondary, fontSize: 14, lineHeight: 22, textAlign: "center" },
  checkpointChips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  checkpointChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "#F0EAFF" },
  checkpointChipText: { color: personalLightColors.primary, fontSize: 12, fontWeight: "800" },
  checkpointRemaining: { marginTop: 4, color: "#006A61", fontSize: 13, lineHeight: 19, fontWeight: "800", textAlign: "center" },
  adaptiveOption: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.08)",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  adaptiveOptionCompact: {
    minHeight: 66,
    paddingVertical: 12
  },
  adaptiveOptionSelected: {
    borderWidth: 2,
    borderColor: personalLightColors.primary,
    backgroundColor: "#F2ECFF"
  },
  adaptiveOptionIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  adaptiveOptionIconSelected: {
    backgroundColor: personalLightColors.primary
  },
  adaptiveOptionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  adaptiveOptionTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  adaptiveOptionTitleSelected: {
    color: personalLightColors.primary
  },
  adaptiveOptionBody: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 17
  },
  segmentedBlock: {
    gap: 10
  },
  segmentedRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  segmentedButton: {
    flexGrow: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.1)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  segmentedButtonSelected: {
    borderColor: personalLightColors.primary,
    backgroundColor: personalLightColors.primary
  },
  segmentedText: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  segmentedTextSelected: {
    color: "#ffffff"
  },
  previewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  celebrationRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 12 },
  celebrationEmoji: { fontSize: 28 },
  celebrationEmojiRaised: { transform: [{ translateY: -8 }] },
  celebrationBanner: { alignItems: "center", gap: 8, padding: 20, borderRadius: 26, backgroundColor: "#F1EAFF", borderWidth: 1, borderColor: "#D9C7FF" },
  celebrationKicker: { color: personalLightColors.primary, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  celebrationTitle: { color: personalLightColors.textPrimary, fontSize: 24, lineHeight: 30, fontWeight: "900", textAlign: "center" },
  celebrationText: { color: personalLightColors.textSecondary, fontSize: 13, lineHeight: 20, textAlign: "center" },
  previewMetric: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: 132,
    justifyContent: "space-between",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.08)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.76)"
  },
  previewMetricLabel: {
    color: personalLightColors.textSecondary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 15,
    textTransform: "uppercase"
  },
  previewMetricValue: {
    color: personalLightColors.textPrimary,
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 28
  },
  previewMetricBody: {
    color: personalLightColors.textSecondary,
    fontSize: 11,
    lineHeight: 16
  },
  previewCoachCard: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderRadius: 24,
    backgroundColor: "rgba(107,56,212,0.09)",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.14)"
  },
  previewCoachIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: personalLightColors.primary
  },
  previewCoachCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  previewCoachTitle: {
    color: personalLightColors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  previewCoachText: {
    color: personalLightColors.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  targetWrap: {
    gap: theme.spacing.md
  },
  targetHero: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "rgba(108,60,225,0.14)"
  },
  targetIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryContainer
  },
  targetCopy: {
    flex: 1,
    minWidth: 0
  },
  targetLabel: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  targetValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  targetText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  metricCard: {
    minWidth: "45%",
    flex: 1
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  personalActionContainer: {
    marginTop: "auto",
    paddingTop: 4
  },
  personalContinueButton: {
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: theme.radii.lg,
    shadowColor: personalLightColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 6
  },
  personalContinueButtonDisabled: {
    opacity: 0.48
  },
  personalContinueText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  goalActionContainer: {
    marginTop: "auto",
    paddingTop: 16
  },
  activityActionContainer: {
    marginTop: "auto",
    paddingTop: 16
  },
  activityContinueButton: {
    width: "100%",
    minHeight: 56,
    borderRadius: theme.radii.lg,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6
  },
  termsText: {
    color: "rgba(26,26,46,0.46)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  termsLink: {
    color: personalLightColors.primary,
    fontWeight: "800"
  },
  message: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(138,44,44,0.16)",
    borderRadius: 16,
    backgroundColor: "rgba(255,247,247,0.82)",
    color: "#8A2C2C",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "left"
  },
  footerNote: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "center",
    opacity: 0.75
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  }
});
