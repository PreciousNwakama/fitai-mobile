import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInUp, useSharedValue, withTiming, useAnimatedReaction, runOnJS } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

function CountValue({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const progress = useSharedValue(0);
  const [shown, setShown] = useState(0);
  useEffect(() => { progress.value = withTiming(value, { duration: 800 }); }, [progress, value]);
  useAnimatedReaction(() => progress.value, (next, previous) => { if (next !== previous) runOnJS(setShown)(Number(next.toFixed(decimals))); }, [decimals]);
  return <>{shown.toFixed(decimals)}</>;
}

export function QuickMetrics({ metrics }: { metrics: { calories: number; distance: number; activeMinutes: number } }) {
  const items = [
    { label: "Calories", value: metrics.calories, unit: "kcal", icon: "local-fire-department", color: colors.orange, bg: "#FFF0E8" },
    { label: "Distance", value: metrics.distance, unit: "km", icon: "near-me", color: "#148B82", bg: "#E4F5F2", decimals: 1 },
    { label: "Active", value: metrics.activeMinutes, unit: "min", icon: "timer", color: colors.primary, bg: "#EFE8FF" }
  ] as const;
  return (
    <View style={styles.metricsRow}>
      {items.map((item, index) => (
        <GlassCard key={item.label} style={styles.metricCard} index={4 + index}>
          <Animated.View entering={FadeInUp.delay((4 + index) * 100)}>
            <View style={[styles.metricIcon, { backgroundColor: item.bg }]}><MaterialIcons name={item.icon as never} size={18} color={item.color} /></View>
            <Text style={styles.metricLabel}>{item.label}</Text>
            <Text style={styles.metricValue}><CountValue value={item.value} decimals={"decimals" in item ? item.decimals : 0} /> <Text style={styles.metricUnit}>{item.unit}</Text></Text>
          </Animated.View>
        </GlassCard>
      ))}
    </View>
  );
}

