import { StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

type SectionHeaderProps = {
  title: string;
  actionLabel?: string;
};

export function SectionHeader({ title, actionLabel }: SectionHeaderProps) {
  const { theme: activeTheme } = useFitAITheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: activeTheme.colors.onSurface }]}>{title}</Text>
      {actionLabel ? <Text style={[styles.action, { color: activeTheme.colors.primary }]}>{actionLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: theme.typography.headlineMd.fontWeight,
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  action: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
