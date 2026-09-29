import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export type WeightData = { current: number; goal: number; weeksLeft: number; streak: number; habitDays: boolean[] };

export function WeightCard({ weight, onSave }: { weight: WeightData; onSave?: (weightKg: number) => Promise<void> | void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(weight.current));
  const [displayWeight, setDisplayWeight] = useState(weight.current);

  useEffect(() => {
    setDisplayWeight(weight.current);
    setValue(String(weight.current));
    setEditing(false);
  }, [weight.current]);

  const saveWeight = async () => {
    const next = Number(value.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(next) || next <= 0) return;
    const rounded = Number(next.toFixed(1));
    try {
      await onSave?.(rounded);
      setDisplayWeight(rounded);
      setValue(String(rounded));
      setEditing(false);
    } catch {
      // Keep the editor open so the user can retry after a network failure.
    }
  };

  return (
    <GlassCard style={styles.weightCard} index={2}>
      <Animated.View entering={FadeInUp.delay(220)}>
        <View style={styles.weightTop}>
          <View>
            <Text style={styles.overline}>Current weight</Text>
            {editing ? <View style={styles.weightEditRow}><TextInput autoFocus value={value} onChangeText={setValue} keyboardType="decimal-pad" maxLength={6} scrollEnabled={false} selectTextOnFocus style={styles.weightInput} /><Text style={styles.weightUnit}>kg</Text><Pressable accessibilityRole="button" accessibilityLabel="Save weight" onPress={saveWeight} style={({ pressed }) => [styles.weightSave, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name="check" size={16} color={colors.white} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Cancel weight edit" onPress={() => { setValue(String(displayWeight)); setEditing(false); }} style={({ pressed }) => [styles.weightCancel, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name="close" size={16} color={colors.textSecondary} /></Pressable></View> : <View style={styles.weightValueRow}><Text style={styles.weightValue}>{displayWeight} <Text style={styles.weightUnit}>kg</Text></Text><Pressable accessibilityRole="button" accessibilityLabel="Edit current weight" onPress={() => setEditing(true)} style={({ pressed }) => [styles.weightEditButton, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name="edit" size={15} color={colors.primary} /></Pressable></View>}
            <Text style={styles.targetCopy}>Goal {weight.goal} kg · {weight.weeksLeft} weeks left</Text>
          </View>
          <View style={styles.streak}>
            <Text style={styles.overline}>Streak</Text>
            <Text style={styles.streakValue}>{weight.streak > 0 ? `${weight.streak} days` : "Start today"}</Text>
            {weight.streak === 0 ? <Text style={styles.streakHint}>Build consistency</Text> : null}
          </View>
        </View>
        <View style={styles.habitRow}>
          {weight.habitDays.map((done, index) => (
            <View key={index} style={styles.habitItem}>
              <View style={[styles.habitCircle, done && styles.habitCircleDone]}>{done ? <MaterialIcons name="check" size={15} color={colors.white} /> : null}</View>
              <Text style={styles.habitDay}>{["M", "T", "W", "T", "F", "S", "S"][index]}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </GlassCard>
  );
}
