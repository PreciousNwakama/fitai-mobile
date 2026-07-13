import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bot, CircleCheck } from "lucide-react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import { theme } from "../theme";
import type { AuthStackParamList } from "../navigation";

type Props = NativeStackScreenProps<AuthStackParamList, "Welcome">;

const welcomeImages = {
  runner: "https://lh3.googleusercontent.com/aida/AP1WRLvTgKAFeW2rqs_bPYVZtiepziyQx440cgFA0zPWg-F8p6POj118kmKJKeUPy5KRaWt1zEousqTTuX7db7CgCiikn_pwyKDK0yw9dW3RpRrcVa5WYCewGIlyVV1pkikGttkyc-VVqNI59kgg9mUZjG45Wp-HGdHTMl_jslxZPUKZ-Zs8fVuKAt_roImpX-R2Y6J2wlV7oWqtMoaNJXRX1fOmHxhQb0TtbDM7hoSWzEbgD4b4wHwHqoVBDX4",
  meal: "https://lh3.googleusercontent.com/aida/AP1WRLskQeTp7B-oz7K5nYBiBPuz88d3s1upbyFRsFtgmtDzntJh9L48XI-DdfWQN8aRplHWf3oC_n26A3Go2FQhWdCk2MvTDIb1SDMPpr5kFmiYQDXDluBjJvrXaccwfJ479OE0exNe-ybyMaKB8GBs1fUXAtpdMLaSbV9283ykq4vyzpP_j1TuMSrT2nErvlZEkFjaSL0lSnubeEWYw89KgWega3uOIHniS8ALeGL30wjy8GReUEEKc_PqrAM"
};

export function WelcomeShellScreen({ navigation }: Props) {
  const auth = useAuth();

  function goToStart() {
    auth.clearAuthNotice();
    navigation.navigate(auth.user ? "Onboarding" : "SignUp");
  }

  function goToSignIn() {
    auth.clearAuthNotice();
    navigation.navigate("SignIn");
  }

  return (
    <View style={styles.root}>
      <View style={styles.background}>
        <Image source={{ uri: welcomeImages.runner }} resizeMode="cover" style={styles.heroImage} />
        <Image source={{ uri: welcomeImages.meal }} resizeMode="cover" style={styles.mealImage} />
        <LinearGradient colors={["rgba(0,0,0,0.56)", "rgba(10,10,26,0.2)", "rgba(0,0,0,0.86)"]} style={StyleSheet.absoluteFill} />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={goToSignIn} style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          {auth.authNotice ? (
            <View style={styles.noticeCard}>
              <CircleCheck color={theme.colors.tertiary} size={20} />
              <View style={styles.noticeCopy}>
                <Text style={styles.noticeTitle}>Success</Text>
                <Text style={styles.noticeText}>{auth.authNotice}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.floatingCard}>
            <BlurView pointerEvents="none" intensity={34} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.brandBlock}>
              <Text style={styles.brand}>
                Fit<Text style={styles.brandAccent}>AI</Text>
              </Text>
              <Text style={styles.subtitle}>Your All-in-One Health & Fitness Companion</Text>
            </View>

            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={goToStart} style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
                <LinearGradient colors={["#7b3ff2", "#5b2dc4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text style={styles.primaryButtonText}>Get Started</Text>
              </Pressable>

              <Pressable accessibilityRole="button" onPress={goToSignIn} style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}>
                <Text style={styles.loginText}>Already have an account? Log In</Text>
              </Pressable>
            </View>

            <View style={styles.dots}>
              <View style={styles.activeDot} />
              <View style={styles.dot} />
              <View style={styles.dot} />
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Pressable accessibilityRole="button" onPress={goToStart} style={({ pressed }) => [styles.aiOrb, pressed && styles.buttonPressed]}>
            <View style={styles.aiGlow} />
            <Bot color="#ffffff" size={27} />
          </Pressable>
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
  background: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden"
  },
  heroImage: {
    width: "100%",
    height: "58%"
  },
  mealImage: {
    width: "100%",
    height: "48%",
    marginTop: -18
  },
  safeArea: {
    flex: 1
  },
  header: {
    minHeight: 56,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg
  },
  skipButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  skipText: {
    color: "#ffffff",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.containerPadding
  },
  noticeCard: {
    position: "absolute",
    top: theme.spacing.md,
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
    alignItems: "center",
    gap: theme.spacing.xl,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing["2xl"],
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(10,10,26,0.66)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.46,
    shadowRadius: 34,
    elevation: 12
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
    letterSpacing: -1.4
  },
  brandAccent: {
    color: "#7b3ff2"
  },
  subtitle: {
    maxWidth: 260,
    color: "rgba(231,224,238,0.78)",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: 26,
    textAlign: "center"
  },
  actions: {
    width: "100%",
    gap: theme.spacing.md
  },
  primaryButton: {
    overflow: "hidden",
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.42,
    shadowRadius: 22,
    elevation: 9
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
    color: "rgba(255,255,255,0.72)",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  activeDot: {
    width: 42,
    height: 5,
    borderRadius: theme.radii.full,
    backgroundColor: "#7b3ff2"
  },
  dot: {
    width: 10,
    height: 5,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.2)"
  },
  footer: {
    minHeight: 92,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl
  },
  aiOrb: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(108,60,225,0.82)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.52,
    shadowRadius: 22,
    elevation: 10
  },
  aiGlow: {
    position: "absolute",
    top: -8,
    right: -8,
    bottom: -8,
    left: -8,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(108,60,225,0.22)"
  },
  pressed: {
    opacity: 0.78
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }]
  }
});
