import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Check, Dumbbell, Flame, HeartPulse, Leaf, Timer, UserRound } from "lucide-react-native";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions
} from "react-native";

import { AppScreen, Card, MetricCard, PrimaryButton, SecondaryButton } from "../components";
import {
  activityLevels,
  fitnessGoals,
  genderOptions,
  type ActivityLevelId,
  type FitnessGoalId,
  type Gender,
  useProfile
} from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { calculateTargets } from "../services/ProfileService";
import { theme } from "../theme";

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, "EditOnboarding"> & {
    getParent: <T>() => T | undefined;
  };
};
type Step = "personal" | "goal" | "activity";

const steps: Step[] = ["personal", "goal", "activity"];

const goalIcons: Record<FitnessGoalId, typeof Leaf> = {
  lose_fat: Leaf,
  build_muscle: Dumbbell,
  maintain: HeartPulse,
  improve_endurance: Timer
};

export function OnboardingShellScreen({ navigation }: Props) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, saveOnboarding, saving, error } = useProfile();
  const [stepIndex, setStepIndex] = useState(0);
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [gender, setGender] = useState<Gender | undefined>(profile.gender as Gender | undefined);
  const [heightCm, setHeightCm] = useState(profile.heightCm?.toString() ?? "");
  const [weightKg, setWeightKg] = useState(profile.weightKg?.toString() ?? "");
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalId | undefined>(profile.fitnessGoal);
  const [activityLevel, setActivityLevel] = useState<ActivityLevelId | undefined>(profile.activityLevel);
  const [message, setMessage] = useState("");
  const currentStep = steps[stepIndex];
  const parsedInput = getParsedInput({
    fullName,
    age,
    gender,
    heightCm,
    weightKg,
    fitnessGoal,
    activityLevel
  });
  const targets = useMemo(
    () => (parsedInput ? calculateTargets(parsedInput) : undefined),
    [parsedInput]
  );
  const progress = (stepIndex + 1) / steps.length;

  function next() {
    setMessage("");

    if (currentStep === "personal" && !isPersonalComplete()) {
      setMessage("Please complete full name, age, gender, height, and weight.");
      return;
    }

    if (currentStep === "goal" && !fitnessGoal) {
      setMessage("Please choose your main fitness goal.");
      return;
    }

    if (currentStep === "activity" && !activityLevel) {
      setMessage("Please choose your activity level.");
      return;
    }

    if (stepIndex < steps.length - 1) {
      setStepIndex((current) => current + 1);
    }
  }

  async function finish() {
    if (!parsedInput) {
      setMessage("Please complete every onboarding field before finishing.");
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
      setMessage(saveError instanceof Error ? saveError.message : "Could not save onboarding.");
    }
  }

  function back() {
    setMessage("");

    if (stepIndex > 0) {
      setStepIndex((current) => current - 1);
      return;
    }

    navigation.goBack();
  }

  function isPersonalComplete() {
    return Boolean(fullName.trim() && toNumber(age) && gender && toNumber(heightCm) && toNumber(weightKg));
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Profile setup</Text>
        <Text style={styles.title}>{getStepTitle(currentStep)}</Text>
        <Text style={styles.subtitle}>{getStepSubtitle(currentStep)}</Text>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={styles.progressLabel}>Step {stepIndex + 1} of {steps.length}</Text>

      {currentStep === "personal" ? (
        <PersonalInfoStep
          fullName={fullName}
          onFullNameChange={setFullName}
          age={age}
          onAgeChange={setAge}
          gender={gender}
          onGenderChange={setGender}
          heightCm={heightCm}
          onHeightChange={setHeightCm}
          weightKg={weightKg}
          onWeightChange={setWeightKg}
        />
      ) : null}

      {currentStep === "goal" ? (
        <GoalSelectionStep selectedGoal={fitnessGoal} onSelectGoal={setFitnessGoal} />
      ) : null}

      {currentStep === "activity" ? (
        <>
          <ActivityLevelStep selectedActivity={activityLevel} onSelectActivity={setActivityLevel} />
          <TargetPreviewStep targets={targets} />
        </>
      ) : null}

      {message || error ? <Text style={styles.message}>{message || error}</Text> : null}

      <View style={styles.actions}>
        <SecondaryButton disabled={saving} onPress={back}>
          {stepIndex === 0 ? "Back" : "Previous"}
        </SecondaryButton>
        {currentStep === "activity" ? (
          <PrimaryButton disabled={!parsedInput || saving} onPress={finish}>
            {saving ? "Saving..." : "Finish"}
          </PrimaryButton>
        ) : (
          <PrimaryButton onPress={next}>Continue</PrimaryButton>
        )}
      </View>
    </AppScreen>
  );
}

