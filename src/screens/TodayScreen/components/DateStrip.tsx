import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef } from "react";
import { Pressable, ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, styles } from "../styles";

const DAY_WIDTH = 52;
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const startOfMonday = (date: Date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  const weekday = result.getDay() || 7;
  result.setDate(result.getDate() - weekday + 1);
  return result;
};

export function DateStrip({ selectedDate, onSelect, onToday }: { selectedDate: Date; onSelect: (date: Date) => void; onToday: () => void }) {
  const scrollRef = useRef<ScrollView>(null);
  const today = new Date();
  const todayKey = dayKey(today);
  const days = useMemo(() => {
    const monday = startOfMonday(today);
    return Array.from({ length: 21 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() - 7 + index);
      return date;
    });
  }, []);
  const todayIndex = days.findIndex((date) => dayKey(date) === todayKey);
  const selectedKey = dayKey(selectedDate);
  const selectedIndex = days.findIndex((date) => dayKey(date) === selectedKey);
  const isToday = selectedKey === todayKey;

  useEffect(() => {
    const initialOffset = Math.max(selectedIndex >= 0 ? selectedIndex : todayIndex, 0) * DAY_WIDTH;
    const timer = setTimeout(() => scrollRef.current?.scrollTo({ x: initialOffset, animated: false }), 40);
    return () => clearTimeout(timer);
  }, [selectedIndex, todayIndex]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.max(0, Math.min(days.length - 1, Math.round(event.nativeEvent.contentOffset.x / DAY_WIDTH)));
    const date = days[index];
    if (date && dayKey(date) !== selectedKey) onSelect(new Date(date));
  };

  return (
    <Animated.View entering={FadeInUp.delay(80).duration(450)} style={styles.dateSection}>
      <View style={styles.dateTitleRow}><View><Text style={styles.sectionHeading}>This week</Text><Text style={styles.monthLabel}>{selectedDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</Text></View>{!isToday ? <Pressable accessibilityRole="button" onPress={onToday} style={({ pressed }) => [styles.todayReturn, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name="today" size={15} color={colors.primary} /><Text style={styles.todayReturnText}>Back to Today</Text></Pressable> : null}</View>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} snapToInterval={DAY_WIDTH} decelerationRate="fast" onMomentumScrollEnd={handleScrollEnd} contentContainerStyle={styles.dateRail}>
        {days.map((date) => {
          const key = dayKey(date);
          const selected = key === selectedKey;
          const current = key === todayKey;
          return <Pressable key={key} onPress={() => onSelect(new Date(date))} style={({ pressed }) => [styles.dateCell, selected && (current ? styles.dateCellActive : styles.dateCellSelected), pressed && { transform: [{ scale: 0.95 }] }]}><Text style={[styles.dateWeekday, selected && styles.dateActiveText]}>{current && selected ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2)}</Text><Text style={[styles.dateNumber, selected && styles.dateActiveText]}>{date.getDate()}</Text>{selected ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.white, marginTop: 4 }} /> : null}</Pressable>;
        })}
      </ScrollView>
    </Animated.View>
  );
}
