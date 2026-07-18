import type { ReactNode } from "react";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: "default" | "light";
};

export function Card({ children, style, tone = "default" }: CardProps) {
  const { theme: activeTheme } = useFitAITheme();
  const isLight = tone === "light";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: Platform.OS === "web" || isLight ? (isLight ? "rgba(255,255,255,0.72)" : activeTheme.glass.backgroundColor) : "transparent",
          borderColor: isLight ? "rgba(0,0,0,0.06)" : activeTheme.glass.borderColor
        },
        isLight ? styles.lightShadow : activeTheme.shadows.glass,
        style
      ]}
    >
      <BlurView
        pointerEvents="none"
        intensity={isLight ? 24 : activeTheme.glass.blurIntensity}
        tint={isLight ? "light" : activeTheme.glass.tint}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    padding: theme.spacing.md,
    borderRadius: theme.radii.xl,
    borderWidth: 1
  },
  lightShadow: {
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 4
  }
});
