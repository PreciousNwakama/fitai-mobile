import type { ReactNode } from "react";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, style }: CardProps) {
  const { theme: activeTheme } = useFitAITheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: Platform.OS === "web" ? activeTheme.glass.backgroundColor : "transparent",
          borderColor: activeTheme.glass.borderColor
        },
        activeTheme.shadows.glass,
        style
      ]}
    >
      <BlurView
        pointerEvents="none"
        intensity={activeTheme.glass.blurIntensity}
        tint={activeTheme.glass.tint}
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
  }
});
