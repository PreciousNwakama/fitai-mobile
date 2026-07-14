import { Dimensions } from "react-native";

const { height, width } = Dimensions.get("window");
const scale = Math.min(width, height) / 375;

const getFontSize = (size) => {
  const scaled = size * scale;
  return Math.min(Math.max(scaled, size * 0.9), size * 1.1);
};

export const typography = {
  displayLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(40),
    fontWeight: "800",
    lineHeight: getFontSize(48),
    letterSpacing: 0
  },
  displayMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(32),
    fontWeight: "700",
    lineHeight: getFontSize(40),
    letterSpacing: 0
  },
  displaySm: {
    fontFamily: "Inter",
    fontSize: getFontSize(28),
    fontWeight: "700",
    lineHeight: getFontSize(34),
    letterSpacing: 0
  },
  headlineLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(24),
    fontWeight: "700",
    lineHeight: getFontSize(32),
    letterSpacing: 0
  },
  headlineMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(20),
    fontWeight: "600",
    lineHeight: getFontSize(28),
    letterSpacing: 0
  },
  headlineSm: {
    fontFamily: "Inter",
    fontSize: getFontSize(18),
    fontWeight: "600",
    lineHeight: getFontSize(24),
    letterSpacing: 0
  },
  bodyLg: {
    fontFamily: "Inter",
    fontSize: getFontSize(16),
    fontWeight: "400",
    lineHeight: getFontSize(24),
    letterSpacing: 0
  },
  bodyMd: {
    fontFamily: "Inter",
    fontSize: getFontSize(14),
    fontWeight: "400",
    lineHeight: getFontSize(20),
    letterSpacing: 0
  },
  bodySm: {
    fontFamily: "Inter",
    fontSize: getFontSize(12),
    fontWeight: "400",
    lineHeight: getFontSize(16),
    letterSpacing: 0
  },
  labelCaps: {
    fontFamily: "Inter",
    fontSize: getFontSize(11),
    fontWeight: "600",
    lineHeight: getFontSize(14),
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  labelCapsSm: {
    fontFamily: "Inter",
    fontSize: getFontSize(10),
    fontWeight: "600",
    lineHeight: getFontSize(12),
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  numberLarge: {
    fontFamily: "Inter",
    fontSize: getFontSize(36),
    fontWeight: "800",
    lineHeight: getFontSize(44),
    letterSpacing: 0
  },
  numberMedium: {
    fontFamily: "Inter",
    fontSize: getFontSize(28),
    fontWeight: "700",
    lineHeight: getFontSize(36),
    letterSpacing: 0
  }
};
