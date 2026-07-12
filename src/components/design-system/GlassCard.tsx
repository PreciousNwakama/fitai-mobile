import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";

import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

type GlassCardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  elevated?: boolean;
};

export function GlassCard({ children, style, intensity, elevated = true }: GlassCardProps) {
  const { theme } = useFitAITheme();
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withSpring(1, animationSprings.themeCrossFade),
    transform: [{ perspective: 900 }, { rotateX: "0deg" }, { translateY: elevated ? -1 : 0 }]
  }));

  const cardStyle = [
    styles.card,
    {
      borderColor: theme.glass.borderColor,
      backgroundColor: Platform.OS === "web" ? theme.glass.backgroundColor : "transparent"
    },
    elevated && theme.shadows.glass,
    style
  ];

  return (
    <Animated.View style={[cardStyle, animatedStyle]}>
      <BlurView intensity={intensity ?? theme.glass.blurIntensity} tint={theme.glass.tint} style={StyleSheet.absoluteFill} />
      <View style={styles.content}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: 24
  },
  content: {
    padding: 18
  }
});
