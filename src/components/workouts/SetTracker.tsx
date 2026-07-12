import { Check } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from "react-native-reanimated";
import { useEffect } from "react";

import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";

type SetTrackerProps = {
  total: number;
  completed: number;
};

export function SetTracker({ total, completed }: SetTrackerProps) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }).map((_, index) => (
        <SetDot key={index} active={index < completed} />
      ))}
    </View>
  );
}

function SetDot({ active }: { active: boolean }) {
  const { theme } = useFitAITheme();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (active) {
      pulse.value = withSequence(withSpring(1.24, animationSprings.tabBounce), withSpring(1, animationSprings.press));
    }
  }, [active, pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }]
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: active ? theme.colors.primary : theme.colors.surfaceContainerLow,
          borderColor: active ? theme.colors.primary : theme.colors.outlineVariant
        },
        animatedStyle
      ]}
    >
      {active ? <Check color={theme.colors.onPrimary} size={13} strokeWidth={3} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  dot: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  }
});
