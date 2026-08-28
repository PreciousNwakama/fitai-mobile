import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function WorkoutHero({ workout, onStart }: { workout: { title: string; duration: string; level: string; exercises: number; image: string }; onStart?: () => void }) { return <Animated.View entering={FadeInUp.delay(420).duration(550)}><Pressable accessibilityRole="button" accessibilityLabel={`Start ${workout.title}`} onPress={onStart} style={({ pressed }) => [styles.heroCard, pressed && styles.heroPressed]}><Image source={{ uri: workout.image }} style={styles.heroImage} /><View style={styles.heroOverlay} /><View style={styles.heroContent}><View style={styles.heroBadge}><View style={styles.heroDot} /><Text style={styles.heroBadgeText}>Workout of the Day</Text></View><Text numberOfLines={1} style={styles.heroTitle}>{workout.title}</Text><Text style={styles.heroMeta}>{workout.duration} · {workout.level} · {workout.exercises} exercises</Text><View style={styles.heroButton}><MaterialIcons name="play-arrow" size={18} color={colors.white} /><Text style={styles.heroButtonText}>Start Now</Text></View></View></Pressable></Animated.View>; }

