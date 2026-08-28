import { Bell, MoreHorizontal, Plus, UsersRound } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { colors, styles } from "../styles";

export function HubHeader({ onCreate, onNotifications, onMore }: { onCreate: () => void; onNotifications: () => void; onMore: () => void }) {
  return <View style={styles.header}>
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}><UsersRound color="#fff" size={23} strokeWidth={2.6} /></View>
      <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.title}>Hub</Text><Text numberOfLines={1} style={styles.subtitle}>Connect, learn, and lift each other up</Text></View>
    </View>
    <View style={styles.headerActions}>
      <Pressable onPress={onCreate} style={styles.iconButton}><Plus color={colors.primary} size={22} strokeWidth={2.8} /></Pressable>
      <Pressable onPress={onNotifications} style={styles.iconButton}><Bell color={colors.text} size={21} /></Pressable>
      <Pressable onPress={onMore} style={styles.iconButton}><MoreHorizontal color={colors.text} size={22} /></Pressable>
    </View>
  </View>;
}
