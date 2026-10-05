import { useTranslation } from "react-i18next";
import { chatT } from "../../utils/chatLocalization";
import { createContext, useContext, useEffect, useRef, type RefObject } from "react";
import { AccessibilityInfo, findNodeHandle, Keyboard, Modal, Pressable, Text, View, type ModalProps } from "react-native";

// Keep modal controls in their own accessibility tree and focus a named close
// button after the native modal has appeared. Restore the invoking control when
// supplied, on both Android (visible transition) and iOS (native dismissal).
export const ChatReturnFocus = createContext<RefObject<Text | View | null> | undefined>(undefined);

export function ChatModal({ title, returnFocusRef, children, onShow, onDismiss, onRequestClose, ...props }: Omit<ModalProps, "onRequestClose"> & { title: string; returnFocusRef?: RefObject<Text | View | null>; onRequestClose: () => void }) {
  useTranslation();
  const screenFocusRef = useContext(ChatReturnFocus);
  const closeRef = useRef<View>(null);
  const wasVisible = useRef(false);
  const restore = () => {
    const target = (returnFocusRef ?? screenFocusRef)?.current;
    const node = target && findNodeHandle(target);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  };
  useEffect(() => {
    if (wasVisible.current && !props.visible) restore();
    wasVisible.current = Boolean(props.visible);
  }, [props.visible]);
  return <Modal {...props} onRequestClose={onRequestClose} onDismiss={() => { restore(); onDismiss?.(); }} onShow={(event) => {
    Keyboard.dismiss();
    const node = closeRef.current && findNodeHandle(closeRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
    onShow?.(event);
  }}>
    <View style={{ flex: 1 }} accessibilityViewIsModal importantForAccessibility="yes" onAccessibilityEscape={onRequestClose}>
      <View style={{ paddingTop: 48, paddingHorizontal: 16, backgroundColor: "#FFFDF9", flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text accessibilityRole="header" style={{ flex: 1, color: "#171225", fontSize: 18, fontWeight: "700" }}>{title}</Text>
        <Pressable ref={closeRef} accessibilityRole="button" accessibilityLabel={chatT("closeModal", {title})} onPress={onRequestClose} style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#6D35DB" }}>{chatT("close")}</Text></Pressable>
      </View>
      {children}
    </View>
  </Modal>;
}
