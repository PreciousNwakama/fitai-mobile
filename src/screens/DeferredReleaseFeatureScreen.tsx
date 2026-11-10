import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "../navigation/types";

export function DeferredReleaseFeatureScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();

  function leave() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("Main", { screen: "Profile" });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable accessibilityRole="button" onPress={leave} style={styles.backButton}>
        <Text style={styles.backText}>{t("common.back")}</Text>
      </Pressable>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{t("releaseAvailability.title")}</Text>
        <Text style={styles.body}>{t("releaseAvailability.deferred")}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F0EB", padding: 20 },
  backButton: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center", paddingHorizontal: 4 },
  backText: { color: "#6B38D4", fontSize: 16, fontWeight: "700" },
  card: { gap: 12, borderRadius: 20, backgroundColor: "#EEE5FA", padding: 20 },
  title: { color: "#1A1A2E", fontSize: 24, fontWeight: "700" },
  body: { color: "#494454", fontSize: 16, lineHeight: 23 }
});
