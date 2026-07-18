import { Pressable, StyleSheet } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { theme } from "../theme";
import { HapticService } from "../services/HapticService";
import { useFitAITheme } from "../theme/ThemeProvider";

type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  color?: string;
  tone?: "default" | "light";
};

export function IconButton({ icon: Icon, label, onPress, color, tone = "default" }: IconButtonProps) {
  const { theme: activeTheme } = useFitAITheme();
  const isLight = tone === "light";
  const iconColor = color ?? activeTheme.colors.onSurface;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => {
        HapticService.selection();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: isLight ? "rgba(255,255,255,0.64)" : activeTheme.glass.backgroundColor,
          borderColor: isLight ? "rgba(0,0,0,0.06)" : activeTheme.glass.borderColor
        },
        activeTheme.shadows.subtle,
        pressed && styles.pressed
      ]}
    >
      <Icon color={iconColor} size={22} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }]
  }
});
