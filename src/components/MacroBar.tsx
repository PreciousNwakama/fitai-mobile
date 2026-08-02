import { StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";
import { EducationInfoButton, type EducationTerm } from "./education";

type MacroBarProps = {
  label: string;
  current: number;
  goal: number;
  unit: string;
  color?: string;
  educationTerm?: EducationTerm;
};

export function MacroBar({ label, current, goal, unit, color = theme.colors.primary, educationTerm }: MacroBarProps) {
  const progress = goal > 0 ? Math.min(current / goal, 1) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{label}</Text>
          {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
        </View>
        <Text style={[styles.value, { color }]}>
          {current}
          {unit}/{goal}
          {unit}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: theme.spacing.xs
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.xs
  },
  labelRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  label: {
    flexShrink: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  value: {
    fontSize: 10,
    fontWeight: "800"
  },
  track: {
    height: 7,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainer
  },
  fill: {
    height: "100%",
    borderRadius: theme.radii.full
  }
});
