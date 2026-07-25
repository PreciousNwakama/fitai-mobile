import { LinearGradient } from "expo-linear-gradient";
import { Bot } from "lucide-react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, ViewStyle, type StyleProp } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

const aiOrbSize = 38;
const aiPulseSize = 42;

type FloatingAIChatButtonProps = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function FloatingAIChatButton({ onPress, style }: FloatingAIChatButtonProps) {
  const { t } = useTranslation();
  const { theme } = useFitAITheme();
  const pulse = useSharedValue(0);
  const press = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1600 }), -1, true);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.24, 0]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.65]) }]
  }));
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: withSpring(press.value ? 2 : 0, animationSprings.press) }, { scale: withSpring(press.value ? 0.96 : 1, animationSprings.press) }]
  }));

  return (
    <Animated.View style={[styles.wrap, theme.shadows.lift3d, style]}>
      <Animated.View style={[styles.pulse, { backgroundColor: theme.colors.primary }, pulseStyle]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("chat.coach")}
        onPressIn={() => {
          press.value = 1;
          HapticService.impactLight();
          SoundService.play("open");
        }}
        onPressOut={() => {
          press.value = 0;
        }}
        onPress={onPress}
      >
        <Animated.View style={buttonStyle}>
          <LinearGradient colors={[...theme.gradients.vitality]} style={styles.button}>
            <Bot color={theme.colors.onPrimary} size={17} />
          </LinearGradient>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: aiPulseSize,
    height: aiPulseSize,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: aiPulseSize / 2
  },
  pulse: {
    position: "absolute",
    width: aiPulseSize,
    height: aiPulseSize,
    borderRadius: aiPulseSize / 2
  },
  button: {
    width: aiOrbSize,
    height: aiOrbSize,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: aiOrbSize / 2
  }
});
