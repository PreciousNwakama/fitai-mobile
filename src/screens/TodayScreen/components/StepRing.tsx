import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { runOnJS, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function StepRing({ current, goal, percentage }: { current: number; goal: number; percentage: number }) {
  const size = 226;
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(percentage / 100, 1);
  const animatedProgress = useSharedValue(0);
  const counter = useSharedValue(0);
  const glow = useSharedValue(1);
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, { duration: 1200 });
    counter.value = withTiming(current, { duration: 800 });
    glow.value = withRepeat(withSequence(withTiming(1.08, { duration: 1000 }), withTiming(1, { duration: 1000 })), -1, false);
  }, [animatedProgress, counter, current, glow, progress]);

  useAnimatedReaction(() => Math.round(counter.value), (value, previous) => {
    if (value !== previous) runOnJS(setDisplayed)(value);
  }, []);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - animatedProgress.value) }));
  const glowStyle = useAnimatedStyle(() => ({ transform: [{ scale: glow.value }], opacity: 0.7 + (glow.value - 1) * 2 }));

  return (
    <GlassCard style={styles.ringCard} index={3}>
      <Animated.View style={[styles.ringGlow, glowStyle]} />
      <View style={styles.ringWrap}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="fitaiStepGradient" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#4338CA" />
              <Stop offset="1" stopColor="#A855F7" />
            </LinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#E7E0EA" strokeWidth={strokeWidth} fill="transparent" />
          <AnimatedCircle cx={size / 2} cy={size / 2} r={radius} stroke="url(#fitaiStepGradient)" strokeWidth={strokeWidth} fill="transparent" strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} animatedProps={ringProps} rotation="-90" origin={`${size / 2}, ${size / 2}`} />
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={styles.ringValue}>{displayed.toLocaleString()}</Text>
          <Text style={styles.ringUnit}>steps today</Text>
          <Text style={styles.ringGoal}>of {goal.toLocaleString()} goal</Text>
        </View>
      </View>
      <View style={styles.ringBadge}><MaterialIcons name="directions-walk" size={17} color={colors.secondary} /><Text style={styles.ringBadgeText}>{Math.round(percentage)}% of daily goal</Text></View>
    </GlassCard>
  );
}
