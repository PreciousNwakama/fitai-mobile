import { AccessibilityInfo, type View, type Text } from "react-native";
import type { RefObject } from "react";

export async function focusChatControl(ref?: RefObject<View | Text | null>) {
  try {
    if (!await AccessibilityInfo.isScreenReaderEnabled() || !ref?.current) return;
    AccessibilityInfo.sendAccessibilityEvent(ref.current as unknown as Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0], "focus");
  } catch { /* A missing/unmounted native accessibility target must not crash a drawer. */ }
}
