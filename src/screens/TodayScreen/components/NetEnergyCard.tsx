import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

type Term = "Net Energy" | "Consumed" | "Burned" | "Deficit" | "Surplus" | "Balanced";
const definitions: Record<Term, string> = {
  "Net Energy": "The balance between calories consumed and calories burned through activity.",
  Consumed: "Calories from food and drinks logged today.",
  Burned: "Calories used by movement and exercise today.",
  Deficit: "You burned more calories than you consumed.",
  Surplus: "You consumed more calories than you burned.",
  Balanced: "Your consumed and burned calories are currently even."
};

function EnergyBar({ label, value, max, color, onInfo }: { label: string; value: number; max: number; color: string; onInfo: () => void }) {
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = withTiming(Math.min(value / max, 1), { duration: 800 }); }, [max, progress, value]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View style={styles.energyBarRow}>
      <View style={styles.energyBarLabel}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={styles.energyLabel}>{label}</Text><InfoButton onPress={onInfo} /></View><Text style={styles.energyAmount}>{value.toLocaleString()} kcal</Text></View>
      <View style={styles.energyTrack}><Animated.View style={[styles.energyFill, { backgroundColor: color }, fillStyle]} /></View>
    </View>
  );
}

function InfoButton({ onPress }: { onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="More information" onPress={onPress} style={({ pressed }) => [styles.infoButton, pressed && { transform: [{ scale: 0.95 }] }]}><Text style={styles.infoText}>i</Text></Pressable>;
}

export function NetEnergyCard({ netEnergy }: { netEnergy: { consumed: number; burned: number; netEnergy: number; status: "surplus" | "deficit" | "balanced" } }) {
  const [activeTerm, setActiveTerm] = useState<Term | null>(null);
  const statusTerm: Term = netEnergy.status === "surplus" ? "Surplus" : netEnergy.status === "deficit" ? "Deficit" : "Balanced";
  const max = Math.max(netEnergy.consumed, netEnergy.burned);
  return (
    <>
      <GlassCard style={styles.energyCard} index={7}>
        <View style={styles.energyHeader}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={styles.sectionHeading}>Net energy</Text><InfoButton onPress={() => setActiveTerm("Net Energy")} /></View>
          <View style={styles.energyStatus}><View style={styles.statusPill}><Text style={styles.statusText}>{statusTerm}</Text></View><InfoButton onPress={() => setActiveTerm(statusTerm)} /></View>
        </View>
        <EnergyBar label="Consumed" value={netEnergy.consumed} max={max} color={colors.primary} onInfo={() => setActiveTerm("Consumed")} />
        <EnergyBar label="Burned" value={netEnergy.burned} max={max} color={colors.secondary} onInfo={() => setActiveTerm("Burned")} />
        <View style={styles.energySummary}><View><Text style={styles.energyNetLabel}>Net energy</Text><Text style={styles.energyNetValue}>{netEnergy.netEnergy.toLocaleString()} kcal</Text></View><MaterialIcons name="trending-up" size={25} color={colors.warning} /></View>
      </GlassCard>
      <Modal visible={Boolean(activeTerm)} transparent animationType="fade" onRequestClose={() => setActiveTerm(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setActiveTerm(null)}><Pressable style={styles.popover} onPress={(event) => event.stopPropagation()}><Text style={styles.popoverTitle}>{activeTerm}</Text><Text style={styles.popoverText}>{activeTerm ? definitions[activeTerm] : ""}</Text></Pressable></Pressable>
      </Modal>
    </>
  );
}

