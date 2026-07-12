import { BlurView } from "expo-blur";
import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";

import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

type GlassInputProps = TextInputProps & {
  label?: string;
};

export function GlassInput({ label, style, onFocus, onBlur, ...props }: GlassInputProps) {
  const { theme } = useFitAITheme();
  const [focused, setFocused] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({
    borderColor: focused ? theme.colors.primary : theme.glass.borderColor,
    shadowOpacity: withSpring(focused ? 0.22 : 0.04, animationSprings.gentle),
    transform: [{ scale: withSpring(focused ? 1.01 : 1, animationSprings.gentle) }]
  }));

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          backgroundColor: Platform.OS === "web" ? theme.glass.backgroundColor : "transparent",
          shadowColor: theme.colors.primary
        },
        animatedStyle
      ]}
    >
      <BlurView intensity={theme.glass.blurIntensity} tint={theme.glass.tint} style={StyleSheet.absoluteFill} />
      <View style={styles.content}>
        {label ? <Text style={[styles.label, { color: focused ? theme.colors.primary : theme.colors.onSurfaceVariant }]}>{label}</Text> : null}
        <TextInput
          {...props}
          placeholderTextColor={theme.colors.onSurfaceVariant}
          style={[styles.input, { color: theme.colors.onSurface }, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 18,
    elevation: 3
  },
  content: {
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  label: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  input: {
    minHeight: 36,
    fontSize: 16,
    lineHeight: 22
  }
});
