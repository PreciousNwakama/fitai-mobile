import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { CalendarDays, ChevronLeft, Ruler, Scale, UserRound } from "lucide-react-native";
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

const steps: Step[] = ["personal", "goal", "activity"];
const genderChoices: Array<{ id: GenderChoice; labelKey: string; fallback: string }> = [
  { id: "male", labelKey: "onboarding.personalInfo.male", fallback: "Male" },
  { id: "female", labelKey: "onboarding.personalInfo.female", fallback: "Female" },
  { id: "non_binary", labelKey: "onboarding.personalInfo.other", fallback: "Other" }
];

const activityVisuals: Record<ActivityLevelId, { icon: string; description: string }> = {
  sedentary: {
    icon: "💻",
    description: "Little to no exercise, office job"
  },
  lightly_active: {
    icon: "🚶",
    description: "Light exercise 1-3 days/week"
  },
  moderately_active: {
    icon: "💪",
    description: "Moderate exercise 3-5 days/week"
  },
  very_active: {
    icon: "⚡",
    description: "Hard exercise 6-7 days/week"
  },
  extra_active: {
    icon: "🏃",
    description: "Very intense exercise or physical job"
  }
};

const activityLightIcons: Record<ActivityLevelId, string> = {
  sedentary: "🪑",
  lightly_active: "🚶",
  moderately_active: "💪",
  very_active: "🏃",
  extra_active: "⛰️"
};

