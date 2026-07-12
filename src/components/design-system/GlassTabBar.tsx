import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";

import { HapticService } from "../../services/HapticService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";
import { GlassCard } from "./GlassCard";

export type GlassTabItem = {
  key: string;
  label: string;
  icon: LucideIcon;
};

type GlassTabBarProps = {
  items: GlassTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
};

export function GlassTabBar({ items, activeKey, onChange }: GlassTabBarProps) {
  return (
    <GlassCard style={styles.shell}>
      <View style={styles.row}>
        {items.map((item) => (
          <GlassTab key={item.key} item={item} active={item.key === activeKey} onPress={() => onChange(item.key)} />
        ))}
      </View>
    </GlassCard>
  );
}

function GlassTab({ item, active, onPress }: { item: GlassTabItem; active: boolean; onPress: () => void }) {
  const { theme } = useFitAITheme();
  const Icon = item.icon;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: withSpring(active ? -4 : 0, animationSprings.tabBounce) },
      { scale: withSpring(active ? 1.06 : 1, animationSprings.tabBounce) }
    ]
  }), [active]);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        HapticService.selection();
        onPress();
      }}
      style={styles.item}
    >
      <Animated.View style={[styles.iconWrap, active && { backgroundColor: theme.colors.primary }, animatedStyle]}>
        <Icon color={active ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} size={20} />
      </Animated.View>
      <Text style={[styles.label, { color: active ? theme.colors.primary : theme.colors.onSurfaceVariant }]}>{item.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: 28
  },
  row: {
    flexDirection: "row",
    gap: 8
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 6
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21
  },
  label: {
    fontSize: 11,
    fontWeight: "800"
  }
});
