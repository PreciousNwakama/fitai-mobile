import type { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import {
  Pressable,
  StyleSheet,
  Text,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle
} from "react-native";

import { theme } from "../theme";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { useFitAITheme } from "../theme/ThemeProvider";

type ButtonProps = {
  children: ReactNode;
  onPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ children, onPress, disabled, style }: ButtonProps) {
  const { theme: activeTheme } = useFitAITheme();
  const textChild = typeof children === "string" || typeof children === "number";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={(event) => {
        HapticService.selection();
        SoundService.play("tap");
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        activeTheme.shadows.lift3d,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style
      ]}
    >
      <LinearGradient colors={[...activeTheme.gradients.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {textChild ? <Text style={[styles.primaryText, { color: activeTheme.colors.onPrimary }]}>{children}</Text> : children}
    </Pressable>
  );
}

export function SecondaryButton({ children, onPress, disabled, style }: ButtonProps) {
  const { theme: activeTheme } = useFitAITheme();
  const textChild = typeof children === "string" || typeof children === "number";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={(event) => {
        HapticService.selection();
        SoundService.play("tap");
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: activeTheme.glass.backgroundColor,
          borderColor: activeTheme.glass.borderColor
        },
        styles.secondary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style
      ]}
    >
      {textChild ? <Text style={[styles.secondaryText, { color: activeTheme.colors.primary }]}>{children}</Text> : children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden",
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.lg
  },
  secondary: {
    borderWidth: 1.5
  },
  disabled: {
    opacity: 0.45
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  },
  primaryText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  secondaryText: {
    color: theme.colors.secondary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
