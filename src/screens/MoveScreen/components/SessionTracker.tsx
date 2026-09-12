import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Check } from "lucide-react-native";
import { colors } from "../styles";

export function SessionTracker({ completed, sets, rest, paused, seconds, reps, level, started }: {
  completed: number; sets: number; rest: number; paused: boolean; seconds: number; reps: number; level: string; started: boolean;
}) {
  const complete = completed >= sets;
  const remaining = complete ? 0 : rest > 0 ? Math.ceil(rest) : 60;
  const circumference = 2 * Math.PI * 54;
  return <View style={s.container}>
    <View style={s.card} accessibilityRole="progressbar" accessibilityLabel="Sets completed" accessibilityValue={{ min: 0, max: sets, now: completed }}>
      <View style={s.row}><Text style={s.eyebrow}>PROGRESS</Text><Text style={s.progress}>{completed}/{sets} sets completed</Text></View>
      <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, completed / sets * 100)}%` }]} /></View>
    </View>
    <View style={s.panels}>
      <View style={[s.card, s.panel]}>
        <View style={s.ring} accessible accessibilityLabel={complete ? "All sets complete" : `${remaining} seconds rest, ${paused ? "paused" : rest > 0 ? "resting" : "ready"}`}>
          <Svg width={132} height={132} viewBox="0 0 132 132"><Circle cx={66} cy={66} r={54} stroke="#EEE7FF" strokeWidth={9} fill="none" /><Circle cx={66} cy={66} r={54} stroke={colors.primary} strokeWidth={9} fill="none" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={circumference * (1 - remaining / 60)} strokeLinecap="round" rotation={-90} origin="66,66" /></Svg>
          <View style={s.ringCopy}><Text style={s.time}>{remaining}</Text><Text style={s.ringLabel}>REST SEC</Text></View>
        </View>
        <Text style={s.status}>{complete ? "COMPLETE" : paused ? "PAUSED" : rest > 0 ? "RESTING" : "READY"}</Text>
      </View>
      <View style={[s.card, s.panel]}>
        <View style={s.circles}>{Array.from({ length: sets }, (_, index) => {
          const done = index < completed;
          const current = !complete && index === completed;
          return <View key={index} accessible accessibilityLabel={`Set ${index + 1} ${done ? "completed" : current && started ? "in progress" : "not started"}`} style={[s.circle, current && started && s.current, done && s.done]}>{done ? <Check size={18} color="#FFFFFF" /> : <Text style={[s.circleNumber, current && { color: colors.primary }]}>{index + 1}</Text>}</View>;
        })}</View>
        <Text style={s.setLabel}>{complete ? "All sets complete" : `Set ${completed + 1} ${!started ? "ready" : paused ? "paused" : rest > 0 ? "up next" : "in progress"}`}</Text>
        <Text style={s.hint}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} active time</Text>
      </View>
    </View>
    <View style={[s.card, s.stats]}>{[["SETS", String(sets)], ["REPS", String(reps)], ["REST", "60s"], ["LEVEL", level]].map(([name, value]) => <View key={name} style={s.stat}><Text style={s.eyebrow}>{name}</Text><Text style={s.statValue}>{value}</Text></View>)}</View>
  </View>;
}
const s = StyleSheet.create({
  container: { gap: 14 }, card: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 16, gap: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }, eyebrow: { color: colors.muted, fontFamily: "BeVietnamProBold", fontSize: 10 }, progress: { color: colors.primary, fontFamily: "ManropeBold", fontSize: 13 },
  track: { height: 6, borderRadius: 3, backgroundColor: "#EEE7FF", overflow: "hidden" }, fill: { height: "100%", backgroundColor: colors.primary },
  panels: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, panel: { flex: 1, minWidth: 150, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", minHeight: 196 },
  ring: { width: 132, height: 132 }, ringCopy: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center", alignItems: "center" }, time: { fontFamily: "ManropeExtraBold", fontSize: 33, color: colors.primary }, ringLabel: { fontFamily: "BeVietnamProBold", color: colors.textSecondary, fontSize: 10 }, status: { fontFamily: "BeVietnamProBold", color: colors.muted, fontSize: 11 },
  circles: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 7 }, circle: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: "#D8D2E0", backgroundColor: "#F6F2FA", alignItems: "center", justifyContent: "center" }, current: { borderColor: colors.primary, borderWidth: 2 }, done: { backgroundColor: colors.primary, borderColor: colors.primary }, circleNumber: { fontFamily: "ManropeBold", fontSize: 12, color: colors.muted }, setLabel: { fontFamily: "ManropeBold", fontSize: 14, color: colors.textPrimary, textAlign: "center" }, hint: { fontFamily: "BeVietnamPro", fontSize: 11, color: colors.muted },
  stats: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", gap: 14 }, stat: { alignItems: "center", gap: 6 }, statValue: { fontFamily: "ManropeBold", fontSize: 16, color: colors.textPrimary }
});
