import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

type ProgressRingProps = {
  progress: number;
  size?: number;
  strokeWidth?: number;
  value: string;
  label: string;
};

export function ProgressRing({
  progress,
  size = 156,
  strokeWidth = 12,
  value,
  label
}: ProgressRingProps) {
  const { theme: activeTheme } = useFitAITheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.min(Math.max(progress, 0), 1);
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={activeTheme.colors.surfaceContainerHigh}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={activeTheme.colors.primary}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.content}>
        <Text style={[styles.value, { color: activeTheme.colors.primary }]}>{value}</Text>
        <Text style={[styles.label, { color: activeTheme.colors.onSurfaceVariant }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center"
  },
  content: {
    position: "absolute",
    alignItems: "center"
  },
  value: {
    color: theme.colors.primary,
    fontSize: 30,
    fontWeight: "800"
  },
  label: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: theme.typography.labelSm.fontWeight,
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  }
});
