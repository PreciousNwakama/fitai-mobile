import { Bell } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";
import { IconButton } from "./IconButton";

type TopBarProps = {
  title?: string;
  onNotificationPress?: () => void;
};

export function TopBar({ title = "Peefit", onNotificationPress }: TopBarProps) {
  const { t } = useTranslation();
  const { theme: activeTheme } = useFitAITheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: activeTheme.colors.primary }]}>{title}</Text>
      <View style={styles.actions}>
        <IconButton icon={Bell} label={t("profile.notifications")} color={activeTheme.colors.onSurfaceVariant} onPress={onNotificationPress} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  title: {
    color: theme.colors.primary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  }
});
