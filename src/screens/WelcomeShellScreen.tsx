import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { CircleCheck } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, Image, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { theme } from "../theme";
import type { AuthStackParamList } from "../navigation";

type Props = NativeStackScreenProps<AuthStackParamList, "Welcome">;

const welcomeImages = [
  "https://lh3.googleusercontent.com/aida/AP1WRLvTgKAFeW2rqs_bPYVZtiepziyQx440cgFA0zPWg-F8p6POj118kmKJKeUPy5KRaWt1zEousqTTuX7db7CgCiikn_pwyKDK0yw9dW3RpRrcVa5WYCewGIlyVV1pkikGttkyc-VVqNI59kgg9mUZjG45Wp-HGdHTMl_jslxZPUKZ-Zs8fVuKAt_roImpX-R2Y6J2wlV7oWqtMoaNJXRX1fOmHxhQb0TtbDM7hoSWzEbgD4b4wHwHqoVBDX4",
  "https://lh3.googleusercontent.com/aida/AP1WRLskQeTp7B-oz7K5nYBiBPuz88d3s1upbyFRsFtgmtDzntJh9L48XI-DdfWQN8aRplHWf3oC_n26A3Go2FQhWdCk2MvTDIb1SDMPpr5kFmiYQDXDluBjJvrXaccwfJ479OE0exNe-ybyMaKB8GBs1fUXAtpdMLaSbV9283ykq4vyzpP_j1TuMSrT2nErvlZEkFjaSL0lSnubeEWYw89KgWega3uOIHniS8ALeGL30wjy8GReUEEKc_PqrAM",
  "https://lh3.googleusercontent.com/aida/AP1WRLt7Y2KWLQA3ECE06BEBSJRAvSIFguliPYJrT5veGuwZkAkCKCWALic7s3ntQtbUNei22IcyIdvGbM7VwIXjHWQzg73jrxw4QXEclmhwq2oz5RZdz0yY3pr18IvcQd-dN-gx7mtMixxd1uaEJhsWQLV0cVimZQ9gMntvkN5Yfxem-uYnGWEY91oay8VkjN3ZCBnsez20zXnsmxj2ZYdVxZwyf91b41GIY0kE5ic5of-eeN4lxkUJY2ZmUQs",
  "https://lh3.googleusercontent.com/aida/AP1WRLsWIv7DEbv0h67sY5qZMz3xjs7bX8grQsT3p1dseQCLnYIkwSgLKXIRX-aw_tyMoL6bhbpqtA_Tx2JzssuWiw-kBwvoM2YO9f48Qm6iOvjyvgjx5XUZ6voUI6vfklMueKz8wVdW8Rtim9ETN5LAIqBiVqZcfY_9D7LeswMZ9gicux9krTDIdmsEXxwlnP4c093LJqBxAHg38_rROtWZyUZpzA1--Vqh30ZmhyO8vpE3oynLiS2wxNjF1g"
] as const;

const welcomeBackgroundImages = [...welcomeImages, ...welcomeImages, ...welcomeImages];
const { width: initialWidth, height: initialHeight } = Dimensions.get("window");
const heroHeight = initialHeight * 0.62;

const welcomeColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.72)",
  cardBorder: "rgba(255,255,255,0.3)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  primary: "#6B38D4",
  primaryLight: "#8455EF",
  dotInactive: "#CBC3D7"
};

