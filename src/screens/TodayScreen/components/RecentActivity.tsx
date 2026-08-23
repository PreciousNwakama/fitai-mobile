import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";
import type { TodayActivity } from "../hooks/useTodayData";
import { GlassCard } from "./GlassCard";
import { colors, styles } from "../styles";

export function RecentActivity({ activities, onAction }: { activities: TodayActivity[]; onAction?: (action: string) => void }) {
  return (
    <View style={styles.activitySection}>
      <View style={styles.activityHeader}><Text style={styles.sectionHeading}>Recent activity</Text><Text style={styles.sectionSubheading}>Today</Text></View>
      {activities.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activityScroll}>
          {activities.map((activity, index) => (
            <Animated.View key={activity.id} entering={FadeInRight.delay(index * 100)}>
              <GlassCard style={styles.activityCard} index={8 + index}>
                <View style={[styles.activityIcon, { backgroundColor: activity.type === "meal" ? "#FFF0E8" : "#E4F5F2" }]}>
                  {activity.type === "meal" && activity.image ? <Image source={{ uri: activity.image }} style={{ width: 35, height: 35, borderRadius: 12 }} /> : <MaterialIcons name={activity.type === "meal" ? "restaurant" : "directions-run"} size={19} color={activity.type === "meal" ? colors.orange : colors.secondary} />}
                </View>
                <Text style={styles.activityTitle}>{activity.title}</Text>
                <Text style={styles.activityMeta}>{activity.time}{activity.calories ? ` · ${activity.calories} kcal` : activity.duration ? ` · ${activity.duration}` : ""}</Text>
              </GlassCard>
            </Animated.View>
          ))}
        </ScrollView>
      ) : (
        <GlassCard style={styles.activityEmpty} index={8}>
          <Text style={styles.emptyText}>Your day is ready for a little momentum.</Text>
          {["Log your first meal", "Complete your first workout", "Take a short walk"].map((action) => <Pressable key={action} onPress={() => onAction?.(action)} style={({ pressed }) => [{ width: "100%", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: "rgba(107,56,212,0.07)" }, pressed && { transform: [{ scale: 0.95 }] }]}><Text style={[styles.emptyText, { color: colors.primary, fontWeight: "700" }]}>{action}</Text></Pressable>)}
        </GlassCard>
      )}
    </View>
  );
}
