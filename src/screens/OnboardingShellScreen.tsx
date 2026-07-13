import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CalendarDays, Check, ChevronLeft, Dumbbell, Flame, HeartPulse, Leaf, Ruler, Scale, Sparkles, Timer, UserRound } from "lucide-react-native";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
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

import { AppScreen, Card, MetricCard, PrimaryButton, SecondaryButton } from "../components";
import {
  activityLevels,
  fitnessGoals,
  type ActivityLevelId,
  type FitnessGoalId,
  type Gender,
  useProfile
} from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { calculateTargets, savePersonalInfoDraft, type PersonalInfoDraftInput } from "../services/ProfileService";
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
const genderChoices: Array<{ id: GenderChoice; label: string }> = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "non_binary", label: "NB" },
  { id: "skip", label: "Skip" }
];

const goalIcons: Record<FitnessGoalId, typeof Leaf> = {
  lose_fat: Leaf,
  build_muscle: Dumbbell,
  maintain: HeartPulse,
  improve_endurance: Timer
};

export function OnboardingShellScreen({ navigation }: Props) {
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
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalId | undefined>(profile.fitnessGoal);
  const [activityLevel, setActivityLevel] = useState<ActivityLevelId | undefined>(profile.activityLevel);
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
  const targets = useMemo(
    () => (parsedInput ? calculateTargets(parsedInput) : undefined),
    [parsedInput]
  );
  const progress = (stepIndex + 1) / steps.length;

  async function next() {
    setMessage("");

    if (currentStep === "personal" && !personalInput) {
      setMessage("Please complete full name, age, gender, height, and weight.");
      return;
    }

    if (currentStep === "personal" && personalInput && user) {
      setSavingDraft(true);
      try {
        await savePersonalInfoDraft(user, personalInput);
      } catch (draftError) {
        setMessage(draftError instanceof Error ? draftError.message : "Could not save personal info.");
        setSavingDraft(false);
        return;
      } finally {
        setSavingDraft(false);
      }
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

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardView}>
      <AppScreen contentStyle={styles.screen}>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" onPress={back} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <ChevronLeft color="#cebdff" size={21} />
          </Pressable>
          <View style={styles.progressDots}>
            {Array.from({ length: 4 }).map((_, index) => (
              <View key={index} style={[styles.progressDot, index <= stepIndex && styles.progressDotActive]} />
            ))}
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>Profile setup</Text>
          <Text style={styles.title}>{getStepTitle(currentStep)}</Text>
          <Text style={styles.subtitle}>{getStepSubtitle(currentStep)}</Text>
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
        <>
          <ActivityLevelStep selectedActivity={activityLevel} onSelectActivity={setActivityLevel} />
          <TargetPreviewStep targets={targets} />
        </>
      ) : null}

      {message || error ? <Text style={styles.message}>{message || error}</Text> : null}

      {currentStep === "personal" ? <PersonalInfoDecoration /> : null}

      <View style={styles.actions}>
        <SecondaryButton disabled={saving || savingDraft} onPress={back}>
          {stepIndex === 0 ? "Back" : "Previous"}
        </SecondaryButton>
        {currentStep === "activity" ? (
          <PrimaryButton disabled={!parsedInput || saving} onPress={finish}>
            {saving ? "Saving..." : "Finish"}
          </PrimaryButton>
        ) : (
          <PrimaryButton disabled={savingDraft} onPress={() => void next()}>{savingDraft ? "Saving..." : "Continue ->"}</PrimaryButton>
        )}
      </View>
      {currentStep === "personal" ? (
        <Text style={styles.termsText}>
          By continuing, you agree to our <Text style={styles.termsLink}>Terms of Service</Text> and <Text style={styles.termsLink}>Privacy Policy</Text>.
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
  return (
    <View style={styles.personalForm}>
      <FormField label="Full name" icon={<UserRound color="rgba(206,189,255,0.72)" size={18} />} value={fullName} onChangeText={onFullNameChange} placeholder="John Doe" />
      <View style={styles.personalRow}>
        <FormField label="Age" icon={<CalendarDays color="rgba(206,189,255,0.72)" size={18} />} value={age} onChangeText={(value) => onAgeChange(cleanNumber(value))} placeholder="25" keyboardType="number-pad" />
        <View style={styles.genderGroup}>
          <Text style={styles.fieldLabel}>Gender</Text>
          <Card style={styles.genderCard}>
            {genderChoices.map((option) => (
              <ChoicePill
                key={option.id}
                label={option.label}
                selected={genderChoice === option.id}
                onPress={() => onGenderChoiceChange(option.id)}
              />
            ))}
          </Card>
        </View>
      </View>
      <FormField
        label="Height"
        icon={<Ruler color="rgba(206,189,255,0.72)" size={18} />}
        value={heightCm}
        onChangeText={(value) => onHeightChange(cleanDecimal(value))}
        placeholder={heightUnit === "cm" ? "180" : "5.9"}
        keyboardType="decimal-pad"
        unitToggle={<UnitToggle current={heightUnit} options={["cm", "ft"]} onSelect={onHeightUnitChange} />}
      />
      <FormField
        label="Weight"
        icon={<Scale color="rgba(206,189,255,0.72)" size={18} />}
        value={weightKg}
        onChangeText={(value) => onWeightChange(cleanDecimal(value))}
        placeholder={weightUnit === "kg" ? "75" : "165"}
        keyboardType="decimal-pad"
        unitToggle={<UnitToggle current={weightUnit} options={["kg", "lb"]} onSelect={onWeightUnitChange} />}
      />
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
          placeholderTextColor={`${theme.colors.onSurfaceVariant}88`}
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

function PersonalInfoDecoration() {
  return (
    <View style={styles.aiDecoration}>
      <View style={styles.aiRing} />
      <View style={styles.aiOrb}>
        <Sparkles color="#cebdff" size={22} />
      </View>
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
  keyboardView: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  screen: {
    flexGrow: 1,
    gap: 16,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl
  },
  topBar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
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
  headerSpacer: {
    width: 40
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
  header: {
    gap: 5,
    marginBottom: theme.spacing.sm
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
    gap: 16
  },
  personalRow: {
    flexDirection: "row",
    gap: 16
  },
  field: {
    minWidth: "45%",
    flex: 1,
    gap: 5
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
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.035)",
    paddingHorizontal: theme.spacing.md
  },
  inputIcon: {
    marginRight: 12,
    opacity: 0.86
  },
  input: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  genderGroup: {
    flex: 1,
    gap: 5
  },
  genderCard: {
    minHeight: 52,
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.035)"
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
    borderColor: "rgba(206,189,255,0.4)",
    backgroundColor: "rgba(206,189,255,0.2)"
  },
  choiceText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  choiceTextSelected: {
    color: "#cebdff"
  },
  unitToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 12,
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.12)"
  },
  unitButton: {
    minWidth: 24,
    minHeight: 28,
    alignItems: "center",
    justifyContent: "center"
  },
  unitText: {
    color: "rgba(255,255,255,0.35)",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  unitTextActive: {
    color: "#cebdff"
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
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    ...theme.shadows.subtle
  },
  optionCardSelected: {
    backgroundColor: theme.colors.primaryContainer,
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
    color: "#ffffff"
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
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant
  },
  activityOptionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(206,189,255,0.14)"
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
  termsText: {
    color: "rgba(255,255,255,0.42)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  termsLink: {
    color: "#cebdff",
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
