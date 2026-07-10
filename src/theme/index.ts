export const colors = {
  surface: "#f8f9ff",
  surfaceDim: "#d0dbed",
  surfaceBright: "#f8f9ff",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#eff4ff",
  surfaceContainer: "#e6eeff",
  surfaceContainerHigh: "#dee9fc",
  surfaceContainerHighest: "#d9e3f6",
  onSurface: "#121c2a",
  onSurfaceVariant: "#3c4a46",
  inverseSurface: "#27313f",
  inverseOnSurface: "#eaf1ff",
  outline: "#6b7a76",
  outlineVariant: "#bacac5",
  surfaceTint: "#006b5f",
  primary: "#006b5f",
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
  background: "#f8f9ff",
  onBackground: "#121c2a",
  surfaceVariant: "#d9e3f6"
} as const;

export const spacing = {
  unit: 4,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  containerPadding: 20,
  stackGap: 12
} as const;

export const radii = {
  sm: 4,
  default: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999
} as const;

export const typography = {
  displayLg: {
    fontFamily: "Inter",
    fontSize: 40,
    fontWeight: "700" as const,
    lineHeight: 48
  },
  headlineLg: {
    fontFamily: "Inter",
    fontSize: 32,
    fontWeight: "600" as const,
    lineHeight: 40
  },
  headlineLgMobile: {
    fontFamily: "Inter",
    fontSize: 28,
    fontWeight: "600" as const,
    lineHeight: 36
  },
  headlineMd: {
    fontFamily: "Inter",
    fontSize: 24,
    fontWeight: "600" as const,
    lineHeight: 32
  },
  bodyLg: {
    fontFamily: "Inter",
    fontSize: 18,
    fontWeight: "400" as const,
    lineHeight: 28
  },
  bodyMd: {
    fontFamily: "Inter",
    fontSize: 16,
    fontWeight: "400" as const,
    lineHeight: 24
  },
  labelMd: {
    fontFamily: "Inter",
    fontSize: 14,
    fontWeight: "500" as const,
    lineHeight: 20
  },
  labelSm: {
    fontFamily: "Inter",
    fontSize: 12,
    fontWeight: "600" as const,
    lineHeight: 16
  }
} as const;

export const shadows = {
  ambient: {
    shadowColor: colors.primary,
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
  }
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  typography,
  shadows
} as const;

export type FitAITheme = typeof theme;
