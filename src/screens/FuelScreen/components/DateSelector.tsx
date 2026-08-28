import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInUp, SlideInLeft, SlideInRight } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function DateSelector({ date, onPrevious, onToday, onNext }: { date: string; onPrevious: () => void; onToday: () => void; onNext: () => void }) {
  const isToday = date.startsWith("Today");
  return <Animated.View entering={FadeInUp.delay(70).duration(400)} style={[styles.dateSelector, !isToday && styles.dateSelectorWithReturn]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Previous day" onPress={onPrevious} style={({ pressed }) => [styles.dateArrow, pressed && styles.pressed]}><MaterialIcons name="chevron-left" size={22} color={colors.textSecondary} /></Pressable>
    <View style={styles.dateChoices}><Pressable onPress={onPrevious} style={({ pressed }) => [styles.dateSide, pressed && styles.pressed]}><Text style={styles.dateSideText}>Yesterday</Text></Pressable><Animated.View key={date} entering={(isToday ? SlideInRight : SlideInLeft).duration(260)} style={styles.dateActive}><Text style={styles.dateActiveText}>{date}</Text></Animated.View><Pressable onPress={onNext} style={({ pressed }) => [styles.dateSide, pressed && styles.pressed]}><Text style={styles.dateSideText}>Tomorrow</Text></Pressable></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Next day" onPress={onNext} style={({ pressed }) => [styles.dateArrow, pressed && styles.pressed]}><MaterialIcons name="chevron-right" size={22} color={colors.textSecondary} /></Pressable>
    {!isToday ? <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={onToday} style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}><MaterialIcons name="arrow-back" size={14} color={colors.primary} /><Text style={styles.todayButtonText}>Back to Today</Text></Pressable> : null}
  </Animated.View>;
}