export function WelcomeShellScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const auth = useAuth();
  const scrollY = useRef(new Animated.Value(0)).current;
  const cardProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    const cycleHeight = heroHeight * welcomeImages.length;

    const startAnimation = () => {
      scrollY.setValue(0);
      Animated.timing(scrollY, {
        toValue: -cycleHeight,
        duration: 56000,
        easing: Easing.linear,
        useNativeDriver: true
      }).start(({ finished }) => {
        if (mounted && finished) {
          startAnimation();
        }
      });
    };

    startAnimation();

    return () => {
      mounted = false;
      scrollY.stopAnimation();
    };
  }, [scrollY]);

  useEffect(() => {
    Animated.spring(cardProgress, {
      toValue: 1,
      friction: 8,
      tension: 58,
      useNativeDriver: true
    }).start();
  }, [cardProgress]);

  function goToStart() {
    auth.clearAuthNotice();
    navigation.navigate(auth.user ? "Onboarding" : "SignUp");
  }

  function goToSignIn() {
    auth.clearAuthNotice();
    navigation.navigate("SignIn");
  }

  const cardAnimatedStyle = {
    opacity: cardProgress,
    transform: [
      {
        translateY: cardProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [34, 0]
        })
      },
      {
        scale: cardProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.97, 1]
        })
      }
    ]
  };

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      <View style={styles.hero}>
        <Animated.View
          style={[
            styles.carouselTrack,
            {
              height: heroHeight * welcomeBackgroundImages.length,
              transform: [{ translateY: scrollY }]
            }
          ]}
        >
          {welcomeBackgroundImages.map((image, index) => (
            <View key={`${image}-${index}`} style={[styles.carouselSlide, { width: initialWidth, height: heroHeight }]}>
              <Image source={{ uri: image }} resizeMode="cover" style={styles.backgroundImage} />
            </View>
          ))}
        </Animated.View>
        <LinearGradient
          colors={["rgba(245,240,235,0.02)", "rgba(245,240,235,0.08)", "rgba(245,240,235,0.72)", welcomeColors.background]}
          locations={[0, 0.48, 0.82, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <View pointerEvents="none" style={styles.atmosphere}>
        <View style={[styles.atmosphericBlur, styles.atmosphericPurple]} />
        <View style={[styles.atmosphericBlur, styles.atmosphericCoral]} />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          {auth.authNotice ? (
            <View style={styles.noticeCard}>
              <CircleCheck color={welcomeColors.primary} size={20} />
              <View style={styles.noticeCopy}>
                <Text style={styles.noticeTitle}>{t("welcome.success")}</Text>
                <Text style={styles.noticeText}>{auth.authNotice}</Text>
              </View>
            </View>
          ) : null}

          <Animated.View style={[styles.floatingCard, cardAnimatedStyle]}>
            <BlurView pointerEvents="none" intensity={26} tint="light" style={StyleSheet.absoluteFill} />

            <View style={styles.brandBlock}>
              <Text style={styles.brand}>
                Fit<Text style={styles.brandAccent}>AI</Text>
              </Text>
              <Text style={styles.subtitle}>{t("welcome.subtitle")}</Text>
            </View>

            <View style={styles.progressDots}>
              <View style={styles.progressDotActive} />
              <View style={styles.progressDot} />
              <View style={styles.progressDot} />
            </View>

            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={goToStart} style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
                <LinearGradient colors={[welcomeColors.primaryLight, welcomeColors.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text style={styles.primaryButtonText}>{t("welcome.getStarted")}</Text>
              </Pressable>

              <Pressable accessibilityRole="button" onPress={goToSignIn} style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}>
                <Text style={styles.loginText}>
                  {t("welcome.loginPrompt")} <Text style={styles.loginHighlight}>{t("welcome.login")}</Text>
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: welcomeColors.background
  },
  hero: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    height: heroHeight,
    overflow: "hidden",
    backgroundColor: "#EDE8E2"
  },
  carouselTrack: {
    flexDirection: "column"
  },
  carouselSlide: {
    overflow: "hidden"
  },
  backgroundImage: {
    width: "100%",
    height: "100%"
  },
  atmosphere: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden"
  },
  atmosphericBlur: {
    position: "absolute",
    borderRadius: 999
  },
  atmosphericPurple: {
    right: -74,
    bottom: 164,
    width: 190,
    height: 190,
    backgroundColor: "rgba(132,85,239,0.12)"
  },
  atmosphericCoral: {
    left: -90,
    bottom: 76,
    width: 210,
    height: 210,
    backgroundColor: "rgba(252,165,165,0.14)"
  },
  safeArea: {
    flex: 1
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 24,
    paddingBottom: 28
  },
  noticeCard: {
    position: "absolute",
    top: 72,
    left: theme.spacing.containerPadding,
    right: theme.spacing.containerPadding,
    zIndex: 3,
    flexDirection: "row",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.52)",
    borderRadius: theme.radii.xl,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "rgba(26,26,46,0.2)",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 4
  },
  noticeCopy: {
    flex: 1,
    gap: 2
  },
  noticeTitle: {
    color: welcomeColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: welcomeColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  floatingCard: {
    overflow: "hidden",
    width: "100%",
    maxWidth: 372,
    alignSelf: "center",
    alignItems: "center",
    gap: 22,
    paddingHorizontal: 32,
    paddingVertical: 32,
    borderWidth: 1,
    borderColor: welcomeColors.cardBorder,
    borderRadius: 32,
    backgroundColor: welcomeColors.card,
    shadowColor: "rgba(26,26,46,0.32)",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 34,
    elevation: 10
  },
  brandBlock: {
    alignItems: "center",
    gap: 10
  },
  brand: {
    color: welcomeColors.textPrimary,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 34
  },
  brandAccent: {
    color: welcomeColors.primary
  },
  subtitle: {
    maxWidth: 270,
    color: welcomeColors.textSecondary,
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 24,
    textAlign: "center"
  },
  progressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  progressDotActive: {
    width: 28,
    height: 6,
    borderRadius: theme.radii.full,
    backgroundColor: welcomeColors.primary
  },
  progressDot: {
    width: 8,
    height: 6,
    borderRadius: theme.radii.full,
    backgroundColor: welcomeColors.dotInactive
  },
  actions: {
    width: "100%",
    gap: 16
  },
  primaryButton: {
    overflow: "hidden",
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    shadowColor: welcomeColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 20,
    elevation: 8
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  loginButton: {
    alignItems: "center",
    paddingVertical: theme.spacing.xs
  },
  loginText: {
    color: "rgba(26,26,46,0.62)",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center"
  },
  loginHighlight: {
    color: welcomeColors.primary,
    fontWeight: "900"
  },
  pressed: {
    opacity: 0.78
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }]
  }
});
