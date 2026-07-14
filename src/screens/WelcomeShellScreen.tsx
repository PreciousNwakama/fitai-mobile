import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { CircleCheck } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Easing, Image, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { theme } from "../theme";
import type { AuthStackParamList, RootStackParamList } from "../navigation";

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
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((current) => (current + 1) % welcomeImages.length);
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let mounted = true;
    const cycleHeight = initialHeight * welcomeImages.length;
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

  function skipToPreview() {
    auth.clearAuthNotice();
    rootNavigation?.navigate("Main", { screen: "Today" });
  }

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      <View style={styles.carouselContainer}>
        <Animated.View
          style={[
            styles.carouselTrack,
            {
              height: initialHeight * welcomeBackgroundImages.length,
              transform: [{ translateY: scrollY }]
            }
          ]}
        >
          {welcomeBackgroundImages.map((image, index) => (
            <View key={`${image}-${index}`} style={[styles.carouselSlide, { width: initialWidth, height: initialHeight }]}>
              <Image source={{ uri: image }} resizeMode="cover" style={styles.backgroundImage} />
            </View>
          ))}
        </Animated.View>
        <LinearGradient
          colors={["rgba(10,10,26,0.86)", "rgba(10,10,26,0.38)", "rgba(10,10,26,0.62)", "rgba(10,10,26,0.9)"]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <Pressable accessibilityRole="button" onPress={skipToPreview} style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}>
          <Text style={styles.skipText}>{t("common.skip")}</Text>
        </Pressable>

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

          <View style={styles.floatingCard}>
            <BlurView pointerEvents="none" intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.brandBlock}>
              <Text style={styles.brand}>
                Fit<Text style={styles.brandAccent}>AI</Text>
              </Text>
              <Text style={styles.subtitle}>{t("welcome.subtitle")}</Text>
            </View>

            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={goToStart} style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
                <LinearGradient colors={["#6c3ce1", "#4a28a3"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text style={styles.primaryButtonText}>{t("welcome.getStarted")}</Text>
              </Pressable>

              <Pressable accessibilityRole="button" onPress={goToSignIn} style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}>
                <Text style={styles.loginText}>
                  {t("welcome.loginPrompt")} <Text style={styles.loginHighlight}>{t("welcome.login")}</Text>
                </Text>
              </Pressable>
            </View>

            <View style={styles.progressDots}>
              <View style={styles.progressDotActive} />
              <View style={styles.progressDot} />
              <View style={styles.progressDot} />
            </View>
          </View>
        </View>

        <View style={styles.carouselDots}>
          {welcomeImages.map((image, index) => (
            <View key={image} style={[styles.carouselDot, currentImageIndex === index ? styles.carouselDotActive : styles.carouselDotInactive]} />
          ))}
        </View>

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  carouselContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
  safeArea: {
    flex: 1
  },
  skipButton: {
    position: "absolute",
    top: 18,
    right: 24,
    zIndex: 10,
    padding: theme.spacing.sm
  },
  skipText: {
    color: "#ffffff",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight,
    opacity: 0.9
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingBottom: 56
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
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(20,18,27,0.82)"
  },
  noticeCopy: {
    flex: 1,
    gap: 2
  },
  noticeTitle: {
    color: "#ffffff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  noticeText: {
    color: "rgba(231,224,238,0.78)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  floatingCard: {
    overflow: "hidden",
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    alignItems: "center",
    gap: 28,
    paddingHorizontal: 32,
    paddingVertical: 36,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(10,10,26,0.62)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.58,
    shadowRadius: 34,
    elevation: 16
  },
  brandBlock: {
    alignItems: "center",
    gap: theme.spacing.sm
  },
  brand: {
    color: "#ffffff",
    fontSize: 44,
    fontWeight: "900",
    lineHeight: 52,
    letterSpacing: -0.5
  },
  brandAccent: {
    color: "#6c3ce1"
  },
  subtitle: {
    maxWidth: 260,
    color: "#cbc3d7",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: 25,
    textAlign: "center"
  },
  actions: {
    width: "100%",
    gap: 18
  },
  primaryButton: {
    overflow: "hidden",
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 26,
    elevation: 12
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  loginButton: {
    alignItems: "center",
    paddingVertical: theme.spacing.xs
  },
  loginText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  loginHighlight: {
    color: "#ffffff"
  },
  progressDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  progressDotActive: {
    width: 32,
    height: 4,
    borderRadius: theme.radii.full,
    backgroundColor: "#6c3ce1"
  },
  progressDot: {
    width: 8,
    height: 4,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.2)"
  },
  carouselDots: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 112,
    zIndex: 5,
    flexDirection: "row",
    justifyContent: "center",
    gap: theme.spacing.sm
  },
  carouselDot: {
    height: 4,
    borderRadius: theme.radii.full
  },
  carouselDotActive: {
    width: 24,
    backgroundColor: "#6c3ce1"
  },
  carouselDotInactive: {
    width: 8,
    backgroundColor: "rgba(255,255,255,0.22)"
  },
  pressed: {
    opacity: 0.78
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
