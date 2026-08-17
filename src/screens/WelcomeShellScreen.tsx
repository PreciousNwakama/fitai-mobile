import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bot, Camera, CircleCheck, Dumbbell, Flame, Footprints, Sparkles, Utensils } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, Image, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Stop } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import type { AuthStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<AuthStackParamList, "Welcome">;

const { width: screenWidth } = Dimensions.get("window");
const cardMaxWidth = Math.min(screenWidth - 40, 392);

const colors = {
  background: "#05070D",
  panel: "rgba(12,20,30,0.76)",
  stroke: "rgba(148,197,255,0.22)",
  text: "#FFFFFF",
  textSoft: "rgba(255,255,255,0.72)",
  textMuted: "rgba(255,255,255,0.52)",
  purple: "#6B38D4",
  purpleLight: "#A78BFA",
  blue: "#168BFF",
  cyan: "#5CE1E6",
  green: "#2DD47E",
  yellow: "#FACC15",
  whiteButton: "#F7F7FB"
};

const mealImage = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85";

export function WelcomeShellScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const auth = useAuth();
  const intro = useRef(new Animated.Value(0)).current;
  const floatLoop = useRef(new Animated.Value(0)).current;
  const ringLoop = useRef(new Animated.Value(0)).current;
  const glowLoop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(intro, {
      toValue: 1,
      friction: 8,
      tension: 54,
      useNativeDriver: true
    }).start();

    const floatAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatLoop, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(floatLoop, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );

    const ringAnimation = Animated.loop(
      Animated.timing(ringLoop, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: true
      })
    );

    const glowAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(glowLoop, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(glowLoop, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );

    floatAnimation.start();
    ringAnimation.start();
    glowAnimation.start();

    return () => {
      floatAnimation.stop();
      ringAnimation.stop();
      glowAnimation.stop();
    };
  }, [floatLoop, glowLoop, intro, ringLoop]);

  function goToStart() {
    auth.clearAuthNotice();
    navigation.navigate(auth.user ? "Onboarding" : "SignUp");
  }

  function goToSignIn() {
    auth.clearAuthNotice();
    navigation.navigate("SignIn");
  }

  const heroTranslateY = intro.interpolate({ inputRange: [0, 1], outputRange: [42, 0] });
  const heroScale = intro.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  const cardFloatY = floatLoop.interpolate({ inputRange: [0, 1], outputRange: [0, -13] });
  const smallCardFloatY = floatLoop.interpolate({ inputRange: [0, 1], outputRange: [-5, 7] });
  const mealRotate = floatLoop.interpolate({ inputRange: [0, 1], outputRange: ["-2.4deg", "1.8deg"] });
  const ringRotate = ringLoop.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const glowScale = glowLoop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const glowOpacity = glowLoop.interpolate({ inputRange: [0, 1], outputRange: [0.36, 0.62] });

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      <LinearGradient colors={["#05070D", "#07111B", "#05070D"]} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.orb, styles.orbBlue, { opacity: glowOpacity, transform: [{ scale: glowScale }] }]} />
      <Animated.View style={[styles.orb, styles.orbPurple, { opacity: glowOpacity }]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.screen}>
          {auth.authNotice ? (
            <View style={styles.noticeCard}>
              <CircleCheck color={colors.green} size={20} />
              <View style={styles.noticeCopy}>
                <Text style={styles.noticeTitle}>{t("welcome.success", { defaultValue: "Success" })}</Text>
                <Text style={styles.noticeText}>{auth.authNotice}</Text>
              </View>
            </View>
          ) : null}

          <Animated.View
            style={[
              styles.heroBoard,
              {
                opacity: intro,
                transform: [{ translateY: heroTranslateY }, { scale: heroScale }]
              }
            ]}
          >
            <Animated.View style={[styles.projectionCard, { transform: [{ translateY: smallCardFloatY }] }]}>
              <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.kicker}>WEIGHT PROJECTION</Text>
                  <Text style={styles.microCopy}>Personal plan preview</Text>
                </View>
                <View style={styles.livePill}>
                  <Sparkles size={12} color={colors.cyan} />
                  <Text style={styles.livePillText}>AI</Text>
                </View>
              </View>
              <Svg width="100%" height={108} viewBox="0 0 330 108">
                <Defs>
                  <SvgLinearGradient id="projectionGlow" x1="0" x2="1" y1="0" y2="0">
                    <Stop offset="0" stopColor={colors.blue} />
                    <Stop offset="1" stopColor={colors.cyan} />
                  </SvgLinearGradient>
                </Defs>
                <Path d="M26 30 C80 40 101 39 138 56 C185 77 216 64 260 83 C284 93 307 91 320 86" stroke="rgba(255,255,255,0.08)" strokeWidth="18" fill="none" strokeLinecap="round" />
                <Path d="M26 30 C80 40 101 39 138 56 C185 77 216 64 260 83 C284 93 307 91 320 86" stroke="url(#projectionGlow)" strokeWidth="5" fill="none" strokeLinecap="round" />
                {[26, 138, 260, 320].map((cx, index) => (
                  <Circle key={cx} cx={cx} cy={[30, 56, 83, 86][index]} r="5" fill={colors.blue} stroke="#08101A" strokeWidth="3" />
                ))}
              </Svg>
              <View style={styles.axisRow}>
                <Text style={styles.axisText}>Now</Text>
                <Text style={styles.axisText}>8 wk</Text>
                <Text style={styles.axisText}>16 wk</Text>
                <Text style={styles.axisText}>Goal</Text>
              </View>
            </Animated.View>

            <Animated.View style={[styles.mealCard, { transform: [{ translateY: cardFloatY }, { rotate: mealRotate }] }]}>
              <BlurView intensity={22} tint="dark" style={StyleSheet.absoluteFill} />
              <View style={styles.mealMediaWrap}>
                <Image source={{ uri: mealImage }} style={styles.mealImage} />
                <LinearGradient colors={["transparent", "rgba(0,0,0,0.68)"]} style={StyleSheet.absoluteFill} />
                <View style={styles.scanBadge}>
                  <Camera size={14} color={colors.green} />
                  <Text style={styles.scanBadgeText}>MEAL SCAN</Text>
                </View>
              </View>
              <View style={styles.mealCopy}>
                <Text style={styles.mealTitle}>Grilled Chicken Bowl</Text>
                <View style={styles.mealTag}>
                  <CircleCheck color={colors.green} size={13} />
                  <Text style={styles.mealTagText}>High protein detected</Text>
                </View>
                <Text style={styles.mealCalories}>
                  520 <Text style={styles.mealCaloriesUnit}>kcal</Text>
                </Text>
                <View style={styles.macroRow}>
                  <Macro value="42g" label="Protein" />
                  <Macro value="48g" label="Carbs" />
                  <Macro value="16g" label="Fat" />
                </View>
              </View>
            </Animated.View>

            <Animated.View style={[styles.calorieCard, { transform: [{ translateY: smallCardFloatY }] }]}>
              <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
              <Animated.View style={{ transform: [{ rotate: ringRotate }] }}>
                <Svg width={128} height={128} viewBox="0 0 128 128">
                  <Defs>
                    <SvgLinearGradient id="calorieGradient" x1="0" x2="1" y1="0" y2="1">
                      <Stop offset="0" stopColor={colors.yellow} />
                      <Stop offset="0.55" stopColor={colors.green} />
                      <Stop offset="1" stopColor={colors.cyan} />
                    </SvgLinearGradient>
                  </Defs>
                  <Circle cx="64" cy="64" r="53" stroke="rgba(255,255,255,0.12)" strokeWidth="12" fill="none" />
                  <Circle
                    cx="64"
                    cy="64"
                    r="53"
                    stroke="url(#calorieGradient)"
                    strokeWidth="12"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 53 * 0.81} ${2 * Math.PI * 53}`}
                  />
                </Svg>
              </Animated.View>
              <View style={styles.calorieCenter}>
                <Text style={styles.calorieLabel}>CALORIES</Text>
                <Text style={styles.calorieValue}>1,780</Text>
                <Text style={styles.calorieSub}>/ 2,200 kcal</Text>
                <Text style={styles.caloriePercent}>81%</Text>
              </View>
            </Animated.View>
          </Animated.View>

          <View style={styles.copyBlock}>
            <View style={styles.brandRow}>
              <LinearGradient colors={[colors.purpleLight, colors.purple]} style={styles.brandIcon}>
                <Bot size={21} color="#FFFFFF" />
              </LinearGradient>
              <Text style={styles.brandText}>FitAI</Text>
            </View>
            <Text style={styles.title}>Meet Your AI Coach</Text>
            <Text style={styles.subtitle}>Smart insights every day, balancing your meals, workouts, steps, reports, and wellness plan.</Text>
            <View style={styles.featureRow}>
              <FeaturePill icon={<Utensils size={14} color={colors.green} />} label="Meal scan" />
              <FeaturePill icon={<Footprints size={14} color={colors.cyan} />} label="Live steps" />
              <FeaturePill icon={<Dumbbell size={14} color={colors.purpleLight} />} label="Workout plan" />
              <FeaturePill icon={<Flame size={14} color={colors.yellow} />} label="Reports" />
            </View>
          </View>

          <View style={styles.actionBlock}>
            <Pressable accessibilityRole="button" onPress={goToStart} style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
              <Text style={styles.primaryButtonText}>Let's Get Started</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={goToSignIn} style={({ pressed }) => [styles.signInButton, pressed && styles.pressed]}>
              <Text style={styles.signInText}>
                Already have an account? <Text style={styles.signInHighlight}>Sign In</Text>
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Macro({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.macroItem}>
      <Text style={styles.macroValue}>{value}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

function FeaturePill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.featurePill}>
      {icon}
      <Text style={styles.featurePillText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background
  },
  safeArea: {
    flex: 1
  },
  screen: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 22
  },
  orb: {
    position: "absolute",
    borderRadius: 999
  },
  orbBlue: {
    top: 64,
    right: -76,
    width: 210,
    height: 210,
    backgroundColor: "rgba(22,139,255,0.22)"
  },
  orbPurple: {
    top: 238,
    left: -90,
    width: 220,
    height: 220,
    backgroundColor: "rgba(107,56,212,0.18)"
  },
  noticeCard: {
    position: "absolute",
    top: 74,
    left: 20,
    right: 20,
    zIndex: 5,
    flexDirection: "row",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 22,
    backgroundColor: "rgba(7,14,22,0.86)"
  },
  noticeCopy: {
    flex: 1,
    gap: 2
  },
  noticeTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18
  },
  noticeText: {
    color: colors.textSoft,
    fontSize: 13,
    lineHeight: 18
  },
  heroBoard: {
    width: cardMaxWidth,
    height: 438,
    alignSelf: "center",
    marginTop: 4
  },
  projectionCard: {
    position: "absolute",
    top: 0,
    left: 8,
    right: 8,
    overflow: "hidden",
    minHeight: 176,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.stroke,
    borderRadius: 28,
    backgroundColor: colors.panel,
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 8
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  kicker: {
    color: colors.textSoft,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0
  },
  microCopy: {
    marginTop: 3,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "600"
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(92,225,230,0.12)"
  },
  livePillText: {
    color: colors.cyan,
    fontSize: 10,
    fontWeight: "900"
  },
  axisRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 6
  },
  axisText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700"
  },
  mealCard: {
    position: "absolute",
    left: 18,
    bottom: 16,
    overflow: "hidden",
    width: cardMaxWidth * 0.61,
    borderWidth: 1,
    borderColor: colors.stroke,
    borderRadius: 26,
    backgroundColor: colors.panel,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.36,
    shadowRadius: 28,
    elevation: 10
  },
  mealMediaWrap: {
    height: 138,
    overflow: "hidden"
  },
  mealImage: {
    width: "100%",
    height: "100%"
  },
  scanBadge: {
    position: "absolute",
    left: 12,
    top: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.52)"
  },
  scanBadgeText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0
  },
  mealCopy: {
    padding: 14,
    gap: 6
  },
  mealTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  mealTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  mealTagText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800"
  },
  mealCalories: {
    color: colors.text,
    fontSize: 37,
    fontWeight: "900",
    lineHeight: 43
  },
  mealCaloriesUnit: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "700"
  },
  macroRow: {
    flexDirection: "row",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  macroItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRightWidth: 1,
    borderRightColor: "rgba(255,255,255,0.06)"
  },
  macroValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900"
  },
  macroLabel: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  calorieCard: {
    position: "absolute",
    right: 4,
    bottom: 105,
    overflow: "hidden",
    width: 148,
    height: 148,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 32,
    backgroundColor: "rgba(11,18,28,0.82)",
    shadowColor: colors.green,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 26,
    elevation: 8
  },
  calorieCenter: {
    position: "absolute",
    alignItems: "center"
  },
  calorieLabel: {
    color: colors.textSoft,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0
  },
  calorieValue: {
    marginTop: 3,
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 31
  },
  calorieSub: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700"
  },
  caloriePercent: {
    marginTop: 4,
    color: colors.green,
    fontSize: 15,
    fontWeight: "900"
  },
  copyBlock: {
    alignItems: "center",
    gap: 14,
    marginTop: 6
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  brandIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14
  },
  brandText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900"
  },
  title: {
    color: colors.text,
    fontSize: 38,
    fontWeight: "900",
    lineHeight: 42,
    textAlign: "center",
    letterSpacing: 0
  },
  subtitle: {
    maxWidth: 334,
    color: colors.textSoft,
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 24,
    textAlign: "center"
  },
  featureRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    maxWidth: 330
  },
  featurePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  featurePillText: {
    color: colors.textSoft,
    fontSize: 11,
    fontWeight: "800"
  },
  actionBlock: {
    gap: 14,
    paddingTop: 18
  },
  primaryButton: {
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.whiteButton,
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 6
  },
  primaryButtonText: {
    color: colors.purple,
    fontSize: 16,
    fontWeight: "900"
  },
  signInButton: {
    alignItems: "center",
    paddingVertical: 5
  },
  signInText: {
    color: colors.textSoft,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center"
  },
  signInHighlight: {
    color: colors.purpleLight,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.76
  },
  buttonPressed: {
    transform: [{ scale: 0.97 }]
  }
});
