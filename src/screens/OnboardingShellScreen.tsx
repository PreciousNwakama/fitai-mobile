import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Check, Dumbbell, HeartPulse, Leaf, Timer } from "lucide-react-native";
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

import { AppScreen, Card, PrimaryButton, SecondaryButton } from "../components";
import {
  activityLevels,
  fitnessGoals,
  type ActivityLevel,
  type FitnessGoal,
  useProfile
} from "../data/profile";
import type { AuthStackParamList, RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<AuthStackParamList, "Onboarding">;

const goalIcons: Record<FitnessGoal, typeof Leaf> = {
  "Lose Fat": Leaf,
  "Build Muscle": Dumbbell,
  "Improve Endurance": Timer,
  "Stay Healthy": HeartPulse
};

export function OnboardingShellScreen({ navigation }: Props) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, saveOnboarding, skipOnboarding } = useProfile();

  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [gender, setGender] = useState(profile.gender ?? "");
  const [heightCm, setHeightCm] = useState(profile.heightCm?.toString() ?? "");
  const [weightKg, setWeightKg] = useState(profile.weightKg?.toString() ?? "");
  const [goal, setGoal] = useState<FitnessGoal | undefined>(profile.goal);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | undefined>(profile.activityLevel);

  const completedFields = useMemo(
    () => [age, gender, heightCm, weightKg, goal, activityLevel].filter(Boolean).length,
    [activityLevel, age, gender, goal, heightCm, weightKg]
  );

  function continueToApp() {
    saveOnboarding({
      age: toNumber(age),
      gender: gender.trim() || undefined,
      heightCm: toNumber(heightCm),
      weightKg: toNumber(weightKg),
      goal,
      activityLevel
    });
    rootNavigation?.replace("Main");
  }

  function skipToApp() {
    skipOnboarding();
    rootNavigation?.replace("Main");
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Optional setup</Text>
        <Text style={styles.title}>Tell FitAI what to personalize</Text>
        <Text style={styles.subtitle}>
          You can skip this now and complete it later from Profile & More.
        </Text>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(completedFields / 6) * 100}%` }]} />
      </View>
      <Text style={styles.progressLabel}>{completedFields}/6 profile details added</Text>

      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>Personal info</Text>
        <View style={styles.inputGrid}>
          <FormField label="Age" value={age} onChangeText={setAge} placeholder="29" keyboardType="number-pad" />
          <FormField label="Gender" value={gender} onChangeText={setGender} placeholder="Female" />
          <FormField label="Height" value={heightCm} onChangeText={setHeightCm} placeholder="175" suffix="cm" keyboardType="number-pad" />
          <FormField label="Weight" value={weightKg} onChangeText={setWeightKg} placeholder="72" suffix="kg" keyboardType="decimal-pad" />
        </View>
      </Card>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Fitness goal</Text>
        <View style={styles.optionGrid}>
          {fitnessGoals.map((item) => {
            const Icon = goalIcons[item];
            return (
              <OptionCard
                key={item}
                label={item}
                selected={goal === item}
                icon={<Icon color={goal === item ? theme.colors.onPrimary : theme.colors.primary} size={20} />}
                onPress={() => setGoal(item)}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Activity level</Text>
        <View style={styles.activityList}>
          {activityLevels.map((item) => (
            <ActivityOption
              key={item}
              label={item}
              selected={activityLevel === item}
              onPress={() => setActivityLevel(item)}
            />
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <PrimaryButton onPress={continueToApp}>Continue</PrimaryButton>
        <SecondaryButton onPress={skipToApp}>Skip for now</SecondaryButton>
      </View>

      <Text style={styles.footerNote}>Skipped details remain editable from Profile & More.</Text>
    </AppScreen>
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

function OptionCard({
  label,
  selected,
  icon,
  onPress
}: {
  label: string;
  selected: boolean;
  icon: ReactNode;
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
      <View style={[styles.goalIcon, selected && styles.goalIconSelected]}>{icon}</View>
      <Text style={[styles.goalLabel, selected && styles.goalLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

function ActivityOption({
  label,
  selected,
  onPress
}: {
  label: ActivityLevel;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.activityOption,
        selected && styles.activityOptionSelected,
        pressed && styles.pressed
      ]}
    >
      <View>
        <Text style={[styles.activityLabel, selected && styles.activityLabelSelected]}>{label}</Text>
        <Text style={styles.activityHint}>{getActivityHint(label)}</Text>
      </View>
      {selected ? <Check color={theme.colors.primary} size={20} /> : null}
    </Pressable>
  );
}

function getActivityHint(level: ActivityLevel) {
  switch (level) {
    case "Sedentary":
      return "Mostly seated, light daily movement";
    case "Lightly Active":
      return "Some walking or light exercise weekly";
    case "Active":
      return "Regular workouts and daily movement";
    case "Very Active":
      return "Training often or physically demanding routine";
  }
}

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

const styles = StyleSheet.create({
  screen: {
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
  section: {
    gap: theme.spacing.md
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
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  goalCard: {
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
  goalCardSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary
  },
  goalIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primaryFixed
  },
  goalIconSelected: {
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  goalLabel: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  goalLabelSelected: {
    color: theme.colors.onPrimary
  },
  activityList: {
    gap: theme.spacing.sm
  },
  activityOption: {
    minHeight: 68,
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
  activityLabel: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  activityLabelSelected: {
    color: theme.colors.primary
  },
  activityHint: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  actions: {
    gap: theme.spacing.sm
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
