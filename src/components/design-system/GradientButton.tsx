import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { scalePress } from "../../utils/animations";

type GradientButtonProps = {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
  variant?: "primary" | "secondary" | "vitality";
  style?: StyleProp<ViewStyle>;
};

export function GradientButton({ children, onPress, disabled, icon: Icon, variant = "primary", style }: GradientButtonProps) {
  const { theme } = useFitAITheme();
  const press = scalePress(0.97);
  const colors = variant === "secondary" ? theme.gradients.secondary : variant === "vitality" ? theme.gradients.vitality : theme.gradients.primary;

  return (
    <Animated.View style={[press.animatedStyle, disabled && styles.disabled, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={() => {
          press.pressIn();
          HapticService.impactLight();
          SoundService.play("tap");
        }}
        onPressOut={press.pressOut}
        onPress={() => {
          HapticService.selection();
          onPress?.();
        }}
      >
        <LinearGradient colors={[...colors]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.button, theme.shadows.lift3d]}>
          {Icon ? <Icon color={theme.colors.onPrimary} size={18} /> : null}
          <Text style={[styles.text, { color: theme.colors.onPrimary }]}>{children}</Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 16
  },
  text: {
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  disabled: {
    opacity: 0.45
  }
});
