import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type AnimatedProgressRingProps = {
  progress: number;
  value: string;
  label: string;
  size?: number;
  strokeWidth?: number;
  gradientColors?: readonly [string, string];
  trackColor?: string;
  valueColor?: string;
  labelColor?: string;
};

export function AnimatedProgressRing({
  progress,
  value,
  label,
  size = 150,
  strokeWidth = 12,
  gradientColors,
  trackColor,
  valueColor,
  labelColor
}: AnimatedProgressRingProps) {
  const { theme } = useFitAITheme();
  const animatedProgress = useSharedValue(0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringGradient = gradientColors ?? [theme.colors.primaryContainer, theme.colors.secondaryContainer];

  useEffect(() => {
    animatedProgress.value = withSpring(Math.min(Math.max(progress, 0), 1), animationSprings.gentle);
  }, [animatedProgress, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value)
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="fitaiRingGradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={ringGradient[0]} />
            <Stop offset="1" stopColor={ringGradient[1]} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? theme.colors.surfaceContainerHigh}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#fitaiRingGradient)"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.content}>
        <Text style={[theme.typography.numberMedium, styles.value, { color: valueColor ?? ringGradient[0] }]}>{value}</Text>
        <Text style={[theme.typography.labelCapsSm, styles.label, { color: labelColor ?? theme.colors.onSurfaceVariant }]}>{label}</Text>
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
    fontWeight: "800"
  },
  label: {
    fontWeight: "700",
    textTransform: "uppercase"
  }
});
