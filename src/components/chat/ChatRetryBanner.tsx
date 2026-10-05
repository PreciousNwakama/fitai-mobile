import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";

import { chatT, type ChatCopyKey } from "../../utils/chatLocalization";

export function ChatRetryBanner({ message, busy = false, onRetry }: { message: ChatCopyKey; busy?: boolean; onRetry: () => void }) {
  const { i18n } = useTranslation();
  useEffect(() => { AccessibilityInfo.announceForAccessibility(chatT(message)); }, [message, i18n.language]);
  return <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: "#FFF7E8", borderRadius: 16 }}>
    <Text style={{ flex: 1, color: "#7C4A03", fontSize: 12 }}>{chatT(message)}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={chatT("retryChat")} accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={onRetry} style={{ minHeight: 48, minWidth: 48, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#6D35DB", borderRadius: 12 }}><Text style={{ color: "#fff", fontWeight: "700" }}>{chatT("retry")}</Text></Pressable>
  </View>;
}
