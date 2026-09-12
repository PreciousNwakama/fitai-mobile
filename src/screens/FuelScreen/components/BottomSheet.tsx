import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DrawerControls } from "../../../components/DrawerControls";
import { colors, styles } from "../styles";

export function BottomSheet({ visible, title, subtitle, icon = "auto-awesome", onClose, children, collapsible = false }: {
  visible: boolean; title: string; subtitle?: string; icon?: keyof typeof MaterialIcons.glyphMap;
  onClose: () => void; children: ReactNode; collapsible?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  useEffect(() => { setExpanded(false); }, [visible, title]);
  const close = () => { Keyboard.dismiss(); onClose(); };
  const availableHeight = Math.max(200, height - insets.top - 12);
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
    <View style={styles.sheetBackdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss drawer" style={StyleSheet.absoluteFill} onPress={close} />
      <KeyboardAvoidingView pointerEvents="box-none" style={styles.sheetKeyboard} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}>
        <View accessibilityViewIsModal style={[styles.sheet, {
          flexShrink: 1, width: "100%", maxWidth: 760, alignSelf: "center", paddingBottom: Math.max(insets.bottom, 12),
          height: collapsible ? availableHeight * (expanded ? 0.96 : 0.8) : undefined,
          maxHeight: availableHeight * 0.96
        }]}>
          <View style={styles.sheetHandle} />
          <View style={[styles.sheetHeader, { gap: 8, flexShrink: 0 }]}>
            <View style={[styles.sheetTitleRow, { minWidth: 0 }]}>
              <View style={styles.sheetIcon}><MaterialIcons name={icon} size={20} color={colors.primary} /></View>
              <View style={[styles.sheetTitleCopy, { minWidth: 0 }]}><Text style={styles.sheetTitle}>{title}</Text>{subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}</View>
            </View>
            <DrawerControls expanded={expanded} onToggle={collapsible ? () => setExpanded((value) => !value) : undefined} onClose={close} />
          </View>
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: Platform.OS === "android" ? Math.max(insets.bottom + 260, 300) : Math.max(insets.bottom + 150, 190) }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  </Modal>;
}
