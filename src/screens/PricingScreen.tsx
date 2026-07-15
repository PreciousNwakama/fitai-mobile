import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Check, ChevronLeft, Crown } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type PlanId = "monthly" | "yearly" | "lifetime";

const plans: Array<{
  id: PlanId;
  name: string;
  price: string;
  period: string;
  features: string[];
  popular?: boolean;
}> = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$9.99",
    period: "/month",
    features: ["Unlimited AI Coaching", "Advanced Body Reports", "PDF Report Export", "Unlimited Food Scanning", "Premium Community Features", "Priority Support"]
  },
  {
    id: "yearly",
    name: "Yearly",
    price: "$79.99",
    period: "/year",
    features: ["All Monthly features", "2 Months Free", "Personalized Meal Plans", "Advanced Analytics", "Custom Workout Plans", "Premium Support"],
    popular: true
  },
  {
    id: "lifetime",
    name: "Lifetime",
    price: "$199.99",
    period: "one-time",
    features: ["All Features Forever", "Lifetime Updates", "Priority Support", "Exclusive Content", "Early Access to New Features"]
  }
];

export function PricingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("yearly");

  function handleSubscribe() {
    const plan = plans.find((item) => item.id === selectedPlan);
    Alert.alert(
      t("pricing.paymentTitle", { defaultValue: "Payment flow" }),
      t("pricing.paymentComingSoon", { defaultValue: `${plan?.name ?? "Premium"} checkout will be connected before launch.` })
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.back")} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <ChevronLeft color="#cebdff" size={24} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("pricing.title", { defaultValue: "Upgrade to Premium" })}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.hero}>
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.heroIcon}>
            <Crown color="#ffffff" size={28} />
          </LinearGradient>
          <Text style={styles.subtitle}>{t("pricing.subtitle", { defaultValue: "Unlock the full power of FitAI with Premium" })}</Text>
        </View>

        {plans.map((plan) => {
          const selected = selectedPlan === plan.id;
          return (
            <Pressable key={plan.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedPlan(plan.id)} style={({ pressed }) => [pressed && styles.pressed]}>
              <BlurView intensity={22} tint="dark" style={[styles.planCard, selected && styles.planCardSelected, plan.popular && styles.planCardPopular]}>
                {plan.popular ? (
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularBadgeText}>{t("pricing.mostPopular", { defaultValue: "Most Popular" })}</Text>
                  </View>
                ) : null}

                <View style={styles.planHeader}>
                  <View>
                    <Text style={styles.planName}>{t(`pricing.plans.${plan.id}.name`, { defaultValue: plan.name })}</Text>
                    <Text style={styles.planPeriod}>{t(`pricing.plans.${plan.id}.period`, { defaultValue: plan.period })}</Text>
                  </View>
                  <Text style={styles.planPrice}>{plan.price}</Text>
                </View>

                <View style={styles.planFeatures}>
                  {plan.features.map((feature, index) => (
                    <View key={`${plan.id}-${feature}`} style={styles.planFeature}>
                      <Check color="#cebdff" size={15} />
                      <Text style={styles.planFeatureText}>{t(`pricing.plans.${plan.id}.features.${index}`, { defaultValue: feature })}</Text>
                    </View>
                  ))}
                </View>

                <View style={[styles.planRadio, selected && styles.planRadioSelected]}>{selected ? <View style={styles.planRadioDot} /> : null}</View>
              </BlurView>
            </Pressable>
          );
        })}

        <Pressable accessibilityRole="button" onPress={handleSubscribe} style={({ pressed }) => [styles.subscribeButton, pressed && styles.pressed]}>
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.subscribeGradient}>
            <Text style={styles.subscribeText}>{t("pricing.subscribeNow", { defaultValue: "Subscribe Now" })}</Text>
          </LinearGradient>
        </Pressable>

        <Text style={styles.footerText}>{t("pricing.cancelAnytime", { defaultValue: "Cancel anytime. No commitment." })}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  headerTitle: {
    color: "#e7e0ee",
    fontSize: 20,
    fontWeight: "900"
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 44
  },
  hero: {
    alignItems: "center",
    gap: 12,
    marginBottom: 22
  },
  heroIcon: {
    width: 62,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  subtitle: {
    maxWidth: 280,
    color: "#cbc3d7",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
    textAlign: "center"
  },
  planCard: {
    overflow: "hidden",
    marginBottom: 16,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  planCardSelected: {
    borderColor: "#6c3ce1",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 8
  },
  planCardPopular: {
    borderColor: "#cebdff"
  },
  popularBadge: {
    position: "absolute",
    top: 0,
    right: 18,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    backgroundColor: "#6c3ce1"
  },
  popularBadgeText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  planHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
    paddingTop: 8
  },
  planName: {
    color: "#e7e0ee",
    fontSize: 19,
    fontWeight: "900"
  },
  planPrice: {
    color: "#cebdff",
    fontSize: 25,
    fontWeight: "900"
  },
  planPeriod: {
    marginTop: 3,
    color: "#cbc3d7",
    fontSize: 13,
    fontWeight: "700"
  },
  planFeatures: {
    gap: 8,
    paddingRight: 34
  },
  planFeature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  planFeatureText: {
    flex: 1,
    color: "rgba(255,255,255,0.72)",
    fontSize: 14,
    lineHeight: 20
  },
  planRadio: {
    position: "absolute",
    right: 18,
    bottom: 18,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)"
  },
  planRadioSelected: {
    borderColor: "#6c3ce1"
  },
  planRadioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#6c3ce1"
  },
  subscribeButton: {
    overflow: "hidden",
    height: 56,
    marginTop: 8,
    borderRadius: 14,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.42,
    shadowRadius: 22,
    elevation: 9
  },
  subscribeGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  subscribeText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "900"
  },
  footerText: {
    marginTop: 16,
    color: "rgba(255,255,255,0.36)",
    fontSize: 14,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  }
});
