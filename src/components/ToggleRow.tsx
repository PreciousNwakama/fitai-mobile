import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, Switch, Text, View } from "react-native";

import { theme } from "../theme";

type ToggleRowProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange?: (value: boolean) => void;
};

export function ToggleRow({ icon: Icon, title, subtitle, value, onValueChange }: ToggleRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Icon color={theme.colors.onSurfaceVariant} size={20} strokeWidth={2.2} />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.colors.surfaceVariant, true: theme.colors.primaryFixedDim }}
        thumbColor={theme.colors.surfaceContainerLowest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceContainerLow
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
  }
});
