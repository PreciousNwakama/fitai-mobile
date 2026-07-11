import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";

type ActionTileProps = {
  icon: LucideIcon;
  label: string;
  color?: string;
  onPress?: () => void;
};

export function ActionTile({ icon: Icon, label, color = theme.colors.primary, onPress }: ActionTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${color}18` }]}>
        <Icon color={color} size={22} strokeWidth={2.2} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest,
    ...theme.shadows.subtle
  },
  iconWrap: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg
  },
  label: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "center"
  },
  pressed: {
    transform: [{ scale: 0.97 }]
  }
});
