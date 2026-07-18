// src/theme/lightTheme.js
export const lightTheme = {
  colors: {
    background: "#F8F6F3",
    backgroundSecondary: "#F0EDE8",
    cardBase: "rgba(255,255,255,0.6)",
    cardBorder: "rgba(0,0,0,0.04)",
    textPrimary: "#1A1A2E",
    textSecondary: "rgba(26,26,46,0.6)",
    textMuted: "rgba(26,26,46,0.35)",
    primary: "#7C3AED",
    primaryContainer: "rgba(124,58,237,0.08)",
    secondary: "#006A61",
    tertiary: "#006387",
    success: "#34D399",
    warning: "#FBBF24",
    error: "#F87171"
  },
  typography: {
    heading: {
      fontFamily: "Inter",
      fontWeight: "700",
      color: "#1A1A2E"
    },
    body: {
      fontFamily: "Inter",
      fontWeight: "400",
      color: "#1A1A2E"
    },
    label: {
      fontFamily: "Inter",
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      color: "rgba(26,26,46,0.6)"
    }
  },
  shadows: {
    card: {
      shadowColor: "rgba(0,0,0,0.04)",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
      elevation: 2
    },
    button: {
      shadowColor: "#7C3AED",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 4
    }
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48
  },
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999
  }
};
