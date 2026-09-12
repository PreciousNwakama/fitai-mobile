import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import { useProfile } from "../../../data/profile";
import type { RootStackParamList } from "../../../navigation/types";
import { exerciseService, type DatasetExercise } from "../../../services/ExerciseService";
import { nextRecommendation, recommendationCandidates } from "../../MoveScreen/recommendExercise";
import { colors, styles } from "../styles";

const MAX_TODAY_RECOMMENDATIONS = 3;

export function WorkoutSync() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile } = useProfile();
  const [recommendations, setRecommendations] = useState<DatasetExercise[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadRecommendations() {
      setLoading(true);
      try {
        const catalog = await exerciseService.getAllExercises(10000);
        const candidates = recommendationCandidates(catalog, profile);
        const selected: DatasetExercise[] = [];

        for (let index = 0; index < MAX_TODAY_RECOMMENDATIONS; index += 1) {
          const next = nextRecommendation(candidates.filter((exercise) => !selected.some((item) => item.id === exercise.id)));
          if (!next) break;
          selected.push(next);
        }

        if (active) {
          setRecommendations(selected);
        }
      } catch {
        if (active) {
          setRecommendations([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRecommendations();

    return () => {
      active = false;
    };
  }, [profile]);

  return (
    <View style={styles.workoutSection}>
      <View style={styles.workoutSectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>Workout update</Text>
          <Text style={styles.sectionSubheading}>Recommended for your goal</Text>
        </View>
        <View style={styles.syncPill}>
          <View style={styles.syncDot} />
          <Text style={styles.syncText}>Synced</Text>
        </View>
      </View>
      {loading ? (
        <View style={styles.workoutEmptyCard}>
          <Text style={styles.workoutDetail}>Finding exercises that match your setup...</Text>
        </View>
      ) : recommendations.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.workoutRail}>
          {recommendations.map((exercise, index) => (
            <Animated.View key={exercise.id} entering={FadeInRight.delay(index * 100)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${exercise.name}`}
                onPress={() => navigation.navigate("ExerciseDetail", { exerciseId: exercise.id })}
                style={({ pressed }) => [styles.workoutCard, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <View style={styles.workoutMedia}>
                  {exercise.imageUrl || exercise.gifUrl ? (
                    <Image source={{ uri: exercise.imageUrl || exercise.gifUrl || "" }} style={styles.workoutImage} resizeMode="contain" />
                  ) : (
                    <View style={styles.workoutImageFallback}>
                      <MaterialIcons name="directions-run" size={34} color={colors.secondary} />
                    </View>
                  )}
                  <View style={styles.workoutMediaShade} />
                  <View style={[styles.workoutPlay, { backgroundColor: index % 2 === 0 ? colors.orange : colors.primary }]}>
                    <MaterialIcons name="play-arrow" size={19} color={colors.white} />
                  </View>
                </View>
                <View style={styles.workoutCopy}>
                  <Text numberOfLines={2} style={styles.workoutTitle}>{exercise.name}</Text>
                  <Text style={styles.workoutDetail}>{formatExerciseDetail(exercise)}</Text>
                  <Text numberOfLines={2} style={styles.workoutMotivation}>{formatExerciseMotivation(exercise)}</Text>
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.workoutEmptyCard}>
          <Text style={styles.workoutDetail}>No exact exercise match yet. Update your workout preferences to refresh this list.</Text>
        </View>
      )}
    </View>
  );
}

function formatExerciseDetail(exercise: DatasetExercise) {
  const level = exercise.difficulty === "intermediate" ? "Intermediate" : exercise.difficulty === "advanced" ? "Advanced" : "Beginner";
  const target = exercise.target || exercise.bodyPart || exercise.category || "full body";
  return `${level} - ${target}`;
}

function formatExerciseMotivation(exercise: DatasetExercise) {
  const location = exercise.workoutType === "gym" ? "Gym" : exercise.workoutType === "studio" ? "Studio" : "Home";
  const equipment = exercise.equipment && !/^(none|null)$/i.test(exercise.equipment) ? exercise.equipment : "body weight";
  return `${location} exercise - ${equipment}`;
}
