import { Bookmark, Plus } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Card, IconButton, SectionHeader } from "..";
import type { FoodLog, MealType } from "../../services/FoodService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { FoodCard } from "./FoodCard";

type MealSectionProps = {
  mealType: MealType;
  foods: FoodLog[];
  targetCalories: number;
  tone?: "default" | "light";
  selected?: boolean;
  onSelect?: () => void;
  onAddFood: () => void;
  onSaveMeal?: () => void;
  onFoodPress: (food: FoodLog) => void;
  onDeleteFood: (food: FoodLog) => void;
};

export function MealSection({
  mealType,
  foods,
  targetCalories,
  tone = "default",
  selected,
  onSelect,
  onAddFood,
  onSaveMeal,
  onFoodPress,
  onDeleteFood
}: MealSectionProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const isLight = tone === "light";
  const totalCalories = foods.reduce((total, food) => total + food.calories, 0);
  const remaining = targetCalories - totalCalories;
  const lightCard = {
    backgroundColor: "rgba(255,255,255,0.72)",
    borderColor: selected ? "#6B38D4" : "rgba(255,255,255,0.65)"
  };
  const lightMuted = "rgba(26,26,46,0.58)";
  const lightAccent = "#006A61";

  return (
    <View style={styles.section}>
      <SectionHeader title={t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType })} actionLabel={`${totalCalories}/${targetCalories} ${t("fuel.kcal")}`} tone={tone} />
      <Card style={[styles.card, isLight && lightCard, selected && !isLight && { borderColor: theme.colors.primary }]} tone={tone}>
        <View style={styles.header}>
          <View style={styles.balanceCopy}>
            <Text style={[styles.balanceLabel, { color: isLight ? lightMuted : theme.colors.onSurfaceVariant }]}>{t("fuel.mealBalance", { defaultValue: "Meal balance" })}</Text>
            <Text style={[styles.balanceValue, { color: remaining >= 0 ? (isLight ? lightAccent : theme.colors.primary) : theme.colors.error }]}>
              {remaining >= 0
                ? t("fuel.kcalLeft", { kcal: remaining, defaultValue: "{{kcal}} kcal left" })
                : t("fuel.kcalOver", { kcal: Math.abs(remaining), defaultValue: "{{kcal}} kcal over" })}
            </Text>
          </View>
          <View style={styles.actions}>
            {onSaveMeal ? <IconButton icon={Bookmark} label={t("fuel.saveMeal", { defaultValue: "Save meal" })} color={theme.colors.tertiary} tone={tone} onPress={onSaveMeal} /> : null}
            <IconButton icon={Plus} label={t("fuel.addMealType", { mealType: t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType }), defaultValue: "Add {{mealType}}" })} color={isLight ? lightAccent : theme.colors.primary} tone={tone} onPress={onAddFood} />
          </View>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: isLight ? "rgba(26,26,46,0.07)" : theme.colors.surfaceContainerHigh }]}>
          <View style={[styles.progressFill, { width: `${Math.min((totalCalories / Math.max(targetCalories, 1)) * 100, 100)}%`, backgroundColor: isLight ? lightAccent : theme.colors.primary }]} />
        </View>

        {foods.length ? (
          <View style={styles.list}>
            {foods.map((food) => (
              <FoodCard key={food.id} food={food} tone={tone} onPress={() => onFoodPress(food)} onEdit={() => onFoodPress(food)} onDelete={() => onDeleteFood(food)} />
            ))}
          </View>
        ) : (
          <Text onPress={onSelect} style={[styles.empty, { color: isLight ? lightMuted : theme.colors.onSurfaceVariant }]}>
            {t("fuel.noMealFoodsDetailed", { mealType: t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType }).toLowerCase(), defaultValue: "No {{mealType}} foods logged yet." })}
          </Text>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12
  },
  card: {
    gap: 12
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  balanceCopy: {
    flex: 1,
    minWidth: 0
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  actions: {
    flexDirection: "row",
    gap: 8
  },
  progressTrack: {
    height: 7,
    overflow: "hidden",
    borderRadius: 999
  },
  progressFill: {
    height: "100%",
    borderRadius: 999
  },
  list: {
    gap: 10
  },
  empty: {
    paddingVertical: 14,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center"
  }
});
