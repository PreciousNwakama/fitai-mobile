import { BlurView } from "expo-blur";
import { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { theme } from "../../theme";
import { useFitAITheme } from "../../theme/ThemeProvider";

export type EducationTerm =
  | "activeMinutes"
  | "bmi"
  | "bmr"
  | "bodyFat"
  | "burned"
  | "calories"
  | "caloriesLeft"
  | "carbs"
  | "consumed"
  | "deficit"
  | "distance"
  | "fat"
  | "goalWeight"
  | "heartRate"
  | "height"
  | "hydration"
  | "level"
  | "macros"
  | "netEnergy"
  | "protein"
  | "reps"
  | "rest"
  | "riskScore"
  | "sets"
  | "steps"
  | "surplus"
  | "targetMuscles"
  | "targetCalories"
  | "tdee"
  | "visceralFat"
  | "waistHeightRatio"
  | "weight"
  | "workouts";

type Anchor = { x: number; y: number; width: number; height: number };

type EducationInfoButtonProps = {
  term: EducationTerm;
  label?: string;
  compact?: boolean;
  tint?: "light" | "dark";
};

export function EducationInfoButton({ term, label, compact = false, tint = "light" }: EducationInfoButtonProps) {
  const { t } = useTranslation();
  const { theme: activeTheme } = useFitAITheme();
  const { width, height } = useWindowDimensions();
  const buttonRef = useRef<View | null>(null);
  const [anchor, setAnchor] = useState<Anchor | undefined>();
  const copy = getEducationCopy(term, t);
  const popoverWidth = Math.min(compact ? 236 : 264, width - 28);
  const left = anchor ? Math.max(14, Math.min(anchor.x + anchor.width / 2 - popoverWidth / 2, width - popoverWidth - 14)) : undefined;
  const wantsAbove = anchor ? anchor.y > height - 220 : false;
  const top = anchor ? (wantsAbove ? Math.max(14, anchor.y - 150) : anchor.y + anchor.height + 8) : undefined;
  const iconColor = tint === "dark" ? activeTheme.colors.primary : "#6B38D4";

  function openPopover() {
    // Open immediately with a safe centered fallback. Some Android host views
    // do not return a measure callback while a sheet/animated card is settling.
    // Measuring afterwards keeps the popover next to the icon when available.
    setAnchor({ x: width / 2 - 9, y: height / 2 - 9, width: 18, height: 18 });
    requestAnimationFrame(() => {
      buttonRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
        setAnchor({ x, y, width: measuredWidth, height: measuredHeight });
      });
    });
  }

  return (
    <>
      <Pressable
        ref={buttonRef}
        accessibilityRole="button"
        accessibilityLabel={t("common.learnAbout", { term: label ?? copy.title, defaultValue: "Learn about {{term}}" })}
        hitSlop={10}
        onPress={openPopover}
        style={({ pressed }) => [
          styles.infoButton,
          compact && styles.infoButtonCompact,
          { borderColor: `${iconColor}33`, backgroundColor: `${iconColor}14` },
          pressed && styles.pressed
        ]}
      >
        <Text style={[styles.infoText, compact && styles.infoTextCompact, { color: iconColor }]}>i</Text>
      </Pressable>

      <Modal visible={Boolean(anchor)} transparent animationType="fade" onRequestClose={() => setAnchor(undefined)} statusBarTranslucent>
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} style={StyleSheet.absoluteFill} onPress={() => setAnchor(undefined)} />
          {anchor ? (
            <Animated.View entering={FadeInUp.duration(180)} style={[styles.popoverShell, { left, top, width: popoverWidth }]}>
              <View style={styles.popoverArrow} />
              <BlurView intensity={30} tint={tint} style={[styles.popoverCard, { borderColor: `${iconColor}26` }]}>
                <View style={styles.popoverHeader}>
                  <Text style={[styles.popoverTitle, { color: activeTheme.colors.onSurface }]}>{copy.title}</Text>
                  <View style={[styles.popoverBadge, { backgroundColor: `${iconColor}18` }]}>
                    <Text style={[styles.popoverBadgeText, { color: iconColor }]}>i</Text>
                  </View>
                </View>
                <Text style={[styles.popoverBody, { color: activeTheme.colors.onSurfaceVariant }]}>{copy.body}</Text>
              </BlurView>
            </Animated.View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

function getEducationCopy(term: EducationTerm, t: ReturnType<typeof useTranslation>["t"]) {
  const copy: Record<EducationTerm, { title: string; body: string }> = {
    activeMinutes: {
      title: t("education.activeMinutes.title", { defaultValue: "Active minutes" }),
      body: t("education.activeMinutes.body", { defaultValue: "Active minutes estimate how long your movement was intense enough to count as purposeful activity." })
    },
    bmi: {
      title: t("education.bmi.title", { defaultValue: "BMI" }),
      body: t("education.bmi.body", { defaultValue: "BMI compares weight with height. It is a quick screening number, but it does not measure muscle, body shape, or health by itself." })
    },
    bmr: {
      title: t("education.bmr.title", { defaultValue: "BMR" }),
      body: t("education.bmr.body", { defaultValue: "BMR is the estimated calories your body uses at rest for basic functions like breathing, circulation, and temperature control." })
    },
    bodyFat: {
      title: t("education.bodyFat.title", { defaultValue: "Body fat" }),
      body: t("education.bodyFat.body", { defaultValue: "Body fat is the estimated share of your body weight from fat tissue. App estimates are useful for trends, not diagnosis." })
    },
    burned: {
      title: t("education.burned.title", { defaultValue: "Burned" }),
      body: t("education.burned.body", { defaultValue: "Burned means calories your body used from movement, workouts, steps, and daily activity. It is an estimate." })
    },
    calories: {
      title: t("education.calories.title", { defaultValue: "Calories" }),
      body: t("education.calories.body", { defaultValue: "Calories are a measure of food energy. Your body uses them to move, think, recover, and stay alive." })
    },
    caloriesLeft: {
      title: t("education.caloriesLeft.title", { defaultValue: "Calories left" }),
      body: t("education.caloriesLeft.body", { defaultValue: "Calories left is your target calories minus what you have logged so far today." })
    },
    carbs: {
      title: t("education.carbs.title", { defaultValue: "Carbs" }),
      body: t("education.carbs.body", { defaultValue: "Carbs are a main energy source, especially for training, walking, and brain function." })
    },
    consumed: {
      title: t("education.consumed.title", { defaultValue: "Consumed" }),
      body: t("education.consumed.body", { defaultValue: "Consumed means calories you logged from meals, snacks, drinks, photo logs, or barcode scans." })
    },
    deficit: {
      title: t("education.deficit.title", { defaultValue: "Deficit" }),
      body: t("education.deficit.body", { defaultValue: "A deficit means you used more energy than you ate. A moderate deficit can support fat loss when nutrition is balanced." })
    },
    distance: {
      title: t("education.distance.title", { defaultValue: "Distance" }),
      body: t("education.distance.body", { defaultValue: "Distance estimates how far you moved from steps, workouts, or connected health data." })
    },
    fat: {
      title: t("education.fat.title", { defaultValue: "Fat" }),
      body: t("education.fat.body", { defaultValue: "Dietary fat helps hormones, vitamin absorption, brain health, and steady energy." })
    },
    goalWeight: {
      title: t("education.goalWeight.title", { defaultValue: "Goal weight" }),
      body: t("education.goalWeight.body", { defaultValue: "Goal weight is the weight you are working toward. Peefit uses it to personalize plans, but progress can also show in energy, strength, habits, and measurements." })
    },
    heartRate: {
      title: t("education.heartRate.title", { defaultValue: "Heart rate" }),
      body: t("education.heartRate.body", { defaultValue: "Heart rate is how many times your heart beats per minute. It can reflect effort, stress, recovery, and fitness." })
    },
    height: {
      title: t("education.height.title", { defaultValue: "Height" }),
      body: t("education.height.body", { defaultValue: "Height helps Peefit estimate calorie needs and body metrics more accurately." })
    },
    hydration: {
      title: t("education.hydration.title", { defaultValue: "Hydration" }),
      body: t("education.hydration.body", { defaultValue: "Hydration tracks water intake. Enough fluid supports energy, training, digestion, and recovery." })
    },
    level: {
      title: t("education.level.title", { defaultValue: "Level" }),
      body: t("education.level.body", { defaultValue: "Level estimates how demanding an exercise or workout may feel. Start lower if you are learning form or returning after a break." })
    },
    macros: {
      title: t("education.macros.title", { defaultValue: "Macros" }),
      body: t("education.macros.body", { defaultValue: "Macros are protein, carbs, and fat. They are the main nutrients that make up your calories." })
    },
    netEnergy: {
      title: t("education.netEnergy.title", { defaultValue: "Net energy" }),
      body: t("education.netEnergy.body", { defaultValue: "Net energy compares calories eaten with calories used. It shows whether your day leans deficit, balanced, or surplus." })
    },
    protein: {
      title: t("education.protein.title", { defaultValue: "Protein" }),
      body: t("education.protein.body", { defaultValue: "Protein helps build and repair muscle, supports fullness, and helps recovery after training." })
    },
    reps: {
      title: t("education.reps.title", { defaultValue: "Reps" }),
      body: t("education.reps.body", { defaultValue: "Reps are how many times you repeat one exercise movement in a set." })
    },
    rest: {
      title: t("education.rest.title", { defaultValue: "Rest" }),
      body: t("education.rest.body", { defaultValue: "Rest is the recovery time between sets. It helps you keep good form and effort." })
    },
    riskScore: {
      title: t("education.riskScore.title", { defaultValue: "Risk score" }),
      body: t("education.riskScore.body", { defaultValue: "Risk score is an educational estimate based on profile inputs. It is not a diagnosis or medical result." })
    },
    sets: {
      title: t("education.sets.title", { defaultValue: "Sets" }),
      body: t("education.sets.body", { defaultValue: "Sets are groups of repeated exercise movements. For example, 3 sets of 12 reps." })
    },
    steps: {
      title: t("education.steps.title", { defaultValue: "Steps" }),
      body: t("education.steps.body", { defaultValue: "Steps estimate daily movement. They are a simple way to track general activity." })
    },
    surplus: {
      title: t("education.surplus.title", { defaultValue: "Surplus" }),
      body: t("education.surplus.body", { defaultValue: "A surplus means you ate more energy than you used. It can support muscle gain when paired with strength training." })
    },
    targetMuscles: {
      title: t("education.targetMuscles.title", { defaultValue: "Target muscles" }),
      body: t("education.targetMuscles.body", { defaultValue: "Target muscles are the main muscles an exercise is designed to train. You may still feel supporting muscles working too." })
    },
    targetCalories: {
      title: t("education.targetCalories.title", { defaultValue: "Target calories" }),
      body: t("education.targetCalories.body", { defaultValue: "Target calories are the daily calories Peefit estimates for your goal, body data, and activity level." })
    },
    tdee: {
      title: t("education.tdee.title", { defaultValue: "TDEE" }),
      body: t("education.tdee.body", { defaultValue: "TDEE estimates the total calories you burn in a day, including rest, movement, workouts, and daily activity." })
    },
    visceralFat: {
      title: t("education.visceralFat.title", { defaultValue: "Visceral fat" }),
      body: t("education.visceralFat.body", { defaultValue: "Visceral fat is fat stored around internal organs. App estimates should be treated as educational guidance." })
    },
    waistHeightRatio: {
      title: t("education.waistHeightRatio.title", { defaultValue: "Waist-to-height ratio" }),
      body: t("education.waistHeightRatio.body", { defaultValue: "Waist-to-height ratio compares waist size with height and can help screen for central body-fat risk." })
    },
    weight: {
      title: t("education.weight.title", { defaultValue: "Weight" }),
      body: t("education.weight.body", { defaultValue: "Weight is one useful trend, but it can change from water, food, muscle, sleep, and hormones." })
    },
    workouts: {
      title: t("education.workouts.title", { defaultValue: "Workouts" }),
      body: t("education.workouts.body", { defaultValue: "Workouts count completed training sessions. Consistency matters more than doing every session perfectly." })
    }
  };

  return copy[term];
}

const styles = StyleSheet.create({
  infoButton: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  },
  infoButtonCompact: {
    width: 15,
    height: 15
  },
  infoText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13
  },
  infoTextCompact: {
    fontSize: 9,
    lineHeight: 11
  },
  popoverShell: {
    position: "absolute",
    zIndex: 999,
    shadowColor: "rgba(26,26,46,0.28)",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 26,
    elevation: 12
  },
  popoverArrow: {
    alignSelf: "center",
    width: 14,
    height: 14,
    marginBottom: -7,
    transform: [{ rotate: "45deg" }],
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: "rgba(255,255,255,0.88)"
  },
  popoverCard: {
    overflow: "hidden",
    gap: 8,
    padding: 14,
    borderWidth: 1,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.9)"
  },
  popoverHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm
  },
  popoverTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  popoverBadge: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  popoverBadgeText: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 15
  },
  popoverBody: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }]
  }
});
