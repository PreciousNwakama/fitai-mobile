import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, styles } from "../styles";

const actions = [{ label: "Log Meal", icon: "restaurant" as const, color: colors.primary }, { label: "Scan Food", icon: "qr-code-scanner" as const, color: colors.secondary }, { label: "Add Water", icon: "water-drop" as const, color: "#3B82F6" }];
export function QuickActions({ onLogMeal, onScanFood, onAddWater }: { onLogMeal?: () => void; onScanFood?: () => void; onAddWater?: () => void }) {
  const callbacks = [onLogMeal, onScanFood, onAddWater];
  return <View style={styles.quickActions}>{actions.map((action, index) => <Animated.View key={action.label} entering={FadeInUp.delay(180 + index * 90).duration(400)} style={styles.quickActionWrap}><Pressable accessibilityRole="button" onPress={callbacks[index]} style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}><View style={[styles.quickIcon, { backgroundColor: `${action.color}16` }]}><MaterialIcons name={action.icon} size={21} color={action.color} /></View><Text style={styles.quickLabel}>{action.label}</Text></Pressable></Animated.View>)}</View>;
}

