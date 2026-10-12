import { useNavigation } from "@react-navigation/native";
import { Pressable, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../data/auth";
import { SavedPostsCollection } from "../components/SavedPostsCollection";

export function SavedPostsScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { t } = useTranslation();
  return <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F0EB" }}>
    <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={{ padding: 18 }}><Text style={{ color: "#6B38D4" }}>{t("common.back")}</Text></Pressable>
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 32, gap: 16 }}><Text style={{ fontSize: 24, fontWeight: "bold", color: "#1A1A2E" }}>{t("savedPosts.pageTitle")}</Text>{user ? <SavedPostsCollection key={user.id} userId={user.id} /> : <Text>{t("common.error")}</Text>}</ScrollView>
  </SafeAreaView>;
}