function PersonalInfoStep({
  fullName,
  onFullNameChange,
  age,
  onAgeChange,
  gender,
  onGenderChange,
  heightCm,
  onHeightChange,
  weightKg,
  onWeightChange
}: {
  fullName: string;
  onFullNameChange: (value: string) => void;
  age: string;
  onAgeChange: (value: string) => void;
  gender?: Gender;
  onGenderChange: (value: Gender) => void;
  heightCm: string;
  onHeightChange: (value: string) => void;
  weightKg: string;
  onWeightChange: (value: string) => void;
}) {
  return (
    <Card style={styles.formCard}>
      <View style={styles.formHeader}>
        <View style={styles.formIcon}>
          <UserRound color={theme.colors.onPrimary} size={20} />
        </View>
        <Text style={styles.sectionTitle}>Required basics</Text>
      </View>
      <FormField label="Full name" value={fullName} onChangeText={onFullNameChange} placeholder="Precious Nwakama" />
      <View style={styles.inputGrid}>
        <FormField label="Age" value={age} onChangeText={onAgeChange} placeholder="29" keyboardType="number-pad" />
        <FormField label="Height" value={heightCm} onChangeText={onHeightChange} placeholder="175" suffix="cm" keyboardType="number-pad" />
        <FormField label="Weight" value={weightKg} onChangeText={onWeightChange} placeholder="72" suffix="kg" keyboardType="decimal-pad" />
      </View>
      <View style={styles.genderGrid}>
        {genderOptions.map((option) => (
          <ChoicePill
            key={option.id}
            label={option.label}
            selected={gender === option.id}
            onPress={() => onGenderChange(option.id)}
          />
        ))}
      </View>
    </Card>
  );
}

