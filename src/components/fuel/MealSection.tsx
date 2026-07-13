import { Bookmark, Plus } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { Card, IconButton, SectionHeader } from "..";
import type { FoodLog, MealType } from "../../services/FoodService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { FoodCard } from "./FoodCard";

type MealSectionProps = {
  mealType: MealType;
  foods: FoodLog[];
  targetCalories: number;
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
  selected,
  onSelect,
  onAddFood,
  onSaveMeal,
  onFoodPress,
  onDeleteFood
}: MealSectionProps) {
  const { theme } = useFitAITheme();
  const totalCalories = foods.reduce((total, food) => total + food.calories, 0);
  const remaining = targetCalories - totalCalories;

  return (
    <View style={styles.section}>
      <SectionHeader title={mealType} actionLabel={`${totalCalories}/${targetCalories} kcal`} />
      <Card style={[styles.card, selected && { borderColor: theme.colors.primary }]}>
        <View style={styles.header}>
          <View style={styles.balanceCopy}>
            <Text style={[styles.balanceLabel, { color: theme.colors.onSurfaceVariant }]}>Meal balance</Text>
            <Text style={[styles.balanceValue, { color: remaining >= 0 ? theme.colors.primary : theme.colors.error }]}>
              {remaining >= 0 ? `${remaining} kcal left` : `${Math.abs(remaining)} kcal over`}
            </Text>
          </View>
          <View style={styles.actions}>
            {onSaveMeal ? <IconButton icon={Bookmark} label="Save meal" color={theme.colors.tertiary} onPress={onSaveMeal} /> : null}
            <IconButton icon={Plus} label={`Add ${mealType}`} color={theme.colors.primary} onPress={onAddFood} />
          </View>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceContainerHigh }]}>
          <View style={[styles.progressFill, { width: `${Math.min((totalCalories / Math.max(targetCalories, 1)) * 100, 100)}%`, backgroundColor: theme.colors.primary }]} />
        </View>

        {foods.length ? (
          <View style={styles.list}>
            {foods.map((food) => (
              <FoodCard key={food.id} food={food} onPress={() => onFoodPress(food)} onEdit={() => onFoodPress(food)} onDelete={() => onDeleteFood(food)} />
            ))}
          </View>
        ) : (
          <Text onPress={onSelect} style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>No {mealType.toLowerCase()} foods logged yet.</Text>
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
