import { Image } from "expo-image";
import { Heart, Pencil, Trash2, Utensils } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Card, IconButton } from "..";
import type { FoodLog, FoodSearchResult } from "../../services/FoodService";
import { FoodImageService } from "../../services/FoodImageService";
import { useFitAITheme } from "../../theme/ThemeProvider";

type FoodCardProps = {
  food: FoodLog | FoodSearchResult;
  mode?: "log" | "result";
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
};

export function FoodCard({ food, mode = "log", onPress, onEdit, onDelete }: FoodCardProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const name = "foodName" in food ? food.foodName : food.name;
  const brand = food.brand;
  const calories = "calories" in food ? food.calories : Math.round(food.caloriesPer100g);
  const protein = "proteinG" in food ? food.proteinG : food.proteinPer100g;
  const carbs = "carbsG" in food ? food.carbsG : food.carbsPer100g;
  const fat = "fatG" in food ? food.fatG : food.fatPer100g;
  const imageUrl = "imageUrl" in food && food.imageUrl ? food.imageUrl : FoodImageService.getEmojiFallback(name);
  const isFavorite = "isFavorite" in food ? food.isFavorite : false;

  return (
    <Card style={styles.card}>
      <Pressable accessibilityRole={onPress ? "button" : undefined} onPress={onPress} style={({ pressed }) => [styles.pressArea, pressed && styles.pressed]}>
        <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" transition={160} />
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text numberOfLines={1} style={[styles.title, { color: theme.colors.onSurface }]}>{name}</Text>
            {isFavorite ? <Heart color={theme.colors.tertiary} fill={theme.colors.tertiary} size={17} /> : null}
          </View>
          <Text numberOfLines={1} style={[styles.meta, { color: theme.colors.onSurfaceVariant }]}>
            {[brand, mode === "result" ? t("fuel.per100g", { defaultValue: "per 100g" }) : undefined].filter(Boolean).join(" - ") || t("fuel.foodItem", { defaultValue: "Food item" })}
          </Text>
          <View style={styles.macroRow}>
            <Macro label={t("fuel.kcal")} value={`${calories}`} />
            <Macro label={t("fuel.proteinShort", { defaultValue: "P" })} value={`${Math.round(protein)}g`} />
            <Macro label={t("fuel.carbsShort", { defaultValue: "C" })} value={`${Math.round(carbs)}g`} />
            <Macro label={t("fuel.fatShort", { defaultValue: "F" })} value={`${Math.round(fat)}g`} />
          </View>
        </View>
      </Pressable>
      {onEdit || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <IconButton icon={Pencil} label={t("fuel.editFood")} color={theme.colors.secondary} onPress={onEdit} /> : null}
          {onDelete ? <IconButton icon={Trash2} label={t("fuel.deleteFood")} color={theme.colors.error} onPress={onDelete} /> : null}
        </View>
      ) : (
        <View style={[styles.resultIcon, { backgroundColor: theme.colors.surfaceContainerLow }]}>
          <Utensils color={theme.colors.primary} size={18} />
        </View>
      )}
    </Card>
  );
}

function Macro({ label, value }: { label: string; value: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={[styles.macroPill, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
      <Text style={[styles.macroValue, { color: theme.colors.onSurface }]}>{value}</Text>
      <Text style={[styles.macroLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 104,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12
  },
  pressArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: "#172331"
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 5
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  meta: {
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  macroRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5
  },
  macroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 999
  },
  macroValue: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13
  },
  macroLabel: {
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 11,
    textTransform: "uppercase"
  },
  actions: {
    gap: 6
  },
  resultIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }]
  }
});
