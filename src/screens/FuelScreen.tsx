import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { Apple, Barcode, Camera, Flame, Plus, Search, Utensils } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ActionTile, AppScreen, Card, ListRow, MacroBar, MetricCard, SectionHeader, TopBar } from "../components";
import { foodItems, macroSummary, meals, todaySummary } from "../data/mockHealth";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

export function FuelScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const remaining = 2200 - todaySummary.caloriesConsumed;

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.summaryCard}>
        <View>
          <Text style={styles.eyebrow}>Fuel Tracking</Text>
          <Text style={styles.title}>{todaySummary.caloriesConsumed.toLocaleString()} kcal logged</Text>
          <Text style={styles.subtitle}>{remaining} kcal remaining against today&apos;s mock target.</Text>
        </View>
        <View style={styles.metricGrid}>
          <MetricCard icon={Flame} label="Burned" value={`${todaySummary.caloriesBurned}`} unit="kcal" color="#f97316" style={styles.metricCard} />
          <MetricCard icon={Utensils} label="Meals" value="3" unit="logged" color={theme.colors.tertiary} style={styles.metricCard} />
        </View>
      </Card>

      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.searchBar, pressed && styles.pressed]}>
        <Search color={theme.colors.onSurfaceVariant} size={20} />
        <Text style={styles.searchText}>Search foods, meals, or brands</Text>
        <Plus color={theme.colors.primary} size={20} />
      </Pressable>

      <View style={styles.actions}>
        <ActionTile
          icon={Camera}
          label="Scan Food"
          color={theme.colors.tertiary}
          onPress={() => rootNavigation.navigate("FoodScanner")}
        />
        <ActionTile
          icon={Barcode}
          label="Barcode"
          color={theme.colors.secondary}
          onPress={() => rootNavigation.navigate("FoodScanner")}
        />
        <ActionTile icon={Apple} label="Analyze" onPress={() => rootNavigation.navigate("NutritionAnalysis")} />
      </View>

      <Card style={styles.macroCard}>
        <SectionHeader title="Macros" actionLabel="Today" />
        <View style={styles.macroGrid}>
          <MacroBar label="Protein" current={macroSummary.protein.current} goal={macroSummary.protein.goal} unit="g" />
          <MacroBar label="Carbs" current={macroSummary.carbs.current} goal={macroSummary.carbs.goal} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={macroSummary.fat.current} goal={macroSummary.fat.goal} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Meals" actionLabel="Add food" />
        <Card>
          {meals.map((meal, index) => (
            <View key={meal.name}>
              <MealSection name={meal.name} summary={meal.summary} calories={meal.calories} logged={meal.logged} />
              {index < meals.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Recent Foods" />
        <Card>
          {foodItems.map((item, index) => (
            <View key={item.name}>
              <ListRow
                icon={Utensils}
                title={item.name}
                subtitle={`${item.meal} · ${item.serving} · ${item.protein}g protein`}
                value={`${item.calories} kcal`}
              />
              {index < foodItems.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>
    </AppScreen>
  );
}

function MealSection({ name, summary, calories, logged }: { name: string; summary: string; calories: number; logged: boolean }) {
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.mealSection, pressed && styles.pressed]}>
      <View style={styles.mealLeft}>
        <View style={[styles.mealIcon, !logged && styles.mealIconEmpty]}>
          <Utensils color={logged ? theme.colors.primary : theme.colors.onSurfaceVariant} size={19} />
        </View>
        <View style={styles.mealCopy}>
          <Text style={styles.mealName}>{name}</Text>
          <Text style={[styles.mealSummary, !logged && styles.notLogged]}>{summary}</Text>
        </View>
      </View>
      <View style={styles.mealRight}>
        <Text style={[styles.mealCalories, !logged && styles.notLogged]}>{calories} kcal</Text>
        <Plus color={theme.colors.primary} size={20} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  summaryCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  metricGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  metricCard: {
    flex: 1
  },
  searchBar: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest,
    ...theme.shadows.subtle
  },
  searchText: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  macroCard: {
    gap: theme.spacing.md
  },
  macroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  mealSection: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  mealLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  mealIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: "#eefaf8"
  },
  mealIconEmpty: {
    backgroundColor: theme.colors.surfaceContainerLow
  },
  mealCopy: {
    flex: 1
  },
  mealName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  mealSummary: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  mealRight: {
    alignItems: "flex-end",
    gap: theme.spacing.xs
  },
  mealCalories: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  notLogged: {
    opacity: 0.48,
    fontStyle: "italic"
  },
  pressed: {
    opacity: 0.78
  }
});
