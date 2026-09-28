import { useNavigation } from "@react-navigation/native";
import { ChevronLeft, Smartphone } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function LiveWorkoutScreen() {
  const navigation = useNavigation();
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.back}>
          <ChevronLeft color="#15131A" size={23} />
        </Pressable>
        <Text style={styles.headerTitle}>Peefit Live</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.icon}><Smartphone color="#6D36E8" size={38} /></View>
        <Text style={styles.title}>Open this session in the Peefit mobile app</Text>
        <Text style={styles.body}>Live broadcasting uses native camera, microphone, and realtime video features that are available in the Android and iOS app.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8F5FC" },
  header: { minHeight: 58, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 12 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#15131A", fontFamily: "BeVietnamProBold", fontSize: 18 },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 },
  icon: { width: 76, height: 76, borderRadius: 24, backgroundColor: "#EEE5FF", alignItems: "center", justifyContent: "center", marginBottom: 20 },
  title: { color: "#15131A", fontFamily: "BeVietnamProBold", fontSize: 22, textAlign: "center" },
  body: { color: "#6C6575", fontFamily: "BeVietnamProRegular", fontSize: 15, lineHeight: 23, textAlign: "center", marginTop: 12, maxWidth: 520 }
});
