import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { useSharedValue, withSpring } from "react-native-reanimated";

import { darkTheme, lightTheme, type ActiveFitAITheme, type FitAIThemeMode } from ".";
import { animationSprings } from "../utils/animations";

type ThemeContextValue = {
  theme: ActiveFitAITheme;
  preference: FitAIThemeMode;
  isDark: boolean;
  transitionProgress: ReturnType<typeof useSharedValue<number>>;
  setThemePreference: (mode: FitAIThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
const preferenceKey = "fitai:theme:preference:v2";

export function FitAIThemeProvider({ children }: { children: ReactNode }) {
  const colorScheme = useColorScheme();
  const [preference, setPreference] = useState<FitAIThemeMode>("light");
  const transitionProgress = useSharedValue(0);

  useEffect(() => {
    let active = true;

    void AsyncStorage.getItem(preferenceKey).then((storedPreference) => {
      if (!active) {
        return;
      }

      if (storedPreference === "light" || storedPreference === "dark" || storedPreference === "system") {
        setPreference(storedPreference);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const resolvedMode = preference === "system" ? colorScheme ?? "light" : preference;
  const theme = resolvedMode === "dark" ? darkTheme : lightTheme;

  useEffect(() => {
    transitionProgress.value = 0;
    transitionProgress.value = withSpring(1, animationSprings.themeCrossFade);
  }, [resolvedMode, transitionProgress]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preference,
      isDark: resolvedMode === "dark",
      transitionProgress,
      setThemePreference: async (mode) => {
        setPreference(mode);
        await AsyncStorage.setItem(preferenceKey, mode);
      },
      toggleTheme: async () => {
        const nextMode = resolvedMode === "dark" ? "light" : "dark";
        setPreference(nextMode);
        await AsyncStorage.setItem(preferenceKey, nextMode);
      }
    }),
    [preference, resolvedMode, theme, transitionProgress]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useFitAITheme() {
  const value = useContext(ThemeContext);

  if (!value) {
    throw new Error("useFitAITheme must be used inside FitAIThemeProvider");
  }

  return value;
}
