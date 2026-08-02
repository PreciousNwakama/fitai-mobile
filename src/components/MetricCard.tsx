import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";
import { Card } from "./Card";
import { EducationInfoButton, type EducationTerm } from "./education";

type MetricCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
  educationTerm?: EducationTerm;
};

export function MetricCard({ icon: Icon, label, value, unit, color = theme.colors.primary, style, educationTerm }: MetricCardProps) {
  const { theme: activeTheme } = useFitAITheme();

  return (
    <Card style={[styles.card, style]}>
      <View style={styles.labelRow}>
        <View style={[styles.iconWrap, { backgroundColor: `${color}22` }]}>
          <Icon color={color} size={18} strokeWidth={2.2} />
        </View>
        <Text style={[styles.label, { color: activeTheme.colors.onSurfaceVariant }]}>{label}</Text>
        {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
      </View>
      <Text style={[styles.value, { color: activeTheme.colors.onSurface }]}>
        {value}
        {unit ? <Text style={[styles.unit, { color: activeTheme.colors.onSurfaceVariant }]}> {unit}</Text> : null}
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
    flexWrap: "wrap",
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
    flexShrink: 1,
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
