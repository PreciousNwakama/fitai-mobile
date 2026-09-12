import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../FuelScreen/components/BottomSheet";
import { colors } from "../styles";

export function ExerciseFilters({ visible, location, level, onLocation, onLevel, onClose, onReset, count }: {
  visible: boolean; location: string; level: string; count: number;
  onLocation: (value: string) => void; onLevel: (value: string) => void; onClose: () => void; onReset: () => void;
}) {
  return <BottomSheet visible={visible} title="Filter exercises" subtitle="Find the right movement for you" icon="filter-list" onClose={onClose}>
    <Choices title="Workout location" values={["All", "Home", "Gym", "Studio"]} value={location} onChange={onLocation} />
    <Choices title="Level" values={["All", "Beginner", "Intermediate", "Advanced"]} value={level} onChange={onLevel} />
    <Pressable accessibilityRole="button" onPress={onClose} style={s.apply}><Text style={s.applyText}>Show {count.toLocaleString()} exercises</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={onReset} style={s.reset}><Text style={s.resetText}>Reset filters</Text></Pressable>
  </BottomSheet>;
}
function Choices({ title, values, value, onChange }: { title: string; values: string[]; value: string; onChange: (v: string) => void }) {
  return <View style={s.group}><Text style={s.title}>{title}</Text><View style={s.row}>{values.map((item) => <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: item === value }} onPress={() => onChange(item)} style={[s.chip, item === value && s.active]}><Text style={[s.label, item === value && s.selected]}>{item}</Text></Pressable>)}</View></View>;
}
const s = StyleSheet.create({
  group: { marginBottom: 24 }, title: { fontFamily: "ManropeBold", fontSize: 16, color: colors.textPrimary, marginBottom: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, chip: { minHeight: 44, padding: 12, borderRadius: 14, backgroundColor: "#F0E9FF" },
  active: { backgroundColor: colors.primary }, label: { fontFamily: "BeVietnamProBold", color: colors.primary }, selected: { color: "#FFFFFF" },
  apply: { backgroundColor: colors.primary, borderRadius: 18, padding: 18, alignItems: "center" }, applyText: { color: "#FFFFFF", fontFamily: "ManropeBold", fontSize: 16 },
  reset: { minHeight: 48, alignItems: "center", justifyContent: "center" }, resetText: { color: colors.primary, fontFamily: "ManropeBold" }
});
