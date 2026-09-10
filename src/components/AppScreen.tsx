import type { ReactElement, ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type ColorValue,
  type RefreshControlProps,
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
  refreshControl?: ReactElement<RefreshControlProps>;
};

export function AppScreen({ children, scroll = true, contentStyle, refreshControl }: AppScreenProps) {
  const { theme: activeTheme } = useFitAITheme();
  const flattenedContentStyle = StyleSheet.flatten(contentStyle);
  const screenBackgroundColor =
    (flattenedContentStyle?.backgroundColor as ColorValue | undefined) ?? activeTheme.colors.background;
  const safeAreaStyle = [styles.safeArea, { backgroundColor: screenBackgroundColor }];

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
        refreshControl={refreshControl}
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
    width: "100%",
    maxWidth: 1000,
    alignSelf: "center",
    paddingHorizontal: theme.spacing.containerPadding
  },
  scrollContent: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 1000,
    alignSelf: "center",
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: theme.spacing.xl
  }
});
