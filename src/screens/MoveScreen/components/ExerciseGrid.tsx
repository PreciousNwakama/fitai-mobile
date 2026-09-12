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
      <View style={[styles.exerciseImageWrap, { backgroundColor: "#FFFFFF", height: undefined, aspectRatio: 1 }]}>
        {exercise.image && !failed ? <Image source={{ uri: exercise.image }} contentFit="contain" recyclingKey={exercise.id} onError={() => setFailed(true)} style={[styles.exerciseImage, { backgroundColor: "#FFFFFF" }]} /> : <MaterialIcons name="fitness-center" size={36} color={colors.primary} />}
      </View>
      <View style={styles.exerciseCopy}><Text numberOfLines={2} style={styles.exerciseName}>{exercise.name}</Text><Text numberOfLines={1} style={styles.exerciseMeta}>{exercise.type} {"\u00b7"} {exercise.equipment}</Text>
        <View style={[styles.exerciseFooter, { flexWrap: "wrap" }]}><View style={[styles.levelBadge, exercise.level === "Beginner" ? styles.beginnerBadge : styles.intermediateBadge]}><Text style={styles.levelText}>{exercise.level}</Text></View><Text style={styles.exerciseInfo}>{exercise.workoutType}</Text></View>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`${favorite ? "Unfavorite" : "Favorite"} ${exercise.name}`} accessibilityState={{ selected: favorite, disabled: saving }} disabled={saving} hitSlop={7} onPress={onFavorite} style={({ pressed }) => [styles.favoriteButton, { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: favorite ? "#FECACA" : "#E9E2EE" }, pressed && styles.pressed]}><MaterialIcons name={favorite ? "favorite" : "favorite-border"} size={17} color={favorite ? "#EF4444" : "#817B88"} /></Pressable>
  </View>;
}
