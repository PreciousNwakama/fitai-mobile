import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { useFitAITheme } from "../../theme/ThemeProvider";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type RestTimerProps = {
  remaining: number;
  total: number;
  size?: number;
};

export function RestTimer({ remaining, total, size = 132 }: RestTimerProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const progress = useSharedValue(remaining / Math.max(total, 1));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    progress.value = withTiming(remaining / Math.max(total, 1), { duration: 320 });
  }, [progress, remaining, total]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value)
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="restTimerGradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={theme.colors.primary} />
            <Stop offset="1" stopColor={theme.colors.secondary} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.colors.surfaceContainerHigh} strokeWidth={strokeWidth} fill="transparent" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#restTimerGradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="transparent"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.copy}>
        <Text style={[styles.value, { color: theme.colors.primary }]}>{remaining}</Text>
        <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{t("workouts.restSeconds", { defaultValue: "rest sec" })}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center"
  },
  copy: {
    position: "absolute",
    alignItems: "center"
  },
  value: {
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 38
  },
  label: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  }
});
