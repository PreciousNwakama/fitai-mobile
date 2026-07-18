import { Image } from "expo-image";
import { Heart, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { PrimaryButton, SecondaryButton } from "..";
import { FoodImageService } from "../../services/FoodImageService";
import type { MealType } from "../../services/FoodService";
import { mealTypes } from "../../services/FoodService";
import { useFitAITheme } from "../../theme/ThemeProvider";

export type FuelDetailMode = "create" | "edit" | "manual";

export type FuelFoodForm = {
  mealType: MealType;
  foodName: string;
  brand: string;
  servingLabel: string;
  servingQuantity: string;
  servingWeightG: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  barcode: string;
  isFavorite: boolean;
  imageUrl?: string;
  ingredients?: string[];
  nutritionBenefits?: string;
};

type FoodDetailModalProps = {
  visible: boolean;
  mode: FuelDetailMode;
  form: FuelFoodForm;
  saving: boolean;
  canSave: boolean;
  tone?: "default" | "light";
  onClose: () => void;
  onChange: (nextForm: Partial<FuelFoodForm>) => void;
  onSave: () => void;
};

const lightColors = {
  background: "#FCF8FF",
  panel: "rgba(255,255,255,0.94)",
  border: "rgba(0,0,0,0.06)",
  input: "rgba(255,255,255,0.64)",
  text: "#1A1A2E",
  muted: "rgba(26,26,46,0.58)",
  primary: "#6B38D4",
  primarySoft: "rgba(107,56,212,0.1)",
  teal: "#006A61",
  tealSoft: "rgba(0,106,97,0.1)"
};

export function FoodDetailModal({ visible, mode, form, saving, canSave, tone = "default", onClose, onChange, onSave }: FoodDetailModalProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const isLight = tone === "light";
  const imageUrl = form.imageUrl || FoodImageService.getEmojiFallback(form.foodName || "food");

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={[styles.backdrop, isLight && styles.backdropLight]}>
        <View style={[styles.panel, { backgroundColor: isLight ? lightColors.panel : theme.colors.background, borderColor: isLight ? lightColors.border : theme.glass.borderColor }]}>
          <View style={styles.header}>
            <View style={styles.heading}>
              <Text style={[styles.eyebrow, { color: isLight ? lightColors.teal : theme.colors.primary }]}>{mode === "edit" ? t("fuel.editFood") : mode === "manual" ? t("fuel.quickAdd", { defaultValue: "Quick Add" }) : t("modal.foodDetail")}</Text>
              <Text numberOfLines={1} style={[styles.title, { color: isLight ? lightColors.text : theme.colors.onSurface }]}>{form.foodName || t("fuel.foodItem", { defaultValue: "Food item" })}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.closeButton, { backgroundColor: isLight ? lightColors.input : theme.glass.backgroundColor, borderColor: isLight ? lightColors.border : theme.glass.borderColor }]}>
              <X color={isLight ? lightColors.text : theme.colors.onSurface} size={20} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <Image source={{ uri: imageUrl }} style={[styles.heroImage, isLight && styles.heroImageLight]} contentFit="cover" />
            {form.nutritionBenefits ? <Text style={[styles.benefit, { color: isLight ? lightColors.muted : theme.colors.onSurfaceVariant }]}>{form.nutritionBenefits}</Text> : null}
            {form.ingredients?.length ? (
              <View style={styles.ingredientWrap}>
                {form.ingredients.slice(0, 8).map((ingredient) => (
                  <View key={ingredient} style={[styles.ingredientPill, { backgroundColor: isLight ? lightColors.tealSoft : theme.colors.surfaceContainerLow, borderColor: isLight ? lightColors.border : theme.colors.outlineVariant }]}>
                    <Text style={[styles.ingredientText, { color: isLight ? lightColors.teal : theme.colors.onSurfaceVariant }]}>{ingredient}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <TextInput placeholder={t("fuel.foodName", { defaultValue: "Food name" })} placeholderTextColor={isLight ? lightColors.muted : theme.colors.onSurfaceVariant} value={form.foodName} onChangeText={(foodName) => onChange({ foodName })} style={[styles.textInput, { color: isLight ? lightColors.text : theme.colors.onSurface, borderColor: isLight ? lightColors.border : theme.colors.outlineVariant, backgroundColor: isLight ? lightColors.input : theme.colors.surfaceContainerLowest }]} />
            <TextInput placeholder={t("fuel.brandOptional", { defaultValue: "Brand optional" })} placeholderTextColor={isLight ? lightColors.muted : theme.colors.onSurfaceVariant} value={form.brand} onChangeText={(brand) => onChange({ brand })} style={[styles.textInput, { color: isLight ? lightColors.text : theme.colors.onSurface, borderColor: isLight ? lightColors.border : theme.colors.outlineVariant, backgroundColor: isLight ? lightColors.input : theme.colors.surfaceContainerLowest }]} />

            <View style={styles.mealPicker}>
              {mealTypes.map((mealType) => (
                <Pressable
                  accessibilityRole="button"
                  key={mealType}
                  onPress={() => onChange({ mealType })}
                  style={({ pressed }) => [
                    styles.mealChip,
                    {
                      borderColor: form.mealType === mealType ? (isLight ? lightColors.primary : theme.colors.primary) : (isLight ? lightColors.border : theme.colors.outlineVariant),
                      backgroundColor: form.mealType === mealType ? (isLight ? lightColors.primarySoft : `${theme.colors.primary}22`) : (isLight ? lightColors.input : theme.colors.surfaceContainerLowest)
                    },
                    pressed && styles.pressed
                  ]}
                >
                  <Text style={[styles.mealChipText, { color: form.mealType === mealType ? (isLight ? lightColors.primary : theme.colors.primary) : (isLight ? lightColors.muted : theme.colors.onSurfaceVariant) }]}>{t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType })}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoColumn}>
              <FormInput tone={tone} label={t("fuel.quantity", { defaultValue: "Quantity" })} value={form.servingQuantity} onChangeText={(servingQuantity) => onChange({ servingQuantity })} />
              <FormInput tone={tone} label={t("fuel.weightG", { defaultValue: "Weight g" })} value={form.servingWeightG} onChangeText={(servingWeightG) => onChange({ servingWeightG })} />
            </View>
            <TextInput placeholder={t("fuel.servingLabelPlaceholder", { defaultValue: "Serving label, e.g. 1 cup" })} placeholderTextColor={isLight ? lightColors.muted : theme.colors.onSurfaceVariant} value={form.servingLabel} onChangeText={(servingLabel) => onChange({ servingLabel })} style={[styles.textInput, { color: isLight ? lightColors.text : theme.colors.onSurface, borderColor: isLight ? lightColors.border : theme.colors.outlineVariant, backgroundColor: isLight ? lightColors.input : theme.colors.surfaceContainerLowest }]} />

            <View style={styles.twoColumn}>
              <FormInput tone={tone} label={t("fuel.calories")} value={form.calories} onChangeText={(calories) => onChange({ calories })} />
              <FormInput tone={tone} label={t("fuel.proteinG", { defaultValue: "Protein g" })} value={form.proteinG} onChangeText={(proteinG) => onChange({ proteinG })} />
              <FormInput tone={tone} label={t("fuel.carbsG", { defaultValue: "Carbs g" })} value={form.carbsG} onChangeText={(carbsG) => onChange({ carbsG })} />
              <FormInput tone={tone} label={t("fuel.fatG", { defaultValue: "Fat g" })} value={form.fatG} onChangeText={(fatG) => onChange({ fatG })} />
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.isFavorite }}
              onPress={() => onChange({ isFavorite: !form.isFavorite })}
              style={({ pressed }) => [
                styles.favoriteToggle,
                {
                  borderColor: form.isFavorite ? theme.colors.tertiary : (isLight ? lightColors.border : theme.colors.outlineVariant),
                  backgroundColor: form.isFavorite ? `${theme.colors.tertiary}22` : (isLight ? lightColors.input : theme.colors.surfaceContainerLowest)
                },
                pressed && styles.pressed
              ]}
            >
              <Heart color={theme.colors.tertiary} fill={form.isFavorite ? theme.colors.tertiary : "transparent"} size={20} />
              <Text style={[styles.favoriteText, { color: form.isFavorite ? theme.colors.tertiary : (isLight ? lightColors.muted : theme.colors.onSurfaceVariant) }]}>{t("modal.saveFavorite")}</Text>
            </Pressable>

            <PrimaryButton disabled={!canSave || saving} onPress={onSave}>
              {saving ? t("common.saving", { defaultValue: "Saving..." }) : mode === "edit" ? t("fuel.updateFood", { defaultValue: "Update Food" }) : t("today.logFood")}
            </PrimaryButton>
            <SecondaryButton disabled={saving} onPress={onClose} style={isLight ? styles.secondaryButtonLight : undefined}>{t("common.cancel")}</SecondaryButton>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function FormInput({ label, value, tone = "default", onChangeText }: { label: string; value: string; tone?: "default" | "light"; onChangeText: (value: string) => void }) {
  const { theme } = useFitAITheme();
  const isLight = tone === "light";

  return (
    <View style={styles.formInputWrap}>
      <Text style={[styles.inputLabel, { color: isLight ? lightColors.muted : theme.colors.onSurfaceVariant }]}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        placeholder="0"
        placeholderTextColor={isLight ? lightColors.muted : theme.colors.onSurfaceVariant}
        value={value}
        onChangeText={(next) => onChangeText(next.replace(/[^0-9.]/g, ""))}
        style={[styles.numberInput, { color: isLight ? lightColors.text : theme.colors.onSurface, borderColor: isLight ? lightColors.border : theme.colors.outlineVariant, backgroundColor: isLight ? lightColors.input : theme.colors.surfaceContainerLowest }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.54)"
  },
  backdropLight: {
    backgroundColor: "rgba(26,26,46,0.24)"
  },
  panel: {
    maxHeight: "92%",
    padding: 18,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    gap: 14
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  heading: {
    flex: 1,
    minWidth: 0
  },
  closeButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  },
  content: {
    gap: 14,
    paddingBottom: 18
  },
  heroImage: {
    width: "100%",
    aspectRatio: 1.7,
    borderRadius: 24,
    backgroundColor: "#172331"
  },
  heroImageLight: {
    backgroundColor: "#F1ECE7"
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  benefit: {
    fontSize: 14,
    lineHeight: 20
  },
  ingredientWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  ingredientPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 999
  },
  ingredientText: {
    fontSize: 11,
    fontWeight: "900",
    textTransform: "capitalize"
  },
  textInput: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 16,
    fontSize: 16,
    lineHeight: 22
  },
  mealPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  mealChip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 999
  },
  mealChipText: {
    fontSize: 13,
    fontWeight: "900"
  },
  twoColumn: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  formInputWrap: {
    flexGrow: 1,
    flexBasis: "47%",
    gap: 5
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  numberInput: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 14,
    fontSize: 16,
    lineHeight: 22
  },
  favoriteToggle: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 16
  },
  favoriteText: {
    fontSize: 14,
    fontWeight: "900"
  },
  secondaryButtonLight: {
    borderColor: lightColors.border,
    backgroundColor: lightColors.input
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }]
  }
});
