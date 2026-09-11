import { Maximize2, Minimize2, X } from "lucide-react-native";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle, type PressableStateCallbackType } from "react-native";
import { useTranslation } from "react-i18next";

type ControlProps = { onPress: () => void; accessibilityLabel?: string; color?: string; disabled?: boolean; style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>) };

export function DrawerResizeButton({ expanded, onPress, accessibilityLabel, color = "#64748B", style, disabled }: ControlProps & { expanded: boolean }) {
  const { t } = useTranslation();
  const Icon = expanded ? Minimize2 : Maximize2;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? t(expanded ? "common.collapse" : "common.expand", { defaultValue: expanded ? "Collapse drawer" : "Expand drawer" })}
    accessibilityState={{ expanded, disabled }} disabled={disabled} onPress={onPress} style={(state) => [styles.button, typeof style === "function" ? style(state) : style, styles.touchTarget, state.pressed && styles.pressed]}>
    <Icon color={color} size={20} />
  </Pressable>;
}

export function DrawerCloseButton({ onPress, accessibilityLabel, color = "#64748B", style, disabled }: ControlProps) {
  const { t } = useTranslation();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? t("common.close", { defaultValue: "Close drawer" })}
    disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={(state) => [styles.button, typeof style === "function" ? style(state) : style, styles.touchTarget, state.pressed && styles.pressed]}><X color={color} size={19} /></Pressable>;
}

export function DrawerControls({ expanded, onToggle, onClose }: { expanded?: boolean; onToggle?: () => void; onClose: () => void }) {
  return <View style={styles.row}>{onToggle ? <DrawerResizeButton expanded={Boolean(expanded)} onPress={onToggle} /> : null}<DrawerCloseButton onPress={onClose} /></View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 },
  button: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(100,116,139,0.08)", flexShrink: 0 },
  touchTarget: { minWidth: 44, minHeight: 44 },
  pressed: { opacity: 0.65 }
});
