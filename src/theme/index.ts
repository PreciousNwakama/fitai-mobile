import { darkColors, gradients, lightColors, radii, shadows, spacing, typography } from "./tokens";

export const colors = lightColors;

export const lightTheme = {
  mode: "light",
  colors: lightColors,
  spacing,
  radii,
  typography,
  shadows,
  gradients,
  glass: {
    blurIntensity: 34,
    tint: "light" as const,
    backgroundColor: lightColors.glassFill,
    borderColor: lightColors.glassStroke
  }
} as const;

export const darkTheme = {
  mode: "dark",
  colors: darkColors,
  spacing,
  radii,
  typography,
  shadows,
  gradients,
  glass: {
    blurIntensity: 42,
    tint: "dark" as const,
    backgroundColor: darkColors.glassFill,
    borderColor: darkColors.glassStroke
  }
} as const;

export const theme = {
  colors: lightColors,
  spacing,
  radii,
  typography,
  shadows,
  gradients,
  glass: lightTheme.glass
} as const;

export type FitAITheme = typeof theme;
export type FitAIThemeMode = "light" | "dark" | "system";
export type ActiveFitAITheme = typeof lightTheme | typeof darkTheme;
export { darkColors, gradients, lightColors, radii, shadows, spacing, typography };
