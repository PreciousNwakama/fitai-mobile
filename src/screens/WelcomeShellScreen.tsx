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

export function WelcomeShellScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const auth = useAuth();
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(34)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 760,
        useNativeDriver: true
      }),
      Animated.spring(cardTranslateY, {
        toValue: 0,
        damping: 15,
        stiffness: 105,
        useNativeDriver: true
      })
    ]).start();
  }, [cardTranslateY, fadeAnim]);

  useEffect(() => {
    let mounted = true;
    const slideHeight = initialHeight * 0.6;
    const cycleHeight = slideHeight * welcomeImages.length;
    const startAnimation = () => {
      scrollY.setValue(0);
      Animated.timing(scrollY, {
        toValue: -cycleHeight,
        duration: 60000,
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

  function goToStart() {
    auth.clearAuthNotice();
    navigation.navigate(auth.user ? "Onboarding" : "SignUp");
  }

  function goToSignIn() {
    auth.clearAuthNotice();
    navigation.navigate("SignIn");
  }

  function pressButton(toValue: number) {
    Animated.spring(buttonScale, {
      toValue,
      damping: 12,
      mass: 0.7,
      stiffness: 260,
      useNativeDriver: true
    }).start();
  }

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      <View style={styles.carouselContainer}>
        <Animated.View
          style={[
            styles.carouselTrack,
            {
              height: initialHeight * 0.6 * welcomeBackgroundImages.length,
              transform: [{ translateY: scrollY }]
            }
          ]}
        >
          {welcomeBackgroundImages.map((image, index) => (
            <View key={`${image}-${index}`} style={[styles.carouselSlide, { width: initialWidth, height: initialHeight * 0.6 }]}>
              <Image source={{ uri: image }} resizeMode="cover" style={styles.backgroundImage} />
            </View>
          ))}
        </Animated.View>
        <LinearGradient
          colors={["rgba(245,240,235,0)", "rgba(245,240,235,0.18)", "#F5F0EB"]}
          locations={[0, 0.56, 1]}
          style={styles.heroWash}
        />
        <View style={styles.atmosphereOne} />
        <View style={styles.atmosphereTwo} />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          {auth.authNotice ? (
            <View style={styles.noticeCard}>
              <CircleCheck color={theme.colors.tertiary} size={20} />
              <View style={styles.noticeCopy}>
                <Text style={styles.noticeTitle}>{t("welcome.success")}</Text>
                <Text style={styles.noticeText}>{auth.authNotice}</Text>
              </View>
            </View>
          ) : null}

          <Animated.View
            style={[
              styles.floatingCard,
              {
                opacity: fadeAnim,
                transform: [{ translateY: cardTranslateY }]
              }
            ]}
          >
            <BlurView pointerEvents="none" intensity={28} tint="light" style={StyleSheet.absoluteFill} />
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
              <Pressable
                accessibilityRole="button"
                onPress={goToStart}
                onPressIn={() => pressButton(0.95)}
                onPressOut={() => pressButton(1)}
                style={styles.primaryButtonShell}
              >
                <Animated.View style={[styles.primaryButton, { transform: [{ scale: buttonScale }] }]}>
                  <LinearGradient colors={["#8455EF", "#6B38D4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <Text style={styles.primaryButtonText}>{t("welcome.getStarted")}</Text>
                </Animated.View>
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
    backgroundColor: "#F5F0EB"
  },
  carouselContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    height: initialHeight * 0.62,
    overflow: "hidden"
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
  heroWash: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    height: 180
  },
  atmosphereOne: {
    position: "absolute",
    top: 70,
    right: -54,
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: "rgba(139,92,246,0.12)"
  },
  atmosphereTwo: {
    position: "absolute",
    bottom: 54,
    left: -58,
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: "rgba(252,165,165,0.16)"
  },
  safeArea: {
    flex: 1
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 24,
    paddingBottom: 34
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
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  noticeCopy: {
    flex: 1,
    gap: 2
  },
  noticeTitle: {
    color: "#1A1A2E",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: "rgba(0,0,0,0.6)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  floatingCard: {
    overflow: "hidden",
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    alignItems: "center",
    gap: 24,
    paddingHorizontal: 32,
    paddingVertical: 34,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    backgroundColor: "rgba(255,255,255,0.72)",
    shadowColor: "rgba(26,26,46,0.18)",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 10
  },
  brandBlock: {
    alignItems: "center",
    gap: 6
  },
  brand: {
    color: "#1A1A2E",
    fontSize: 30,
    fontWeight: "900",
    lineHeight: 36
  },
  brandAccent: {
    color: "#8455EF"
  },
  subtitle: {
    maxWidth: 286,
    color: "#494454",
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 24,
    textAlign: "center"
  },
  actions: {
    width: "100%",
    gap: 16
  },
  primaryButtonShell: {
    width: "100%",
    height: 56
  },
  primaryButton: {
    overflow: "hidden",
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 8
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22
  },
  loginButton: {
    alignItems: "center",
    paddingVertical: 4
  },
  loginText: {
    color: "rgba(26,26,46,0.62)",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
  },
  loginHighlight: {
    color: "#6B38D4",
    fontWeight: "900"
  },
  progressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  progressDotActive: {
    width: 24,
    height: 6,
    borderRadius: theme.radii.full,
    backgroundColor: "#6B38D4"
  },
  progressDot: {
    width: 8,
    height: 6,
    borderRadius: theme.radii.full,
    backgroundColor: "#CBC3D7"
  },
  pressed: {
    opacity: 0.72
  }
});
