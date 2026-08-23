import { Pressable, Text, TextInput, View } from "react-native";
import { useState } from "react";
import { styles } from "../styles";
import { GlassCard } from "./GlassCard";

export function ManualFallback({ connected, onSave }: { connected: boolean; onSave?: (steps: number) => void }) {
  const [value, setValue] = useState("");
  const canSave = value.length > 0 && Number(value) >= 0;
  return (
    <GlassCard style={styles.manualCard} index={11}>
      <Text style={styles.overline}>Step counter</Text>
      <View style={styles.connectionRow}><View style={[styles.statusDot, !connected && styles.disconnectedDot]} /><Text style={styles.connectionText}>{connected ? "Phone counter connected" : "Phone counter disconnected"}</Text></View>
      {!connected ? <>
        <Text style={[styles.connectionText, { marginTop: 12 }]}>Add today&apos;s steps manually to keep your progress up to date.</Text>
        <View style={styles.manualRow}><TextInput accessibilityLabel="Manual steps" keyboardType="number-pad" value={value} onChangeText={(text) => setValue(text.replace(/[^0-9]/g, ""))} placeholder="Steps" placeholderTextColor="#9B94A3" style={styles.manualInput} /><Pressable disabled={!canSave} onPress={() => { if (canSave) { onSave?.(Number(value)); setValue(""); } }} style={({ pressed }) => [styles.manualButton, !canSave && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.95 }] }]}><Text style={styles.manualButtonText}>Save</Text></Pressable></View>
      </> : null}
    </GlassCard>
  );
}

