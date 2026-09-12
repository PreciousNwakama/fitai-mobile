import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import type { MainTabParamList, RootStackParamList } from "../navigation/types";

export const mainTabs = [
  { label: "Today", icon: "today", target: "Today" },
  { label: "Fuel", icon: "restaurant", target: "Fuel" },
  { label: "Move", icon: "directions-run", target: "Move" },
  { label: "HUB", icon: "groups", target: "Community" },
  { label: "Me", icon: "person-outline", target: "Profile" }
] as const;

export function MainTabBar({ active }: { active?: keyof MainTabParamList }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.position, { bottom: insets.bottom + 12 }]}>
      <View style={styles.bar}>
        {mainTabs.map((tab) => (
          <Pressable key={tab.target} accessibilityRole="tab" accessibilityState={{ selected: active === tab.target }}
            onPress={() => navigation.navigate("Main", { screen: tab.target })}
            style={({ pressed }) => [styles.item, active === tab.target && styles.selected, pressed && styles.pressed]}>
            <MaterialIcons name={tab.icon} size={22} color={active === tab.target ? "#6B38D4" : "#6F6977"} />
            <Text style={[styles.label, active === tab.target && styles.selectedLabel]}>{t(`tabs.${tab.target === "Community" ? "hub" : tab.target === "Profile" ? "me" : tab.target.toLowerCase()}`, { defaultValue: tab.label })}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: "absolute", left: 12, right: 12, alignItems: "center" },
  bar: { width: "100%", maxWidth: 560, minHeight: 76, padding: 8, flexDirection: "row", alignItems: "stretch", borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.96)", borderWidth: 1, borderColor: "#FFFFFF", elevation: 6,
    shadowColor: "#302047", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 18 },
  item: { flex: 1, minWidth: 0, minHeight: 52, paddingVertical: 8, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 20 },
  selected: { backgroundColor: "#EEE7FF" },
  label: { color: "#6F6977", fontSize: 10, fontWeight: "700", textAlign: "center" },
  selectedLabel: { color: "#6B38D4" },
  pressed: { opacity: 0.7 }
});
