import { MaterialIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export function StepRing({ current, goal, percentage }: { current: number; goal: number; percentage: number }) {
  return (
    <GlassCard style={styles.ringCard} index={3}>
      <View style={styles.ringGlow} />
      <View style={[styles.ringWrap, { width: 226, height: 226, borderRadius: 113, borderWidth: 13, borderColor: "#7047D7", alignItems: "center", justifyContent: "center" }]}>
        <View style={styles.ringCenter}><Text style={styles.ringValue}>{current.toLocaleString()}</Text><Text style={styles.ringUnit}>steps today</Text><Text style={styles.ringGoal}>of {goal.toLocaleString()} goal</Text></View>
      </View>
      <View style={styles.ringBadge}><MaterialIcons name="directions-walk" size={17} color={colors.secondary} /><Text style={styles.ringBadgeText}>{Math.round(percentage)}% of daily goal</Text></View>
    </GlassCard>
  );
}
