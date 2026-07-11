import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { theme } from "../theme";
import { Card } from "./Card";

type MetricCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function MetricCard({ icon: Icon, label, value, unit, color = theme.colors.primary, style }: MetricCardProps) {
  return (
    <Card style={[styles.card, style]}>
      <View style={styles.labelRow}>
        <View style={[styles.iconWrap, { backgroundColor: `${color}14` }]}>
          <Icon color={color} size={18} strokeWidth={2.2} />
        </View>
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value}>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: theme.spacing.sm
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  iconWrap: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md
  },
  label: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: theme.typography.labelSm.fontWeight,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  value: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  unit: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: theme.typography.bodyMd.fontWeight
  }
});
