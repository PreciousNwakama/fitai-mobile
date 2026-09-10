import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";
import type { MoveExercise } from "../hooks/useMoveData";
import { colors, styles } from "../styles";

export function WorkoutHero({ workout, onStart }: { workout: MoveExercise; onStart: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${workout.name}`} onPress={onStart} style={({ pressed }) => [styles.heroCard, { height: undefined, minHeight: 240, backgroundColor: colors.primary }, pressed && styles.heroPressed]}>
    <View style={{ padding: 20, gap: 12 }}><View style={styles.heroBadge}><View style={styles.heroDot} /><Text style={styles.heroBadgeText}>Exercise of the day</Text></View>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><View style={{ flex: 1 }}><Text style={styles.heroTitle}>{workout.name}</Text><Text style={styles.heroMeta}>{workout.level} ? {workout.equipment}</Text></View>{workout.image ? <Image source={{ uri: workout.image }} contentFit="contain" style={{ width: 90, height: 90, borderRadius: 18, backgroundColor: "#FFFFFF" }} /> : null}</View>
      <View style={[styles.heroButton, { minHeight: 44, backgroundColor: "rgba(255,255,255,0.18)" }]}><MaterialIcons name="play-arrow" size={20} color={colors.white} /><Text style={styles.heroButtonText}>View exercise</Text></View>
    </View>
  </Pressable>;
}
