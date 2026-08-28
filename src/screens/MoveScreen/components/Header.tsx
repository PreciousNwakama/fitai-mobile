import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function Header({ onNotifications }: { onNotifications?: () => void }) {
  return <Animated.View entering={FadeInDown.duration(450)} style={styles.header}><View style={styles.brandRow}><LinearGradient colors={[colors.primary, "#9B6BFF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}><MaterialIcons name="fitness-center" size={20} color={colors.white} /></LinearGradient><View><Text style={styles.headerTitle}>Move</Text><Text style={styles.headerSubtitle}>Train with purpose, recover with intention</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={onNotifications} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}><MaterialIcons name="notifications-none" size={22} color={colors.textPrimary} /></Pressable></Animated.View>;
}

