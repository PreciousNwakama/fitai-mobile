import { StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";

type MacroBarProps = {
  label: string;
  current: number;
  goal: number;
  unit: string;
  color?: string;
};

export function MacroBar({ label, current, goal, unit, color = theme.colors.primary }: MacroBarProps) {
  const progress = goal > 0 ? Math.min(current / goal, 1) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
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
    justifyContent: "space-between",
    gap: theme.spacing.xs
  },
  label: {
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
