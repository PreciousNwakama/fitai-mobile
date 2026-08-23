import { MaterialIcons } from "@expo/vector-icons";
import { Image, Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function Header({ name, avatar, onNotifications }: { name: string; avatar: string; onNotifications?: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
      <View style={styles.greetingRow}>
        <Image source={{ uri: avatar }} style={styles.avatar} />
        <View style={styles.greetingCopy}>
          <Text style={styles.greeting}>Good Morning,</Text>
          <Text style={styles.greetingName}>{name}!</Text>
          <Text style={styles.date}>{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(new Date())}</Text>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={onNotifications} style={({ pressed }) => [styles.headerButton, pressed && { transform: [{ scale: 0.95 }] }]}>
        <MaterialIcons name="notifications-none" size={24} color={colors.textPrimary} />
        <View style={{ position: "absolute", top: 10, right: 11, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.orange }} />
      </Pressable>
    </Animated.View>
  );
}
