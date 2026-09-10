import { Dimensions } from "react-native";

const { height: screenHeight, width: screenWidth } = Dimensions.get("window");
const fontScale = Math.min(screenWidth, screenHeight) / 375;

function getFontSize(size: number) {
  const scaled = size * fontScale;
  return Math.min(Math.max(scaled, size * 0.9), size * 1.1);
}

export const lightColors = {
  surface: "#F5F0EB",
  surfaceDim: "#d0dbed",
  surfaceBright: "#F5F0EB",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#EEE7FF",
  surfaceContainer: "#e6eeff",
  surfaceContainerHigh: "#dee9fc",
  surfaceContainerHighest: "#d9e3f6",
  onSurface: "#1A1A2E",
  onSurfaceVariant: "#494454",
  inverseSurface: "#27313f",
  inverseOnSurface: "#eaf1ff",
  outline: "#6b7a76",
  outlineVariant: "#bacac5",
  surfaceTint: "#6B38D4",
  primary: "#6B38D4",
  onPrimary: "#ffffff",
  primaryContainer: "#2dd4bf",
  onPrimaryContainer: "#00574d",
  inversePrimary: "#3cddc7",
  secondary: "#0058be",
  onSecondary: "#ffffff",
  secondaryContainer: "#2170e4",
  onSecondaryContainer: "#fefcff",
  tertiary: "#a43073",
  onTertiary: "#ffffff",
  tertiaryContainer: "#ffa2ce",
  onTertiaryContainer: "#8d1c60",
  error: "#ba1a1a",
  onError: "#ffffff",
  errorContainer: "#ffdad6",
  onErrorContainer: "#93000a",
  primaryFixed: "#62fae3",
  primaryFixedDim: "#3cddc7",
  onPrimaryFixed: "#00201c",
  onPrimaryFixedVariant: "#005047",
  secondaryFixed: "#d8e2ff",
  secondaryFixedDim: "#adc6ff",
  onSecondaryFixed: "#001a42",
  onSecondaryFixedVariant: "#004395",
  tertiaryFixed: "#ffd8e7",
  tertiaryFixedDim: "#ffafd3",
  onTertiaryFixed: "#3d0026",
  onTertiaryFixedVariant: "#85145a",
  background: "#F5F0EB",
  onBackground: "#1A1A2E",
  surfaceVariant: "#d9e3f6",
  glassFill: "rgba(255, 255, 255, 0.72)",
  glassStroke: "rgba(255, 255, 255, 0.86)",
  glow: "rgba(45, 212, 191, 0.34)"
} as const;

export const darkColors = {
  surface: "#14121b",
  surfaceDim: "#14121b",
  surfaceBright: "#3b3842",
  surfaceContainerLowest: "#0f0d16",
  surfaceContainerLow: "#1d1a24",
  surfaceContainer: "#211e28",
  surfaceContainerHigh: "#2b2832",
  surfaceContainerHighest: "#36333d",
  onSurface: "#e7e0ee",
  onSurfaceVariant: "#cbc3d7",
  inverseSurface: "#e7e0ee",
  inverseOnSurface: "#322f39",
  outline: "#948ea1",
  outlineVariant: "#494455",
  surfaceTint: "#cebdff",
  primary: "#cebdff",
  onPrimary: "#380094",
  primaryContainer: "#6c3ce1",
  onPrimaryContainer: "#e2d6ff",
  inversePrimary: "#6a39de",
  secondary: "#ffb3b0",
  onSecondary: "#68000f",
  secondaryContainer: "#901822",
  onSecondaryContainer: "#ff9e9b",
  tertiary: "#47d6ff",
  onTertiary: "#003543",
  tertiaryContainer: "#006a82",
  onTertiaryContainer: "#a4e6ff",
  error: "#ffb4ab",
  onError: "#690005",
  errorContainer: "#93000a",
  onErrorContainer: "#ffdad6",
  primaryFixed: "#e8ddff",
  primaryFixedDim: "#cebdff",
  onPrimaryFixed: "#21005e",
  onPrimaryFixedVariant: "#5110c6",
  secondaryFixed: "#ffdad8",
  secondaryFixedDim: "#ffb3b0",
  onSecondaryFixed: "#410006",
  onSecondaryFixedVariant: "#8c1520",
  tertiaryFixed: "#b6ebff",
  tertiaryFixedDim: "#47d6ff",
  onTertiaryFixed: "#001f28",
  onTertiaryFixedVariant: "#004e60",
  background: "#0a0a1a",
  onBackground: "#e7e0ee",
  surfaceVariant: "#36333d",
  glassFill: "rgba(255, 255, 255, 0.06)",
  glassStroke: "rgba(255, 255, 255, 0.12)",
  glow: "rgba(108, 60, 225, 0.4)"
} as const;

