import { Platform } from "react-native";

declare const require: (moduleName: string) => unknown;

type HapticKind = "selection" | "impactLight" | "impactMedium" | "success" | "warning" | "error";

type HapticFeedbackModule = {
  trigger?: (method: string, options?: Record<string, boolean>) => void;
};

const hapticMap: Record<HapticKind, string> = {
  selection: "selection",
  impactLight: "impactLight",
  impactMedium: "impactMedium",
  success: "notificationSuccess",
  warning: "notificationWarning",
  error: "notificationError"
};

export const HapticService = {
  trigger(kind: HapticKind = "selection") {
    if (Platform.OS === "web") {
      return;
    }

    const haptic = getHapticModule();
    haptic?.trigger?.(hapticMap[kind], {
      enableVibrateFallback: true,
      ignoreAndroidSystemSettings: false
    });
  },
  selection() {
    HapticService.trigger("selection");
  },
  impactLight() {
    HapticService.trigger("impactLight");
  },
  impactMedium() {
    HapticService.trigger("impactMedium");
  },
  success() {
    HapticService.trigger("success");
  },
  warning() {
    HapticService.trigger("warning");
  },
  error() {
    HapticService.trigger("error");
  }
};

function getHapticModule() {
  try {
    const module = require("react-native-haptic-feedback") as { default?: HapticFeedbackModule; trigger?: HapticFeedbackModule["trigger"] };
    return module.default ?? module;
  } catch {
    return undefined;
  }
}
