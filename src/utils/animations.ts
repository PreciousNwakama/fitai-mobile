import type { ViewStyle } from "react-native";
import {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type WithSpringConfig
} from "react-native-reanimated";

export const animationSprings = {
  gentle: {
    damping: 18,
    stiffness: 160,
    mass: 0.8
  },
  press: {
    damping: 14,
    stiffness: 260,
    mass: 0.7
  },
  tabBounce: {
    damping: 10,
    stiffness: 320,
    mass: 0.65
  },
  themeCrossFade: {
    damping: 20,
    stiffness: 130,
    mass: 0.9
  }
} satisfies Record<string, WithSpringConfig>;

export function fadeIn(delay = 0) {
  "worklet";
  return {
    opacity: withDelay(delay, withTiming(1, { duration: 240 }))
  };
}

export function slideUp(delay = 0, distance = 18) {
  "worklet";
  return {
    opacity: withDelay(delay, withTiming(1, { duration: 260 })),
    transform: [
      {
        translateY: withDelay(delay, withSpring(0, animationSprings.gentle))
      }
    ],
    initialValues: {
      opacity: 0,
      transform: [{ translateY: distance }]
    }
  };
}

export function scalePress(scale = 0.96) {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle<ViewStyle>(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scale]) }]
  }));

  return {
    pressed,
    animatedStyle,
    pressIn: () => {
      pressed.value = withSpring(1, animationSprings.press);
    },
    pressOut: () => {
      pressed.value = withSpring(0, animationSprings.press);
    }
  };
}

export function stagger(index: number, baseDelay = 70) {
  return index * baseDelay;
}

export function pulse(sharedValue: { value: number }) {
  sharedValue.value = withSequence(
    withSpring(1, animationSprings.gentle),
    withSpring(0, animationSprings.gentle)
  );
}
