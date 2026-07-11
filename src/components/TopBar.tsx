import { Bell, Menu } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";
import { IconButton } from "./IconButton";

type TopBarProps = {
  title?: string;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
};

export function TopBar({ title = "FitAI", onMenuPress, onNotificationPress }: TopBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <IconButton icon={Menu} label="Open profile and more" color={theme.colors.primary} onPress={onMenuPress} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <IconButton icon={Bell} label="Notifications" color={theme.colors.onSurfaceVariant} onPress={onNotificationPress} />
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
  left: {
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
