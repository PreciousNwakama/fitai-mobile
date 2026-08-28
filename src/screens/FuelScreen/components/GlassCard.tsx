import { BlurView } from "expo-blur";
import { StyleProp, View, ViewStyle } from "react-native";
import type { ReactNode } from "react";
import { styles } from "../styles";

export function GlassCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.glassCard, style]}><BlurView intensity={10} tint="light" style={styles.blurFill} /><View style={styles.glassContent}>{children}</View></View>;
}
