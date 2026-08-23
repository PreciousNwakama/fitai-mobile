import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

const MOTIVATIONAL_QUOTES = [
  "Small steps every day become remarkable progress.",
  "Your future self will thank you for what you do today.",
  "Consistency beats intensity when you are building a healthier life.",
  "You do not need a perfect day—just one positive choice at a time.",
  "Progress is still progress, even when it feels slow."
];

export function MotivationalCard() {
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length));
  const nextQuote = () => setQuoteIndex((current) => (current + 1) % MOTIVATIONAL_QUOTES.length);

  return (
    <GlassCard style={styles.motivationCard} index={11}>
      <View style={styles.motivationHeader}><View style={styles.motivationIcon}><MaterialIcons name="format-quote" size={20} color={colors.primary} /></View><Text style={styles.motivationLabel}>Today&apos;s Motivation</Text></View>
      <Animated.Text key={quoteIndex} entering={FadeIn.duration(280)} style={styles.motivationQuote}>“{MOTIVATIONAL_QUOTES[quoteIndex]}”</Animated.Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Show another motivational message" onPress={nextQuote} style={({ pressed }) => [styles.motivationAction, pressed && { transform: [{ scale: 0.95 }] }]}><MaterialIcons name="refresh" size={16} color={colors.primary} /><Text style={styles.motivationActionText}>New motivation</Text></Pressable>
    </GlassCard>
  );
}
