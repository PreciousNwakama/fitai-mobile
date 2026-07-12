export const lightColors = {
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
  surfaceVariant: "#d9e3f6",
  glassFill: "rgba(255, 255, 255, 0.72)",
  glassStroke: "rgba(255, 255, 255, 0.86)",
  glow: "rgba(45, 212, 191, 0.34)"
} as const;

export const darkColors = {
  surface: "#101821",
  surfaceDim: "#070b10",
  surfaceBright: "#1b2633",
  surfaceContainerLowest: "#0c1219",
  surfaceContainerLow: "#121b25",
  surfaceContainer: "#172331",
  surfaceContainerHigh: "#203040",
  surfaceContainerHighest: "#2a3b4c",
  onSurface: "#f4f8fb",
  onSurfaceVariant: "#c4d1dc",
  inverseSurface: "#e9f1f7",
  inverseOnSurface: "#121c2a",
  outline: "#8393a1",
  outlineVariant: "#3d4d5b",
  surfaceTint: "#3cddc7",
  primary: "#3cddc7",
  onPrimary: "#00201c",
  primaryContainer: "#006b5f",
  onPrimaryContainer: "#c7fff6",
  inversePrimary: "#006b5f",
  secondary: "#adc6ff",
  onSecondary: "#001a42",
  secondaryContainer: "#0058be",
  onSecondaryContainer: "#fefcff",
  tertiary: "#ffafd3",
  onTertiary: "#3d0026",
  tertiaryContainer: "#a43073",
  onTertiaryContainer: "#ffd8e7",
  error: "#ffb4ab",
  onError: "#690005",
  errorContainer: "#93000a",
  onErrorContainer: "#ffdad6",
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
  background: "#0b1117",
  onBackground: "#f4f8fb",
  surfaceVariant: "#203040",
  glassFill: "rgba(18, 27, 37, 0.68)",
  glassStroke: "rgba(255, 255, 255, 0.13)",
  glow: "rgba(60, 221, 199, 0.28)"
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

export const gradients = {
  primary: ["#2dd4bf", "#006b5f"] as const,
  secondary: ["#adc6ff", "#0058be"] as const,
  vitality: ["#3cddc7", "#2170e4", "#ffafd3"] as const,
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
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 34,
    elevation: 7
  },
  lift3d: {
    shadowColor: lightColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 8
  }
} as const;
