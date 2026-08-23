import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";
import type { RootStackParamList } from "../../../navigation/types";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

const recommendations = [
  { id: "routine-hiit-burn", title: "HIIT Burn", detail: "Quick sweat · 24 min", motivation: "Build momentum with a focused finish.", image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=720&q=85", accent: colors.orange },
  { id: "routine-push-day", title: "Push Day", detail: "Strength · 45 min", motivation: "A little strength work goes a long way.", image: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=720&q=85", accent: colors.primary },
  { id: "routine-cardio-blast", title: "Cardio Blast", detail: "Beginner friendly · 28 min", motivation: "Raise your heart rate and feel good doing it.", image: "https://images.unsplash.com/photo-1538805060514-97d9cc17730c?w=720&q=85", accent: colors.secondary }
];

export function WorkoutSync() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <View style={styles.workoutSection}>
      <View style={styles.workoutSectionHeader}><View><Text style={styles.sectionHeading}>Workout update</Text><Text style={styles.sectionSubheading}>Recommended for your goal</Text></View><View style={styles.syncPill}><View style={styles.syncDot} /><Text style={styles.syncText}>Synced</Text></View></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.workoutRail}>
        {recommendations.map((workout, index) => <Animated.View key={workout.id} entering={FadeInRight.delay(index * 100)}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${workout.title}`} onPress={() => navigation.navigate("WorkoutDetail", { routineId: workout.id })} style={({ pressed }) => [styles.workoutCard, pressed && { transform: [{ scale: 0.97 }] }]}><View style={styles.workoutMedia}><Image source={{ uri: workout.image }} style={styles.workoutImage} /><View style={styles.workoutMediaShade} /><View style={[styles.workoutPlay, { backgroundColor: workout.accent }]}><MaterialIcons name="play-arrow" size={19} color={colors.white} /></View></View><View style={styles.workoutCopy}><Text style={styles.workoutTitle}>{workout.title}</Text><Text style={styles.workoutDetail}>{workout.detail}</Text><Text style={styles.workoutMotivation}>{workout.motivation}</Text></View></Pressable></Animated.View>)}
      </ScrollView>
    </View>
  );
}
