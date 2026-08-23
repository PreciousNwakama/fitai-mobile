import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { styles } from "../styles";

export function GlassCard({ children, style, index = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; index?: number }) {
  return (
    <Animated.View entering={FadeInUp.delay(index * 100).springify()} style={[styles.glassCard, style]}>
      <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} />
      <View style={local.content}>{children}</View>
    </Animated.View>
  );
}

const local = StyleSheet.create({ content: { flex: 1 } });

