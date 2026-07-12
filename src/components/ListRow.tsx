import type { LucideIcon } from "lucide-react-native";
import { ChevronRight } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";
import { HapticService } from "../services/HapticService";
import { useFitAITheme } from "../theme/ThemeProvider";

type ListRowProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  value?: string;
  color?: string;
  onPress?: () => void;
};

export function ListRow({
  icon: Icon,
  title,
  subtitle,
  value,
  color,
  onPress
}: ListRowProps) {
  const { theme: activeTheme } = useFitAITheme();
  const rowColor = color ?? activeTheme.colors.primary;

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={() => {
        if (onPress) {
          HapticService.selection();
          onPress();
        }
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${rowColor}22` }]}>
        <Icon color={rowColor} size={20} strokeWidth={2.2} />
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: activeTheme.colors.onSurface }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: activeTheme.colors.onSurfaceVariant }]}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={[styles.value, { color: activeTheme.colors.onSurface }]}>{value}</Text> : null}
      {onPress ? <ChevronRight color={activeTheme.colors.outline} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md
  },
  content: {
    flex: 1
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  value: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  pressed: {
    opacity: 0.75
  }
});
