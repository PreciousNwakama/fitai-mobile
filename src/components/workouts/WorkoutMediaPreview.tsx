import { LinearGradient } from "expo-linear-gradient";
import { Dumbbell } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useEffect } from "react";

import { useFitAITheme } from "../../theme/ThemeProvider";

type WorkoutMediaPreviewProps = {
  title: string;
  label?: string;
  compact?: boolean;
};

export function WorkoutMediaPreview({ title, label = "Form preview", compact }: WorkoutMediaPreviewProps) {
  const { theme } = useFitAITheme();
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(withTiming(1, { duration: 1800 }), -1, true);
  }, [shimmer]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: 0.28 + shimmer.value * 0.34,
    transform: [{ translateX: -24 + shimmer.value * 48 }]
  }));

  return (
    <View style={[styles.container, compact && styles.compact, { backgroundColor: theme.colors.surfaceContainerLowest, borderColor: theme.glass.borderColor }]}>
      <LinearGradient colors={["rgba(108,60,225,0.72)", "rgba(10,10,26,0.45)", "rgba(71,214,255,0.40)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.gridOverlay} />
      <Animated.View style={[styles.shimmer, shimmerStyle]} />
      <View style={[styles.iconWrap, { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor }]}>
        <Dumbbell color={theme.colors.onSurface} size={compact ? 24 : 34} strokeWidth={2.3} />
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
        <Text numberOfLines={2} style={[styles.title, compact && styles.compactTitle, { color: theme.colors.onSurface }]}>{title}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 168,
    overflow: "hidden",
    justifyContent: "space-between",
    padding: 18,
    borderWidth: 1,
    borderRadius: 24
  },
  compact: {
    minHeight: 116,
    borderRadius: 18,
    padding: 14
  },
  shimmer: {
    position: "absolute",
    top: -20,
    bottom: -20,
    width: 86,
    backgroundColor: "rgba(255,255,255,0.36)",
    transform: [{ rotate: "18deg" }]
  },
  gridOverlay: {
    position: "absolute",
    inset: 0,
    opacity: 0.22,
    backgroundColor: "rgba(0,0,0,0.16)"
  },
  iconWrap: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  },
  copy: {
    gap: 2
  },
  label: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  compactTitle: {
    fontSize: 17,
    lineHeight: 22
  }
});
