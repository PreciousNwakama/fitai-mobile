import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { useWindowDimensions, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export type DailyInsightSlide = { icon: keyof typeof MaterialIcons.glyphMap; title: string; message: string; accent: string };


export function AIInsightCard({ message, slides }: { message?: string; slides?: DailyInsightSlide[] }) {
  const { width } = useWindowDimensions();
  const CARD_WIDTH = Math.max(200, width - 76);
  const [activeSlide, setActiveSlide] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  useEffect(() => { scrollRef.current?.scrollTo({ x: activeSlide * CARD_WIDTH, animated: false }); }, [CARD_WIDTH, activeSlide]);
  const items = slides?.length ? slides : [{ icon: "lightbulb-outline", title: "Daily Insight", message: message ?? "Keep showing up for yourself today.", accent: colors.primary }];
  return (
    <GlassCard style={styles.aiCard} index={10}>
      <View style={styles.aiHeader}><View style={styles.aiIcon}><MaterialIcons name="auto-awesome" size={21} color="#FFF" /></View><View><Text style={styles.aiTitle}>Daily Insight</Text><Text style={styles.aiSubtitle}>Personal guidance for today</Text></View></View>
      <ScrollView ref={scrollRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} snapToInterval={CARD_WIDTH} decelerationRate="fast" onMomentumScrollEnd={(event) => setActiveSlide(Math.round(event.nativeEvent.contentOffset.x / CARD_WIDTH))} style={{ width: CARD_WIDTH }}>
        {items.map((slide, index) => <Animated.View key={`${slide.title}-${index}`} entering={FadeInUp.delay(index * 80)} style={[styles.insightSlide, { width: CARD_WIDTH }]}><View style={[styles.insightSlideIcon, { backgroundColor: `${slide.accent}18` }]}><MaterialIcons name={slide.icon as never} size={21} color={slide.accent} /></View><Text style={styles.insightSlideTitle}>{slide.title}</Text><Text style={styles.aiMessage}>{slide.message}</Text></Animated.View>)}
      </ScrollView>
      <View style={styles.insightFooter}><View style={styles.insightDots}>{items.map((slide, index) => <View key={`${slide.title}-dot`} style={[styles.insightDot, index === activeSlide && { width: 18, backgroundColor: colors.primary }]} />)}</View><Pressable accessibilityRole="button" accessibilityLabel="Next daily insight" onPress={() => { const next = (activeSlide + 1) % items.length; setActiveSlide(next); scrollRef.current?.scrollTo({ x: next * CARD_WIDTH, animated: true }); }} style={({ pressed }) => [styles.insightNext, pressed && { transform: [{ scale: 0.95 }] }]}><Text style={styles.insightNextText}>Next</Text><MaterialIcons name="arrow-forward" size={14} color={colors.primary} /></Pressable></View>
    </GlassCard>
  );
}
