import { Image } from "expo-image";
import type { MoveExercise } from "../hooks/useMoveData";
import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function WorkoutHero({ workout, onStart }: { workout: MoveExercise; onStart?: () => void }) { return <Animated.View entering={FadeInUp.delay(420).duration(550)}><Pressable accessibilityRole="button" accessibilityLabel={`Start ${workout.name}`} onPress={onStart} style={({ pressed }) => [styles.heroCard, pressed && styles.heroPressed]}><Image source={{ uri: workout.image }} style={styles.heroImage} /><View style={styles.heroOverlay} /><View style={styles.heroContent}><View style={styles.heroBadge}><View style={styles.heroDot} /><Text style={styles.heroBadgeText}>Recommended for you</Text></View><Text numberOfLines={1} style={styles.heroTitle}>{workout.name}</Text><Text style={styles.heroMeta}>{workout.type} · {workout.level} · {workout.equipment}</Text><View style={styles.heroButton}><MaterialIcons name="play-arrow" size={18} color={colors.white} /><Text style={styles.heroButtonText}>Start Now</Text></View></View></Pressable></Animated.View>; }