const goalLightVisuals: Record<FitnessGoalId, { icon: string; description: string; accentColor: string }> = {
  lose_fat: {
    icon: "🔥",
    description: "Burn calories & lean out",
    accentColor: "#FF7043"
  },
  build_muscle: {
    icon: "💪",
    description: "Strength & hypertrophy",
    accentColor: "#6B38D4"
  },
  maintain: {
    icon: "⚖️",
    description: "Stay fit & healthy",
    accentColor: "#006387"
  },
  improve_endurance: {
    icon: "❤️",
    description: "Cardio & stamina",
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
  const isPersonalComplete = Boolean(personalInput);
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

  function skipPersonalInfo() {
    if (currentStep !== "personal" || savingDraft) {
      return;
    }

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
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardView}>
      <AppScreen contentStyle={[styles.screen, (currentStep === "personal" || currentStep === "goal" || currentStep === "activity") && styles.lightScreen]}>
        <View style={[styles.topBar, currentStep === "personal" && styles.personalTopBar, currentStep === "goal" && styles.goalTopBar, currentStep === "activity" && styles.activityTopBar]}>
          {currentStep === "goal" ? (
            <>
              <View style={styles.goalProgressDots}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <View key={index} style={[styles.goalProgressDot, index === 1 ? styles.goalProgressDotActive : styles.goalProgressDotInactive]} />
                ))}
              </View>
              <Pressable accessibilityRole="button" disabled={savingDraft} onPress={() => void skipGoal()} style={({ pressed }) => [styles.skipButton, styles.goalSkipButton, pressed && styles.pressed]}>
                <Text style={[styles.skipText, styles.goalSkipText]}>{t("common.skip")}</Text>
              </Pressable>
            </>
          ) : currentStep === "personal" ? (
            <>
              <View style={styles.goalProgressDots}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <View key={index} style={[styles.goalProgressDot, index === 0 ? styles.lightProgressDotActive : styles.lightProgressDotInactive]} />
                ))}
              </View>
              <Pressable accessibilityRole="button" disabled={savingDraft} onPress={skipPersonalInfo} style={({ pressed }) => [styles.skipButton, styles.personalSkipButton, pressed && styles.pressed]}>
                <Text style={[styles.skipText, styles.personalSkipText]}>{t("common.skip")}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable accessibilityRole="button" onPress={back} style={({ pressed }) => [styles.backButton, currentStep === "activity" && styles.activityBackButton, pressed && styles.pressed]}>
                <ChevronLeft color={currentStep === "activity" ? "#1A1A2E" : "#cebdff"} size={21} />
              </Pressable>
              {currentStep === "activity" ? (
                <View style={[styles.premiumBadge, styles.activityPremiumBadge]}>
                  <Text style={[styles.premiumBadgeText, styles.activityPremiumBadgeText]}>{t("onboarding.activity.premium")}</Text>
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
              <View style={styles.activityProgressFill} />
            </View>
          </View>
        ) : null}

        <View style={[styles.header, currentStep === "personal" && styles.personalHeader, currentStep === "goal" && styles.goalHeader, currentStep === "activity" && styles.activityHeader]}>
          <Text style={[styles.eyebrow, currentStep === "personal" && styles.personalEyebrow, currentStep === "goal" && styles.goalEyebrow, currentStep === "activity" && styles.activityEyebrow]}>{t("onboarding.profileSetup", { defaultValue: "Profile setup" })}</Text>
          <Text style={[styles.title, currentStep === "personal" && styles.personalTitle, currentStep === "goal" && styles.goalTitleText, currentStep === "activity" && styles.activityTitleText]}>{getStepTitle(t, currentStep)}</Text>
          <Text style={[styles.subtitle, currentStep === "personal" && styles.personalSubtitle, currentStep === "goal" && styles.goalSubtitle, currentStep === "activity" && styles.activitySubtitle]}>{getStepSubtitle(t, currentStep)}</Text>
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

      {currentStep === "goal" ? <GoalRecommendation selectedGoal={fitnessGoal} /> : null}

      {currentStep === "activity" ? (
        <ActivityLevelStep selectedActivity={activityLevel} onSelectActivity={setActivityLevel} />
      ) : null}

      {currentStep === "activity" ? <ActivityInsight selectedActivity={activityLevel} /> : null}

      {message || error ? <Text style={styles.message}>{message || error}</Text> : null}

      {currentStep === "personal" ? <PersonalInfoDecoration /> : null}

      {currentStep === "activity" ? (
        <View style={styles.activityActionContainer}>
          <Pressable
            accessibilityRole="button"
            disabled={!parsedInput || saving}
            onPress={finish}
            style={({ pressed }) => [styles.activityContinueShell, (!parsedInput || saving) && styles.personalContinueDisabled, pressed && parsedInput && !saving && styles.pressed]}
          >
            <LinearGradient colors={["#6B38D4", "#8455EF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.personalContinueGradient}>
              <Text style={styles.personalContinueText}>
                {saving ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue", { defaultValue: "Continue" })}
              </Text>
              <Text style={styles.personalContinueArrow}>{"->"}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : currentStep === "goal" ? (
        <View style={styles.goalActionContainer}>
          <Pressable
            accessibilityRole="button"
            disabled={!fitnessGoal || savingDraft}
            onPress={() => void next()}
            style={({ pressed }) => [styles.goalContinueShell, (!fitnessGoal || savingDraft) && styles.personalContinueDisabled, pressed && fitnessGoal && !savingDraft && styles.pressed]}
          >
            <LinearGradient colors={["#6B38D4", "#8455EF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.personalContinueGradient}>
              <Text style={styles.personalContinueText}>
                {savingDraft ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue", { defaultValue: "Continue" })}
              </Text>
              <Text style={styles.personalContinueArrow}>{"->"}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
        <View style={styles.personalBottomContainer}>
          <Pressable
            accessibilityRole="button"
            disabled={!isPersonalComplete || savingDraft}
            onPress={() => void next()}
            style={({ pressed }) => [styles.personalContinueShell, (!isPersonalComplete || savingDraft) && styles.personalContinueDisabled, pressed && isPersonalComplete && !savingDraft && styles.pressed]}
          >
            <LinearGradient colors={["#6B38D4", "#8455EF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.personalContinueGradient}>
              <Text style={styles.personalContinueText}>
                {savingDraft ? t("common.saving", { defaultValue: "Saving..." }) : t("common.continue", { defaultValue: "Continue" })}
              </Text>
              <Text style={styles.personalContinueArrow}>{"->"}</Text>
            </LinearGradient>
          </Pressable>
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
    <View style={styles.personalFormCard}>
      <BlurView pointerEvents="none" intensity={28} tint="light" style={StyleSheet.absoluteFill} />
      <View style={styles.personalForm}>
        <FormField label={t("onboarding.personalInfo.fullName")} icon={<UserRound color="#6B38D4" size={18} />} value={fullName} onChangeText={onFullNameChange} placeholder={t("onboarding.personalInfo.placeholderName")} />
        <FormField label={t("onboarding.personalInfo.age")} icon={<CalendarDays color="#6B38D4" size={18} />} value={age} onChangeText={(value) => onAgeChange(cleanNumber(value))} placeholder={t("onboarding.personalInfo.placeholderAge")} keyboardType="number-pad" />
        <View style={styles.genderGroup}>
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
        </View>
        <View style={styles.measurementRow}>
          <FormField
            label={t("onboarding.personalInfo.height")}
            icon={<Ruler color="#6B38D4" size={18} />}
            value={heightCm}
            onChangeText={(value) => onHeightChange(cleanDecimal(value))}
            placeholder={heightUnit === "cm" ? t("onboarding.personalInfo.placeholderHeight") : "5.9"}
            keyboardType="decimal-pad"
            unitToggle={<UnitToggle current={heightUnit} options={["cm", "ft"]} onSelect={onHeightUnitChange} />}
          />
          <FormField
            label={t("onboarding.personalInfo.weight")}
            icon={<Scale color="#6B38D4" size={18} />}
            value={weightKg}
            onChangeText={(value) => onWeightChange(cleanDecimal(value))}
            placeholder={weightUnit === "kg" ? t("onboarding.personalInfo.placeholderWeight") : "165"}
            keyboardType="decimal-pad"
            unitToggle={<UnitToggle current={weightUnit} options={["kg", "lb"]} onSelect={onWeightUnitChange} />}
          />
        </View>
      </View>
    </View>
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

  return (
    <View style={styles.goalsGrid}>
      {fitnessGoals.map((goal) => {
        const selected = selectedGoal === goal.id;
        const visual = goalLightVisuals[goal.id];

        return (
          <GoalCard
            key={goal.id}
            title={t(getGoalLabelKey(goal.id), { defaultValue: goal.label })}
            description={t(getGoalDescriptionKey(goal.id), { defaultValue: visual.description })}
            selected={selected}
            icon={visual.icon}
            accentColor={visual.accentColor}
            onPress={() => onSelectGoal(goal.id)}
          />
        );
      })}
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

  return (
    <View style={styles.activityList}>
      {activityLevels.map((activityLevel) => {
        const visual = activityVisuals[activityLevel.id];

        return (
          <ActivityOption
            key={activityLevel.id}
            icon={activityLightIcons[activityLevel.id]}
            title={t(getActivityLabelKey(activityLevel.id), { defaultValue: activityLevel.label })}
            description={t(getActivityDescriptionKey(activityLevel.id), { defaultValue: visual.description })}
            selected={selectedActivity === activityLevel.id}
            onPress={() => onSelectActivity(activityLevel.id)}
          />
        );
      })}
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
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
        {icon ? <View style={styles.inputIcon}>{icon}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onBlur={() => setFocused(false)}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          placeholderTextColor="rgba(26,26,46,0.3)"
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

function GoalCard({
  title,
  description,
  selected,
  icon,
  accentColor,
  onPress
}: {
  title: string;
  description: string;
  selected: boolean;
  icon: string;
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
        selected && [styles.goalCardSelected, { shadowColor: accentColor }],
        pressed && styles.pressed
      ]}
    >
      <View style={[styles.goalIconContainer, { backgroundColor: `${accentColor}22` }]}>
        <Text style={styles.goalIcon}>{icon}</Text>
      </View>
      <Text style={styles.goalTitle}>{title}</Text>
      <Text style={styles.goalDescription}>{description}</Text>
    </Pressable>
  );
}

function GoalRecommendation({ selectedGoal }: { selectedGoal?: FitnessGoalId }) {
  const { t } = useTranslation();
  const goal = selectedGoal ?? "build_muscle";

  return (
    <View style={styles.goalRecommendationCard}>
      <BlurView pointerEvents="none" intensity={22} tint="light" style={StyleSheet.absoluteFill} />
      <View style={styles.goalRecommendationHeader}>
        <View style={styles.goalRecommendationIconWrap}>
          <Text style={styles.goalRecommendationIcon}>💡</Text>
        </View>
        <Text style={styles.goalRecommendationLabel}>{t("onboarding.goal.recommendationLabel", { defaultValue: "AI Recommendation" })}</Text>
      </View>
      <Text style={styles.goalRecommendationText}>{t(getGoalRecommendationKey(goal), { defaultValue: getGoalRecommendationFallback(goal) })}</Text>
    </View>
  );
}

function ActivityOption({
  icon,
  title,
  description,
  selected,
  onPress
}: {
  icon: string;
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
        <Text style={styles.activityIcon}>{icon}</Text>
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

function ActivityInsight({ selectedActivity }: { selectedActivity?: ActivityLevelId }) {
  const { t } = useTranslation();
  const activity = selectedActivity ?? "moderately_active";

  return (
    <View style={styles.activityInsightCard}>
      <BlurView pointerEvents="none" intensity={22} tint="light" style={StyleSheet.absoluteFill} />
      <Text style={styles.activityInsightLabel}>{t("onboarding.activity.insightLabel", { defaultValue: "AI Insight" })}</Text>
      <Text style={styles.activityInsightText}>{t(getActivityInsightKey(activity), { defaultValue: getActivityInsightFallback(activity) })}</Text>
    </View>
  );
}

function PersonalInfoDecoration() {
  const { t } = useTranslation();

  return (
    <View style={styles.secureContainer}>
      <View style={styles.secureLine} />
      <View style={styles.secureContent}>
        <View style={styles.secureIconWrap}>
          <Text style={styles.secureIcon}>✓</Text>
        </View>
        <Text style={styles.secureText}>{t("onboarding.personalInfo.secureProfile", { defaultValue: "Secure Profile" })}</Text>
      </View>
      <View style={styles.secureLine} />
    </View>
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

function getGoalRecommendationKey(goal: FitnessGoalId) {
  const keys: Record<FitnessGoalId, string> = {
    lose_fat: "onboarding.goal.recommendations.loseFat",
    build_muscle: "onboarding.goal.recommendations.buildMuscle",
    maintain: "onboarding.goal.recommendations.maintain",
    improve_endurance: "onboarding.goal.recommendations.improveEndurance"
  };
  return keys[goal];
}

function getGoalRecommendationFallback(goal: FitnessGoalId) {
  const recommendations: Record<FitnessGoalId, string> = {
    lose_fat: "Focusing on Lose Fat will prioritize metabolic conditioning and calorie-conscious meal planning.",
    build_muscle: "Focusing on Build Muscle will prioritize progressive overload routines and high-protein nutrition guidance.",
    maintain: "Focusing on Maintain will prioritize balanced lifestyle habits and functional movement training.",
    improve_endurance: "Focusing on Endurance will prioritize cardiovascular health and high-stamina training cycles."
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

function getActivityInsightKey(activity: ActivityLevelId) {
  const keys: Record<ActivityLevelId, string> = {
    sedentary: "onboarding.activity.insights.sedentary",
    lightly_active: "onboarding.activity.insights.lightlyActive",
    moderately_active: "onboarding.activity.insights.moderatelyActive",
    very_active: "onboarding.activity.insights.veryActive",
    extra_active: "onboarding.activity.insights.extraActive"
  };
  return keys[activity];
}

function getActivityInsightFallback(activity: ActivityLevelId) {
  const insights: Record<ActivityLevelId, string> = {
    sedentary: "Moving just 15 minutes a day can significantly improve your health.",
    lightly_active: "You're on the right track. Increase to 3 days for even better results.",
    moderately_active: "Being moderately active can boost your metabolism compared with sedentary routines.",
    very_active: "Great consistency. You're building a strong foundation for long-term health.",
    extra_active: "Peak performance. Remember to prioritize recovery and nutrition."
  };
  return insights[activity];
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: "#F5F0EB"
  },
  screen: {
    flexGrow: 1,
    gap: 16,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl
  },
  lightScreen: {
    gap: 18,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: "#F5F0EB"
  },
  topBar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  personalTopBar: {
    minHeight: 48
  },
  goalTopBar: {
    minHeight: 48
  },
  activityTopBar: {
    minHeight: 52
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
    borderColor: "rgba(0,0,0,0.06)",
    backgroundColor: "rgba(255,255,255,0.58)",
    shadowColor: "rgba(26,26,46,0.14)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 3
  },
  headerSpacer: {
    width: 40
  },
  premiumBadge: {
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(148,142,161,0.22)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(33,30,40,0.8)"
  },
  premiumBadgeText: {
    color: "#cebdff",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  activityPremiumBadge: {
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: "#8455EF",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4
  },
  activityPremiumBadgeText: {
    color: "#FFFFFF"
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
    width: 24,
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3
  },
  goalProgressDotInactive: {
    width: 8,
    backgroundColor: "#CBC3D7"
  },
  lightProgressDotActive: {
    width: 24,
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3
  },
  lightProgressDotInactive: {
    width: 8,
    backgroundColor: "#CBC3D7"
  },
  skipButton: {
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  personalSkipButton: {
    borderRadius: theme.radii.full
  },
  goalSkipButton: {
    borderRadius: theme.radii.full
  },
  skipText: {
    color: "#cbc3d7",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  personalSkipText: {
    color: "#6B38D4",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  goalSkipText: {
    color: "#6B38D4",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  activityProgressContainer: {
    gap: 8,
    marginBottom: 6
  },
  activityProgressHeader: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  activityProgressLabel: {
    color: "#494454",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  activityProgressPercent: {
    color: "#6B38D4",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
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
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6
  },
  header: {
    gap: 5,
    marginBottom: theme.spacing.sm
  },
  personalHeader: {
    gap: 6,
    marginBottom: 2
  },
  goalHeader: {
    gap: 6,
    marginBottom: 6
  },
  activityHeader: {
    gap: 5,
    marginBottom: 8
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  personalEyebrow: {
    color: "#6B38D4",
    letterSpacing: 0.6
  },
  goalEyebrow: {
    color: "#6B38D4",
    letterSpacing: 0.6
  },
  activityEyebrow: {
    color: "#6B38D4",
    letterSpacing: 0.6
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  personalTitle: {
    color: "#1A1A2E",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  goalTitleText: {
    color: "#1A1A2E",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  activityTitleText: {
    color: "#1A1A2E",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  personalSubtitle: {
    color: "#494454",
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 24
  },
  goalSubtitle: {
    color: "#494454",
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 24
  },
  activitySubtitle: {
    color: "#494454",
    fontSize: 16,
    fontWeight: "500",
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
  personalFormCard: {
    overflow: "hidden",
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.72)",
    shadowColor: "rgba(26,26,46,0.16)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8
  },
  personalRow: {
    flexDirection: "row",
    gap: 16
  },
  measurementRow: {
    flexDirection: "row",
    gap: 12
  },
  field: {
    minWidth: "45%",
    flex: 1,
    gap: 8
  },
  fieldLabel: {
    color: "#1A1A2E",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    marginLeft: 4,
    textTransform: "uppercase"
  },
  inputWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(123,116,134,0.2)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.4)",
    paddingHorizontal: 14
  },
  inputWrapFocused: {
    borderColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3
  },
  inputIcon: {
    marginRight: 10,
    opacity: 0.78
  },
  input: {
    flex: 1,
    color: "#1A1A2E",
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
    paddingVertical: 0
  },
  genderGroup: {
    gap: 8
  },
  genderCard: {
    minHeight: 52,
    flexDirection: "row",
    gap: 6,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(123,116,134,0.12)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.4)"
  },
  choicePill: {
    minHeight: 42,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "transparent",
    paddingHorizontal: theme.spacing.sm
  },
  choicePillSelected: {
    borderColor: "#6B38D4",
    backgroundColor: "#6B38D4",
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4
  },
  choiceText: {
    color: "#494454",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18
  },
  choiceTextSelected: {
    color: "#FFFFFF"
  },
  unitToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: 8,
    paddingLeft: 8,
    borderLeftWidth: 1,
    borderLeftColor: "rgba(123,116,134,0.2)"
  },
  unitButton: {
    minWidth: 22,
    minHeight: 28,
    alignItems: "center",
    justifyContent: "center"
  },
  unitText: {
    color: "rgba(26,26,46,0.42)",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  unitTextActive: {
    color: "#6B38D4"
  },
  goalsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 2
  },
  goalCard: {
    width: "47%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.72)",
    shadowColor: "rgba(26,26,46,0.14)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4
  },
  goalCardSelected: {
    borderWidth: 2,
    borderColor: "#6B38D4",
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 8,
    transform: [{ scale: 1.02 }]
  },
  goalIconContainer: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderRadius: theme.radii.full
  },
  goalIcon: {
    fontSize: 28,
    lineHeight: 34
  },
  goalTitle: {
    color: "#1A1A2E",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight,
    marginBottom: 2,
    textAlign: "center"
  },
  goalDescription: {
    color: "#494454",
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "center"
  },
  goalRecommendationCard: {
    overflow: "hidden",
    gap: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.2)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.72)",
    shadowColor: "rgba(26,26,46,0.14)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4
  },
  goalRecommendationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  goalRecommendationIconWrap: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  goalRecommendationIcon: {
    fontSize: 15,
    lineHeight: 20
  },
  goalRecommendationLabel: {
    color: "#1A1A2E",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  goalRecommendationText: {
    color: "#494454",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "600",
    lineHeight: 20
  },
  activityList: {
    gap: 14,
    marginBottom: 2
  },
  activityOption: {
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    shadowColor: "rgba(26,26,46,0.14)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4
  },
  activityOptionSelected: {
    borderWidth: 2,
    borderColor: "#6B38D4",
    backgroundColor: "rgba(107,56,212,0.08)",
    shadowColor: "#6B38D4",
    shadowOpacity: 0.16
  },
  activityIconContainer: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#EFECFF"
  },
  activityIconContainerSelected: {
    backgroundColor: "rgba(107,56,212,0.15)"
  },
  activityIcon: {
    fontSize: 22,
    lineHeight: 28
  },
  activityCopy: {
    flex: 1,
    minWidth: 0
  },
  activityTitle: {
    color: "#1A1A2E",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  activityTitleSelected: {
    color: "#6B38D4"
  },
  activityDescription: {
    color: "#494454",
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  activityRadio: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(123,116,134,0.34)",
    borderRadius: theme.radii.full
  },
  activityRadioSelected: {
    borderColor: "#6B38D4"
  },
  activityRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#6B38D4"
  },
  activityInsightCard: {
    overflow: "hidden",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.72)",
    shadowColor: "rgba(26,26,46,0.14)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4
  },
  activityInsightLabel: {
    color: "#6B38D4",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: theme.typography.labelSm.lineHeight,
    marginBottom: 5,
    textAlign: "center",
    textTransform: "uppercase"
  },
  activityInsightText: {
    color: "#1A1A2E",
    fontSize: theme.typography.labelMd.fontSize,
    fontStyle: "italic",
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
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
  personalBottomContainer: {
    marginTop: "auto",
    paddingTop: 4
  },
  personalContinueShell: {
    overflow: "hidden",
    borderRadius: theme.radii.full,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8
  },
  personalContinueDisabled: {
    opacity: 0.5
  },
  personalContinueGradient: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 16
  },
  personalContinueText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  personalContinueArrow: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  goalActionContainer: {
    marginTop: "auto",
    paddingTop: 18
  },
  goalContinueShell: {
    width: "100%",
    minHeight: 56,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8
  },
  activityActionContainer: {
    marginTop: "auto",
    paddingTop: 18
  },
  activityContinueShell: {
    width: "100%",
    minHeight: 56,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8
  },
  aiDecoration: {
    height: 116,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.52
  },
  aiOrb: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.32)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  aiRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.22)",
    borderRadius: theme.radii.full
  },
  secureContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginTop: 6,
    marginBottom: 2
  },
  secureLine: {
    width: 42,
    height: 1,
    backgroundColor: "rgba(123,116,134,0.24)"
  },
  secureContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  secureIconWrap: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  secureIcon: {
    color: "#6B38D4",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  secureText: {
    color: "#494454",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  goalOrb: {
    position: "absolute",
    right: 20,
    bottom: 128,
    zIndex: 50
  },
  goalOrbGlow: {
    position: "absolute",
    top: -8,
    right: -8,
    bottom: -8,
    left: -8,
    borderRadius: 36,
    backgroundColor: "rgba(108,60,225,0.2)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 4
  },
  goalOrbButton: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.3)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  termsText: {
    color: "rgba(26,26,46,0.42)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  termsLink: {
    color: "#6B38D4",
    fontWeight: "800"
  },
  message: {
    color: theme.colors.error,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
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