export const spacing = {
  unit: 4,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 40,
  containerPadding: 20,
  stackGap: 12
} as const;

export const radii = {
  sm: 4,
  default: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  full: 9999
} as const;

export const typography = {
  displayLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(40),
    fontWeight: "800" as const,
    lineHeight: getFontSize(48),
    letterSpacing: 0
  },
  displayMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(32),
    fontWeight: "700" as const,
    lineHeight: getFontSize(40),
    letterSpacing: 0
  },
  displaySm: {
    fontFamily: "Inter",
    fontSize: getFontSize(28),
    fontWeight: "700" as const,
    lineHeight: getFontSize(34),
    letterSpacing: 0
  },
  headlineLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(24),
    fontWeight: "700" as const,
    lineHeight: getFontSize(32),
    letterSpacing: 0
  },
  headlineLgMobile: {
    fontFamily: "Inter",
    fontSize: getFontSize(24),
    fontWeight: "700" as const,
    lineHeight: getFontSize(32),
    letterSpacing: 0
  },
  headlineMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(20),
    fontWeight: "600" as const,
    lineHeight: getFontSize(28),
    letterSpacing: 0
  },
  headlineSm: {
    fontFamily: "Inter",
    fontSize: getFontSize(18),
    fontWeight: "600" as const,
    lineHeight: getFontSize(24),
    letterSpacing: 0
  },
  bodyLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(16),
    fontWeight: "400" as const,
    lineHeight: getFontSize(24),
    letterSpacing: 0
  },
  bodyMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(14),
    fontWeight: "400" as const,
    lineHeight: getFontSize(20),
    letterSpacing: 0
  },
  bodySm: {
    fontFamily: "Inter",
    fontSize: getFontSize(12),
    fontWeight: "400" as const,
    lineHeight: getFontSize(16),
    letterSpacing: 0
  },
  labelMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(12),
    fontWeight: "500" as const,
    lineHeight: getFontSize(16),
    letterSpacing: 0
  },
  labelSm: {
    fontFamily: "Inter",
    fontSize: getFontSize(11),
    fontWeight: "600" as const,
    lineHeight: getFontSize(14),
    letterSpacing: 0.5
  },
  labelCaps: {
    fontFamily: "Inter",
    fontSize: getFontSize(11),
    fontWeight: "600" as const,
    lineHeight: getFontSize(14),
    letterSpacing: 0.5,
    textTransform: "uppercase" as const
  },
  labelCapsSm: {
    fontFamily: "Inter",
    fontSize: getFontSize(10),
    fontWeight: "600" as const,
    lineHeight: getFontSize(12),
    letterSpacing: 0.5,
    textTransform: "uppercase" as const
  },
  numberLarge: {
    fontFamily: "Inter",
    fontSize: getFontSize(36),
    fontWeight: "800" as const,
    lineHeight: getFontSize(44),
    letterSpacing: 0
  },
  numberMedium: {
    fontFamily: "Inter",
    fontSize: getFontSize(28),
    fontWeight: "700" as const,
    lineHeight: getFontSize(36),
    letterSpacing: 0
  }
} as const;

export const gradients = {
  primary: ["#8f5cff", "#6c3ce1"] as const,
  secondary: ["#ffb3b0", "#901822"] as const,
  vitality: ["#6c3ce1", "#cebdff", "#47d6ff"] as const,
  highlight: ["rgba(255, 255, 255, 0.92)", "rgba(255, 255, 255, 0.28)"] as const,
  darkHighlight: ["rgba(255, 255, 255, 0.16)", "rgba(255, 255, 255, 0.04)"] as const
} as const;

export const shadows = {
  ambient: {
    shadowColor: lightColors.primary,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.08,
    shadowRadius: 40,
    elevation: 4
  },
  subtle: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2
  },
  glass: {
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 40,
    elevation: 7
  },
  lift3d: {
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.26,
    shadowRadius: 28,
    elevation: 8
  }
} as const;
