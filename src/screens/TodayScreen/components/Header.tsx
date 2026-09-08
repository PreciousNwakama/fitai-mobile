import { Bell } from "lucide-react-native";
import { Image, Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function Header({ name, avatar, onNotifications }: { name: string; avatar?: string; onNotifications: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
      <View style={styles.greetingRow}>
        {avatar ? <Image source={{ uri: avatar }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text></View>}
        <View style={styles.greetingCopy}>
          <Text style={styles.greeting}>Good Morning,</Text>
          <Text style={styles.greetingName}>{name}!</Text>
          <Text style={styles.date}>{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(new Date())}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        accessibilityHint="Open your notifications"
        onPress={onNotifications}
        style={({ pressed }) => [styles.headerButton, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <Bell color={colors.textPrimary} size={20} strokeWidth={2.4} />
      </Pressable>
    </Animated.View>
  );
}
