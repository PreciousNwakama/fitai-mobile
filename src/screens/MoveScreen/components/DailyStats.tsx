import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInUp, runOnJS, useAnimatedReaction, useSharedValue, withTiming } from "react-native-reanimated";
import { colors, styles } from "../styles";

function Counter({ value }: { value: number }) { const progress = useSharedValue(0); const [shown, setShown] = useState(0); useEffect(() => { progress.value = withTiming(value, { duration: 850 }); }, [progress, value]); useAnimatedReaction(() => Math.round(progress.value), (next, previous) => { if (next !== previous) runOnJS(setShown)(next); }, []); return <Text style={styles.statValue}>{shown.toLocaleString()}</Text>; }
export function DailyStats({ stats }: { stats: { calories: number; activeMinutes: number; exercises: number } }) { const items = [{ label: "Calories", icon: "local-fire-department" as const, value: stats.calories, color: colors.orange }, { label: "Min Active", icon: "bolt" as const, value: stats.activeMinutes, color: colors.warning }, { label: "Exercises", icon: "directions-run" as const, value: stats.exercises, color: colors.secondary }]; return <View style={styles.statsRow}>{items.map((item, index) => <Animated.View key={item.label} entering={FadeInUp.delay(100 + index * 100).duration(450)} style={styles.statCard}><View style={[styles.statIcon, { backgroundColor: `${item.color}18` }]}><MaterialIcons name={item.icon} size={17} color={item.color} /></View><Counter value={item.value} /><Text style={styles.statLabel}>{item.label}</Text></Animated.View>)}</View>; }

