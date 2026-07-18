export const lightTheme: {
  colors: {
    background: string;
    backgroundSecondary: string;
    cardBase: string;
    cardBorder: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    primary: string;
    primaryContainer: string;
    secondary: string;
    tertiary: string;
    success: string;
    warning: string;
    error: string;
  };
  typography: {
    heading: Record<string, string | number>;
    body: Record<string, string | number>;
    label: Record<string, string | number>;
  };
  shadows: {
    card: Record<string, unknown>;
    button: Record<string, unknown>;
  };
  spacing: Record<"xs" | "sm" | "md" | "lg" | "xl" | "xxl", number>;
  borderRadius: Record<"sm" | "md" | "lg" | "xl" | "full", number>;
};
