import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { HapticService } from "../../services/HapticService";
import { getGoalLabel, type WorkoutGoal } from "../../services/WorkoutService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

export type WorkoutFilter = WorkoutGoal | "all" | "quick";

const filters: Array<{ id: WorkoutFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "lose_fat", label: getGoalLabel("lose_fat") },
  { id: "build_muscle", label: getGoalLabel("build_muscle") },
  { id: "improve_endurance", label: "Endurance" },
  { id: "quick", label: "Quick" }
];

type CategoryFiltersProps = {
  selected: WorkoutFilter;
  onSelect: (filter: WorkoutFilter) => void;
};

export function CategoryFilters({ selected, onSelect }: CategoryFiltersProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {filters.map((filter) => (
        <FilterPill
          key={filter.id}
          label={filter.label}
          selected={selected === filter.id}
          onPress={() => {
            HapticService.selection();
            onSelect(filter.id);
          }}
        />
      ))}
    </ScrollView>
  );
}

function FilterPill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { theme } = useFitAITheme();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(selected ? 1.04 : 1, animationSprings.tabBounce) }]
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: selected ? theme.colors.primary : theme.glass.backgroundColor,
            borderColor: selected ? theme.colors.primary : theme.glass.borderColor
          },
          pressed && styles.pressed
        ]}
      >
        {selected ? <LinearGradient colors={[...theme.gradients.primary]} style={StyleSheet.absoluteFill} /> : null}
        <Text style={[styles.text, { color: selected ? "#ffffff" : theme.colors.onSurface }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: 10,
    paddingRight: 20
  },
  pill: {
    minHeight: 42,
    overflow: "hidden",
    justifyContent: "center",
    paddingHorizontal: 18,
    borderWidth: 1,
    borderRadius: 999
  },
  text: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  }
});
