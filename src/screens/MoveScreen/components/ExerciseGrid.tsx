import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { MoveExercise } from "../hooks/useMoveData";
import { colors, styles } from "../styles";

export function ExerciseCard({ exercise, onPress, favorite, saving, onFavorite }: {
  exercise: MoveExercise; onPress: () => void; favorite: boolean; saving: boolean; onFavorite: () => void;
}) {
  const [failed, setFailed] = useState(false);
  return <View style={styles.exerciseCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${exercise.name}`} onPress={onPress} style={({ pressed }) => [pressed && styles.exercisePressed]}>
      <View style={[styles.exerciseImageWrap, { backgroundColor: "#FFFFFF", height: 150, alignItems: "center", justifyContent: "center" }]}>
        {exercise.image && !failed ? <Image source={{ uri: exercise.image }} contentFit="contain" recyclingKey={exercise.id} onError={() => setFailed(true)} style={styles.exerciseImage} /> : <MaterialIcons name="fitness-center" size={36} color={colors.primary} />}
      </View>
      <View style={styles.exerciseCopy}><Text style={styles.exerciseName}>{exercise.name}</Text><Text style={styles.exerciseMeta}>{exercise.type} ? {exercise.equipment}</Text>
        <View style={[styles.exerciseFooter, { flexWrap: "wrap" }]}><View style={[styles.levelBadge, exercise.level === "Beginner" ? styles.beginnerBadge : styles.intermediateBadge]}><Text style={styles.levelText}>{exercise.level}</Text></View><MaterialIcons name="arrow-forward" size={18} color={colors.primary} /></View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`${favorite ? "Unfavorite" : "Favorite"} ${exercise.name}`} accessibilityState={{ selected: favorite, disabled: saving }} disabled={saving} onPress={onFavorite} style={({ pressed }) => [styles.favoriteButton, { width: 44, height: 44, borderRadius: 22 }, pressed && styles.pressed]}><MaterialIcons name={favorite ? "favorite" : "favorite-border"} size={22} color={colors.white} /></Pressable>
  </View>;
}
