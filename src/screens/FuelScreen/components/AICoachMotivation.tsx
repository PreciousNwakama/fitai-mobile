import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export function AICoachMotivation({ message, onPress }: { message: string; onPress?: () => void }) {
  return <Animated.View entering={FadeInUp.delay(700).duration(500)}><GlassCard style={styles.aiCard}><View style={styles.aiIcon}><MaterialIcons name="auto-awesome" size={21} color={colors.white} /></View><View style={styles.aiCopy}><Text style={styles.aiTitle}>Daily Fuel Insight</Text><Text style={styles.aiMessage}>{message}</Text><Pressable accessibilityRole="button" accessibilityLabel="View fuel guidance" onPress={onPress} style={({ pressed }) => [styles.aiAction, pressed && styles.pressed]}><Text style={styles.aiActionText}>View guidance</Text><MaterialIcons name="arrow-forward" size={15} color={colors.primary} /></Pressable></View></GlassCard></Animated.View>;
}
