import { MaterialIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useEffect, useState } from "react";
import Animated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function BottomSheet({ visible, title, subtitle, icon = "auto-awesome", onClose, children, collapsible = false }: { visible: boolean; title: string; subtitle?: string; icon?: keyof typeof MaterialIcons.glyphMap; onClose: () => void; children: ReactNode; collapsible?: boolean }) {
  const [expanded, setExpanded] = useState(true);
  useEffect(() => { if (visible) setExpanded(true); }, [visible]);
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}><Pressable style={styles.sheetBackdrop} onPress={onClose}><Animated.View entering={SlideInDown.duration(320)} exiting={SlideOutDown.duration(220)} style={[styles.sheet, collapsible && !expanded && { maxHeight: "40%" }]} onStartShouldSetResponder={() => true}><View style={styles.sheetHandle} /><View style={styles.sheetHeader}><View style={styles.sheetTitleRow}><View style={styles.sheetIcon}><MaterialIcons name={icon} size={20} color={colors.primary} /></View><View style={styles.sheetTitleCopy}><Text style={styles.sheetTitle}>{title}</Text>{subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}</View></View><View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>{collapsible ? <Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Collapse drawer" : "Expand drawer"} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}><MaterialIcons name={expanded ? "expand-more" : "expand-less"} size={20} color={colors.textSecondary} /></Pressable> : null}<Pressable accessibilityRole="button" accessibilityLabel="Close drawer" onPress={onClose} style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}><MaterialIcons name="close" size={19} color={colors.textSecondary} /></Pressable></View></View><ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>{children}</ScrollView></Animated.View></Pressable></Modal>;
}
