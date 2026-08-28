import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { runOnJS, useAnimatedProps, useAnimatedReaction, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { GlassCard } from "./GlassCard";
import type { FuelData } from "../hooks/useFuelData";
import { colors, styles } from "../styles";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING_SIZE = 170;
const RING_WIDTH = 12;
const RADIUS = (RING_SIZE - RING_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function AnimatedMacro({ label, current, goal, color, icon }: { label: string; current: number; goal: number; color: string; icon: keyof typeof MaterialIcons.glyphMap }) {
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = withTiming(Math.min(current / Math.max(goal, 1), 1), { duration: 1000 }); }, [current, goal, progress]);
  return <View style={styles.macroRow}><View style={styles.macroLabel}><View style={[styles.macroIcon, { backgroundColor: `${color}18` }]}><MaterialIcons name={icon} size={14} color={color} /></View><Text style={styles.macroName}>{label}</Text><Text style={styles.macroValue}>{current}g<Text style={styles.macroGoal}> / {goal}g</Text></Text></View><View style={styles.macroTrack}><Animated.View style={[styles.macroFill, { backgroundColor: color, width: `${Math.min(current / Math.max(goal, 1), 1) * 100}%` }]} /></View></View>;
}

export function CalorieSummary({ calories, macros }: { calories: FuelData["calories"]; macros: FuelData["macros"] }) {
  const progress = useSharedValue(0);
  const count = useSharedValue(0);
  const [shown, setShown] = useState(0);
  const ringProgress = Math.min(calories.percentage / 100, 1);
  useEffect(() => { progress.value = withTiming(ringProgress, { duration: 1500 }); count.value = withTiming(calories.left, { duration: 850 }); }, [calories.left, count, progress, ringProgress]);
  useAnimatedReaction(() => Math.round(count.value), (value, previous) => { if (value !== previous) runOnJS(setShown)(value); }, []);
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRCUMFERENCE * (1 - progress.value) }));
  return <GlassCard style={styles.summaryCard}><View style={styles.cardHeading}><View style={styles.headingWithInfo}><Text style={styles.cardTitle}>Calories left</Text><View style={styles.infoCircle}><Text style={styles.infoText}>i</Text></View></View><View style={styles.goalPill}><Text style={styles.goalText}>Goal: {calories.goal.toLocaleString()}</Text></View></View><View style={styles.summaryBody}><View style={styles.calorieRing}><Svg width={RING_SIZE} height={RING_SIZE}><Defs><LinearGradient id="fuelRingGradient" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colors.primary} /><Stop offset="1" stopColor={colors.orange} /></LinearGradient></Defs><Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS} stroke="#E9E2ED" strokeWidth={RING_WIDTH} fill="none" /><AnimatedCircle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RADIUS} stroke="url(#fuelRingGradient)" strokeWidth={RING_WIDTH} strokeLinecap="round" fill="none" strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`} animatedProps={ringProps} rotation="-90" origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`} /></Svg><View style={styles.calorieCenter}><Text style={styles.calorieValue}>{shown.toLocaleString()}</Text><Text style={styles.calorieUnit}>kcal left</Text></View></View><View style={styles.macroList}><AnimatedMacro label="Protein" current={macros.protein.current} goal={macros.protein.goal} color={colors.success} icon="fitness-center" /><AnimatedMacro label="Carbs" current={macros.carbs.current} goal={macros.carbs.goal} color={colors.warning} icon="grain" /><AnimatedMacro label="Fat" current={macros.fat.current} goal={macros.fat.goal} color={colors.error} icon="opacity" /></View></View><Text style={styles.consumedText}>{calories.consumed} kcal consumed today</Text></GlassCard>;
}

