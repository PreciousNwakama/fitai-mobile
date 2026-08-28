import { MaterialIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function BottomSheet({ visible, title, subtitle, icon = "auto-awesome", onClose, children }: { visible: boolean; title: string; subtitle?: string; icon?: keyof typeof MaterialIcons.glyphMap; onClose: () => void; children: ReactNode }) {
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}><Pressable style={styles.sheetBackdrop} onPress={onClose}><Animated.View entering={SlideInDown.duration(320)} exiting={SlideOutDown.duration(220)} style={styles.sheet} onStartShouldSetResponder={() => true}><View style={styles.sheetHandle} /><View style={styles.sheetHeader}><View style={styles.sheetTitleRow}><View style={styles.sheetIcon}><MaterialIcons name={icon} size={20} color={colors.primary} /></View><View style={styles.sheetTitleCopy}><Text style={styles.sheetTitle}>{title}</Text>{subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}</View></View><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={({ pressed }) => [styles.sheetClose, pressed && styles.pressed]}><MaterialIcons name="close" size={19} color={colors.textSecondary} /></Pressable></View>{children}</Animated.View></Pressable></Modal>;
}
