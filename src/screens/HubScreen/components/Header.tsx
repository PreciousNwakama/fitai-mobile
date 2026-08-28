import { Bell, MoreHorizontal, UsersRound } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { colors, styles } from "../styles";

export function HubHeader({ onNotifications, onMore }: { onNotifications: () => void; onMore: () => void }) {
  return <View style={styles.header}>
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}><UsersRound color="#fff" size={23} strokeWidth={2.6} /></View>
      <View><Text style={styles.title}>Hub</Text><Text style={styles.subtitle}>Connect, learn, and lift each other up</Text></View>
    </View>
    <View style={styles.headerActions}>
      <Pressable onPress={onNotifications} style={styles.iconButton}><Bell color={colors.text} size={21} /></Pressable>
      <Pressable onPress={onMore} style={styles.iconButton}><MoreHorizontal color={colors.text} size={22} /></Pressable>
    </View>
  </View>;
}
