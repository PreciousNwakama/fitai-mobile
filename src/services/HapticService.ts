import * as Haptics from "expo-haptics";

type HapticKind = "selection" | "impactLight" | "impactMedium" | "success" | "warning" | "error";

export const HapticService = {
  trigger(kind: HapticKind = "selection") {
    void triggerExpoHaptic(kind);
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

async function triggerExpoHaptic(kind: HapticKind) {
  try {
    switch (kind) {
      case "impactLight":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case "impactMedium":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case "success":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case "warning":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case "error":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      default:
        await Haptics.selectionAsync();
        break;
    }
  } catch {
    // Haptics are best-effort and may be unavailable on a browser or simulator.
  }
}
