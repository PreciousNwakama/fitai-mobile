import type { ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";

type AppScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

export function AppScreen({ children, scroll = true, contentStyle }: AppScreenProps) {
  const { theme: activeTheme } = useFitAITheme();
  const safeAreaStyle = [styles.safeArea, { backgroundColor: activeTheme.colors.background }];

  if (!scroll) {
    return (
      <SafeAreaView style={safeAreaStyle}>
        <View style={[styles.content, contentStyle]}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={safeAreaStyle}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.containerPadding
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: theme.spacing.xl
  }
});
