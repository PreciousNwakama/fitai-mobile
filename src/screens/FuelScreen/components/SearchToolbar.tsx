import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, TextInput, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { colors, styles } from "../styles";

export function SearchToolbar({ value, onChangeText, onCamera, onBarcode }: { value: string; onChangeText: (value: string) => void; onCamera?: () => void; onBarcode?: () => void }) {
  return <Animated.View entering={FadeInUp.delay(300).duration(450)} style={styles.searchRow}><View style={styles.searchBox}><MaterialIcons name="search" size={21} color={colors.muted} /><TextInput value={value} onChangeText={onChangeText} placeholder="Search food" placeholderTextColor={colors.muted} style={styles.searchInput} returnKeyType="search" /></View><Pressable accessibilityRole="button" accessibilityLabel="Photo log" onPress={onCamera} style={({ pressed }) => [styles.toolButton, pressed && styles.pressed]}><MaterialIcons name="photo-camera" size={21} color={colors.secondary} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Scan barcode" onPress={onBarcode} style={({ pressed }) => [styles.toolButton, pressed && styles.pressed]}><MaterialIcons name="qr-code-scanner" size={21} color={colors.secondary} /></Pressable></Animated.View>;
}