function GoalSelectionStep({
  selectedGoal,
  onSelectGoal
}: {
  selectedGoal?: FitnessGoalId;
  onSelectGoal: (goal: FitnessGoalId) => void;
}) {
  return (
    <View style={styles.cardGrid}>
      {fitnessGoals.map((goal) => {
        const Icon = goalIcons[goal.id];
        const selected = selectedGoal === goal.id;

        return (
          <OptionCard
            key={goal.id}
            title={goal.label}
            description={goal.description}
            selected={selected}
            icon={<Icon color={selected ? theme.colors.onPrimary : theme.colors.primary} size={22} />}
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
  return (
    <View style={styles.activityList}>
      {activityLevels.map((activityLevel) => (
        <ActivityOption
          key={activityLevel.id}
          title={activityLevel.label}
          description={activityLevel.description}
          selected={selectedActivity === activityLevel.id}
          onPress={() => onSelectActivity(activityLevel.id)}
        />
      ))}
    </View>
  );
}

function TargetPreviewStep({ targets }: { targets?: ReturnType<typeof calculateTargets> }) {
  if (!targets) {
    return (
      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>Complete previous steps to preview your targets.</Text>
      </Card>
    );
  }

  return (
    <View style={styles.targetWrap}>
      <Card style={styles.targetHero}>
        <View style={styles.targetIcon}>
          <Flame color={theme.colors.onPrimary} size={24} />
        </View>
        <View style={styles.targetCopy}>
          <Text style={styles.targetLabel}>Daily calorie target</Text>
          <Text style={styles.targetValue}>{targets.dailyCalorieGoal.toLocaleString()} kcal</Text>
          <Text style={styles.targetText}>
            Based on your BMR of {targets.bmr.toLocaleString()} and estimated TDEE of {targets.tdee.toLocaleString()}.
          </Text>
        </View>
      </Card>
      <View style={styles.metricGrid}>
        <MetricCard icon={Dumbbell} label="Protein" value={`${targets.dailyProteinGoal}`} unit="g" color={theme.colors.primary} style={styles.metricCard} />
        <MetricCard icon={Leaf} label="Carbs" value={`${targets.dailyCarbsGoal}`} unit="g" color={theme.colors.secondary} style={styles.metricCard} />
        <MetricCard icon={HeartPulse} label="Fat" value={`${targets.dailyFatGoal}`} unit="g" color={theme.colors.tertiary} style={styles.metricCard} />
        <MetricCard icon={Timer} label="Steps" value={targets.dailyStepGoal.toLocaleString()} color="#f97316" style={styles.metricCard} />
      </View>
      <Text style={styles.footerNote}>Water starts at {targets.dailyWaterGoal}L daily. You can adjust all targets later from Profile.</Text>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  suffix,
  keyboardType = "default"
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  suffix?: string;
  keyboardType?: KeyboardTypeOptions;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={`${theme.colors.onSurfaceVariant}88`}
          keyboardType={keyboardType}
          style={styles.input}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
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

function OptionCard({
  title,
  description,
  selected,
  icon,
  onPress
}: {
  title: string;
  description: string;
  selected: boolean;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.optionCard, selected && styles.optionCardSelected, pressed && styles.pressed]}
    >
      <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>{icon}</View>
      <Text style={[styles.optionTitle, selected && styles.optionTextSelected]}>{title}</Text>
      <Text style={[styles.optionDescription, selected && styles.optionTextSelected]}>{description}</Text>
    </Pressable>
  );
}

function ActivityOption({
  title,
  description,
  selected,
  onPress
}: {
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
      <View style={styles.activityCopy}>
        <Text style={[styles.activityTitle, selected && styles.activityTitleSelected]}>{title}</Text>
        <Text style={styles.activityDescription}>{description}</Text>
      </View>
      {selected ? <Check color={theme.colors.primary} size={20} /> : null}
    </Pressable>
  );
}

function getParsedInput(input: {
  fullName: string;
  age: string;
  gender?: Gender;
  heightCm: string;
  weightKg: string;
  fitnessGoal?: FitnessGoalId;
  activityLevel?: ActivityLevelId;
}) {
  const age = toNumber(input.age);
  const heightCm = toNumber(input.heightCm);
  const weightKg = toNumber(input.weightKg);

  if (!input.fullName.trim() || !age || !input.gender || !heightCm || !weightKg || !input.fitnessGoal || !input.activityLevel) {
    return undefined;
  }

  return {
    fullName: input.fullName.trim(),
    age,
    gender: input.gender,
    heightCm,
    weightKg,
    fitnessGoal: input.fitnessGoal,
    activityLevel: input.activityLevel
  };
}

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function getStepTitle(step: Step) {
  switch (step) {
    case "personal":
      return "Tell us about you";
    case "goal":
      return "Choose your main goal";
    case "activity":
      return "Set your activity level";
  }
}

function getStepSubtitle(step: Step) {
  switch (step) {
    case "personal":
      return "These required details power your calorie, macro, water, and workout recommendations.";
    case "goal":
      return "FitAI will tune calories, protein, and guidance around the result you want most.";
    case "activity":
      return "Choose the closest match, review your starting targets, then finish setup.";
  }
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    gap: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xl
  },
  header: {
    gap: theme.spacing.sm
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  progressTrack: {
    height: 8,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainer
  },
  progressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryContainer
  },
  progressLabel: {
    marginTop: -theme.spacing.md,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "right"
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
    backgroundColor: theme.colors.primary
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
  field: {
    minWidth: "45%",
    flex: 1,
    gap: theme.spacing.xs
  },
  fieldLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  inputWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLow,
    paddingHorizontal: theme.spacing.md
  },
  input: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  suffix: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700"
  },
  genderGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  choicePill: {
    minHeight: 44,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    backgroundColor: theme.colors.surfaceContainerLowest,
    paddingHorizontal: theme.spacing.sm
  },
  choicePillSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary
  },
  choiceText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  choiceTextSelected: {
    color: theme.colors.onPrimary
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  optionCard: {
    minWidth: "45%",
    flex: 1,
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    ...theme.shadows.subtle
  },
  optionCardSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary
  },
  optionIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primaryFixed
  },
  optionIconSelected: {
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  optionTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  optionDescription: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  optionTextSelected: {
    color: theme.colors.onPrimary
  },
  activityList: {
    gap: theme.spacing.sm
  },
  activityOption: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant
  },
  activityOptionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
  },
  activityCopy: {
    flex: 1,
    minWidth: 0
  },
  activityTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  activityTitleSelected: {
    color: theme.colors.primary
  },
  activityDescription: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  targetWrap: {
    gap: theme.spacing.md
  },
  targetHero: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  targetIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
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
