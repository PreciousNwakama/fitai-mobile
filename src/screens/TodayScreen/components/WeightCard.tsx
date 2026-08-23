import { MaterialIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export type WeightData = { current: number; goal: number; weeksLeft: number; streak: number; habitDays: boolean[] };

export function WeightCard({ weight }: { weight: WeightData }) {
  return (
    <GlassCard style={styles.weightCard} index={2}>
      <Animated.View entering={FadeInUp.delay(220)}>
        <View style={styles.weightTop}>
          <View>
            <Text style={styles.overline}>Current weight</Text>
            <Text style={styles.weightValue}>{weight.current} <Text style={styles.weightUnit}>kg</Text></Text>
            <Text style={styles.targetCopy}>Goal {weight.goal} kg · {weight.weeksLeft} weeks left</Text>
          </View>
          <View style={styles.streak}>
            <Text style={styles.overline}>Streak</Text>
            <Text style={styles.streakValue}>{weight.streak} <Text style={styles.weightUnit}>days</Text></Text>
          </View>
        </View>
        <View style={styles.habitRow}>
          {weight.habitDays.map((done, index) => (
            <View key={index} style={styles.habitItem}>
              <View style={[styles.habitCircle, done && styles.habitCircleDone]}>{done ? <MaterialIcons name="check" size={15} color={colors.white} /> : null}</View>
              <Text style={styles.habitDay}>{["M", "T", "W", "T", "F", "S", "S"][index]}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </GlassCard>
  );
}

