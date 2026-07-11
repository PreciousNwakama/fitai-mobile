import { Pressable, StyleSheet } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { theme } from "../theme";

type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  color?: string;
};

export function IconButton({ icon: Icon, label, onPress, color = theme.colors.onSurface }: IconButtonProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon color={color} size={22} strokeWidth={2.2} />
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
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }]
  }
});
