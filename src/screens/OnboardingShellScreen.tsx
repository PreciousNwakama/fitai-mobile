import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Armchair, CalendarDays, ChevronLeft, Dumbbell, Flame, Footprints, Mountain, Ruler, Scale, ShieldCheck, Sparkles, UserRound, Zap } from "lucide-react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { useState } from "react";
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
import Animated, { FadeInUp } from "react-native-reanimated";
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
import { saveGoalDraft, savePersonalInfoDraft, type PersonalInfoDraftInput } from "../services/ProfileService";
import { useAuth } from "../data/auth";
import { theme } from "../theme";

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, "EditOnboarding"> & {
    getParent: <T>() => T | undefined;
  };
};
type Step = "personal" | "goal" | "activity";
type GenderChoice = "male" | "female" | "non_binary" | "skip";
type HeightUnit = "cm" | "ft";
type WeightUnit = "kg" | "lb";
type ActivityIcon = typeof Armchair;
type GoalIcon = typeof Dumbbell;

const steps: Step[] = ["personal", "goal", "activity"];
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
  const [savingDraft, setSavingDraft] = useState(false);
  const [message, setMessage] = useState("");
  const currentStep = steps[stepIndex];
  const isLightOnboarding = currentStep === "personal" || currentStep === "goal" || currentStep === "activity";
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
    activityLevel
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
      } catch (draftError) {
        setMessage(draftError instanceof Error ? draftError.message : t("onboarding.errors.savePersonal", { defaultValue: "Could not save personal info." }));
        setSavingDraft(false);
        return;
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
      } catch (draftError) {
        setMessage(draftError instanceof Error ? draftError.message : t("onboarding.errors.saveGoal", { defaultValue: "Could not save fitness goal." }));
        setSavingDraft(false);
        return;
      } finally {
        setSavingDraft(false);
      }
    }

    if (currentStep === "activity" && !activityLevel) {
      setMessage(t("onboarding.errors.chooseActivity", { defaultValue: "Please choose your activity level." }));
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
      } catch (draftError) {
        setMessage(draftError instanceof Error ? draftError.message : t("onboarding.errors.skipGoal", { defaultValue: "Could not skip goal selection." }));
        setSavingDraft(false);
        return;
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
                  {Array.from({ length: 4 }).map((_, index) => (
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

      {message || error ? <Text style={styles.message}>{message || error}</Text> : null}

      {currentStep === "activity" ? (
        <View style={styles.activityActionContainer}>
          <PersonalContinueButton disabled={!parsedInput || saving} onPress={finish}>
            {saving ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue")}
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
          <PersonalContinueButton disabled={!personalInput || savingDraft} onPress={() => void next()}>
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
            <Text style={styles.secureProfileText}>{t("onboarding.personalInfo.secureText", { defaultValue: "Your details stay private and only shape your FitAI recommendations." })}</Text>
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
          <Text style={styles.activityInsightTitle}>{t("onboarding.activity.aiInsight", { defaultValue: "FitAI Insight" })}</Text>
          <Text style={styles.activityInsightText}>{selectedInsight}</Text>
        </View>
      </Animated.View>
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
}) {
  if (!input.personalInput || !input.fitnessGoal || !input.activityLevel) {
    return undefined;
  }

  return {
    ...input.personalInput,
    fitnessGoal: input.fitnessGoal,
    activityLevel: input.activityLevel
  };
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
    lose_fat: t("onboarding.goal.recommendations.loseFat", { defaultValue: "FitAI will emphasize steady calorie targets, protein, daily steps, and sustainable fat-loss habits." }),
    build_muscle: t("onboarding.goal.recommendations.buildMuscle", { defaultValue: "FitAI recommends progressive strength training, higher protein, and recovery-focused nutrition for lean muscle." }),
    maintain: t("onboarding.goal.recommendations.maintain", { defaultValue: "FitAI will help you keep energy balanced with flexible meals, movement, and stable weekly routines." }),
    improve_endurance: t("onboarding.goal.recommendations.improveEndurance", { defaultValue: "FitAI will balance cardio progression, hydration, and recovery so endurance improves without burnout." })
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
    sedentary: t("onboarding.activity.insights.sedentary", { defaultValue: "FitAI will start gently with achievable movement goals and recovery-friendly calorie targets." }),
    lightly_active: t("onboarding.activity.insights.lightlyActive", { defaultValue: "A light activity baseline helps FitAI balance easy movement days with steady nutrition guidance." }),
    moderately_active: t("onboarding.activity.insights.moderatelyActive", { defaultValue: "This is a strong baseline. FitAI will plan around consistent training, steps, and balanced fueling." }),
    very_active: t("onboarding.activity.insights.veryActive", { defaultValue: "FitAI will account for higher training volume so your calories and recovery stay aligned." }),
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
