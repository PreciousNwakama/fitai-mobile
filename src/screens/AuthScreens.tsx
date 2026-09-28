import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Apple, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react-native";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { type SocialAuthProvider, useAuth } from "../data/auth";
import type { AuthStackParamList } from "../navigation";

const fitaiBrandMark = require("../../assets/brand-mark.png");

type SignInProps = NativeStackScreenProps<AuthStackParamList, "SignIn">;
type SignUpProps = NativeStackScreenProps<AuthStackParamList, "SignUp">;
type ForgotPasswordProps = NativeStackScreenProps<AuthStackParamList, "ForgotPassword">;
type ResetPasswordProps = NativeStackScreenProps<AuthStackParamList, "ResetPassword">;
type EmailVerificationProps = NativeStackScreenProps<AuthStackParamList, "EmailVerification">;

export function SignInScreen({ navigation }: SignInProps) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.signIn(email.trim(), password);
    } catch (error) {
      setMessage(getErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  function setAuthMessage(nextMessage: string) {
    setMessage(nextMessage);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.signupRoot}>
      <SafeAreaView style={styles.signupSafe}>
        <ScrollView contentContainerStyle={styles.signupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.signupCard}>
            <View style={styles.signinSecureRow}>
              <View style={styles.signupSecureTag}>
                <ShieldCheck color="#1f3a7a" size={12} />
                <Text style={styles.signupSecureText}>{t("auth.secureAccess", { defaultValue: "Secure access" })}</Text>
              </View>
            </View>

            <View style={styles.signupBrand}>
              <Image source={fitaiBrandMark} style={styles.signupBrandIcon} resizeMode="contain" />
              <Text style={styles.signupBrandText}>Peefit</Text>
            </View>

            <View style={styles.signupSubhead}>
              <Text style={styles.signupSubheadTitle}>{t("auth.welcomeBack", { defaultValue: "Welcome Back" })}</Text>
              <Text style={styles.signupSubheadText}>{t("auth.signInSubtitle", { defaultValue: "Continue your nutrition, movement, and coaching journey." })}</Text>
            </View>

            <LightAuthMessage message={message} />

            <View style={styles.signupForm}>
              <LightAuthInput
                icon={<Mail color="#4a5a7a" size={16} />}
                label={t("auth.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("auth.emailPlaceholder", { defaultValue: "you@example.com" })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <LightAuthInput
                icon={<LockKeyhole color="#4a5a7a" size={16} />}
                label={t("auth.password")}
                value={password}
                onChangeText={setPassword}
                placeholder={t("auth.passwordPlaceholder", { defaultValue: "Your password" })}
                secureTextEntry={!passwordVisible}
                rightElement={
                  <Pressable accessibilityRole="button" accessibilityLabel={t("auth.togglePassword", { defaultValue: "Toggle password visibility" })} onPress={() => setPasswordVisible((visible) => !visible)} hitSlop={10}>
                    {passwordVisible ? <Eye color="#a3b3d6" size={18} /> : <EyeOff color="#a3b3d6" size={18} />}
                  </Pressable>
                }
              />

              <View style={styles.signinForgotRow}>
                <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ForgotPassword")}>
                  <Text style={styles.signupInlineLink}>{t("auth.forgotPassword")}</Text>
                </Pressable>
              </View>

              <Pressable accessibilityRole="button" disabled={!email.trim() || !password || submitting} onPress={submit} style={({ pressed }) => [styles.signupPrimaryButton, pressed && email.trim() && password && !submitting && styles.signupPrimaryPressed, (!email.trim() || !password || submitting) && styles.signupButtonDisabled]}>
                <Text style={styles.signupPrimaryText}>{submitting ? t("auth.signingIn", { defaultValue: "Signing in..." }) : t("auth.signIn")}</Text>
                <ArrowRight color="#ffffff" size={16} />
              </Pressable>
            </View>

            <LightSocialAuthButtons onMessage={setAuthMessage} />

            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignUp")} style={styles.signupLoginLink}>
              <Text style={styles.signupLoginText}>
                {t("auth.noAccountPrompt", { defaultValue: "Don't have an account?" })} <Text style={styles.signupLoginHighlight}>{t("auth.signUp", { defaultValue: "Sign Up" })}</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function SignUpScreen({ navigation }: SignUpProps) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);
  const normalizedEmail = email.trim().toLowerCase();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const canSubmit = Boolean(fullName.trim() && isEmailValid && password.length >= 6 && confirmPassword.length >= 6 && !submitting);

  async function submit() {
    if (submitInFlight.current) {
      return;
    }

    if (!fullName.trim()) {
      setMessage(t("auth.nameRequired", { defaultValue: "Please enter your full name." }));
      return;
    }

    if (!isEmailValid) {
      setMessage(t("auth.validEmailRequired", { defaultValue: "Please enter a valid email address." }));
      return;
    }

    if (password.length < 6) {
      setMessage(t("auth.passwordTooShort", { defaultValue: "Password must be at least 6 characters." }));
      return;
    }

    if (password !== confirmPassword) {
      setMessage(t("auth.passwordsDoNotMatch", { defaultValue: "Passwords do not match." }));
      return;
    }

    submitInFlight.current = true;
    setSubmitting(true);
    setMessage("");

    try {
      const signUpResult = await auth.signUp(normalizedEmail, password, fullName.trim());
      setMessage(t("auth.accountCreated", { defaultValue: "Account created. Check your email if verification is required." }));

      if (signUpResult === "authenticated") {
        return;
      }

      navigation.navigate("EmailVerification", { email: normalizedEmail });
    } catch (error) {
      setMessage(getErrorMessage(t, error));
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  function setAuthMessage(nextMessage: string) {
    setMessage(nextMessage);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.signupRoot}>
      <SafeAreaView style={styles.signupSafe}>
        <ScrollView contentContainerStyle={styles.signupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.signupCard}>
            <View style={styles.signupTopRow}>
              <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.signupBackButton, pressed && styles.signupPressed]}>
                <ArrowLeft color="#1a2b4f" size={18} />
              </Pressable>
              <View style={styles.signupSecureTag}>
                <ShieldCheck color="#1f3a7a" size={12} />
                <Text style={styles.signupSecureText}>{t("auth.startSecure", { defaultValue: "Start secure" })}</Text>
              </View>
            </View>

            <View style={styles.signupBrand}>
              <Image source={fitaiBrandMark} style={styles.signupBrandIcon} resizeMode="contain" />
              <Text style={styles.signupBrandText}>Peefit</Text>
            </View>

            <View style={styles.signupSubhead}>
              <Text style={styles.signupSubheadText}>{t("auth.signUpSubtitle", { defaultValue: "Your profile personalizes calories, workouts, reports, and coaching." })}</Text>
            </View>

            <LightAuthMessage message={message} />

            <View style={styles.signupForm}>
              <LightAuthInput
                icon={<UserRound color="#4a5a7a" size={16} />}
                label={t("auth.fullName")}
                value={fullName}
                onChangeText={setFullName}
                placeholder={t("auth.namePlaceholder", { defaultValue: "Your name" })}
                autoCapitalize="words"
              />
              <LightAuthInput
                icon={<Mail color="#4a5a7a" size={16} />}
                label={t("auth.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("auth.emailPlaceholder", { defaultValue: "you@example.com" })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <LightAuthInput
                icon={<LockKeyhole color="#4a5a7a" size={16} />}
                label={t("auth.password")}
                value={password}
                onChangeText={setPassword}
                placeholder={t("auth.minimumPassword", { defaultValue: "Minimum 6 characters" })}
                secureTextEntry={!passwordVisible}
                rightElement={
                  <Pressable accessibilityRole="button" accessibilityLabel={t("auth.togglePassword", { defaultValue: "Toggle password visibility" })} onPress={() => setPasswordVisible((visible) => !visible)} hitSlop={10}>
                    {passwordVisible ? <Eye color="#a3b3d6" size={18} /> : <EyeOff color="#a3b3d6" size={18} />}
                  </Pressable>
                }
                hint={t("auth.minimumPasswordHint", { defaultValue: "at least 6 characters" })}
              />
              <LightAuthInput
                icon={<CheckCircle2 color="#4a5a7a" size={16} />}
                label={t("auth.confirmPassword")}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={t("auth.repeatPassword", { defaultValue: "Repeat password" })}
                secureTextEntry={!passwordVisible}
              />

              <Pressable accessibilityRole="button" disabled={submitting} onPress={submit} style={({ pressed }) => [styles.signupPrimaryButton, pressed && !submitting && styles.signupPrimaryPressed, submitting && styles.signupButtonDisabled]}>
                <Text style={styles.signupPrimaryText}>{submitting ? t("auth.creating", { defaultValue: "Creating..." }) : t("auth.createAccount", { defaultValue: "Create Account" })}</Text>
                <ArrowRight color="#ffffff" size={16} />
              </Pressable>
            </View>

            <LightSocialAuthButtons onMessage={setAuthMessage} />

            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")} style={styles.signupLoginLink}>
              <Text style={styles.signupLoginText}>
                {t("welcome.loginPrompt", { defaultValue: "Already have an account?" })} <Text style={styles.signupLoginHighlight}>{t("welcome.login", { defaultValue: "Log In" })}</Text>
              </Text>
            </Pressable>

            <View style={styles.signupTrustNote}>
              <CheckCircle2 color="#7b9be0" size={12} />
              <Text style={styles.signupTrustText}>{t("auth.secureLightFit", { defaultValue: "secure - light - fit" })}</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function ForgotPasswordScreen({ navigation }: ForgotPasswordProps) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.resetPassword(email.trim());
      setMessage(t("auth.resetEmailSent", { defaultValue: "Password reset email sent. Check your inbox for the secure reset link." }));
    } catch (error) {
      setMessage(getErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.signupRoot}>
      <SafeAreaView style={styles.signupSafe}>
        <ScrollView contentContainerStyle={styles.signupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.signupCard}>
            <View style={styles.signupTopRow}>
              <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.signupBackButton, pressed && styles.signupPressed]}>
                <ArrowLeft color="#1a2b4f" size={18} />
              </Pressable>
              <View style={styles.signupSecureTag}>
                <ShieldCheck color="#1f3a7a" size={12} />
                <Text style={styles.signupSecureText}>{t("auth.accountRecovery", { defaultValue: "Account recovery" })}</Text>
              </View>
            </View>

            <View style={styles.signupBrand}>
              <Image source={fitaiBrandMark} style={styles.signupBrandIcon} resizeMode="contain" />
              <Text style={styles.signupBrandText}>Peefit</Text>
            </View>

            <View style={styles.signupSubhead}>
              <Text style={styles.signupSubheadTitle}>{t("auth.resetPasswordTitle", { defaultValue: "Reset Password" })}</Text>
              <Text style={styles.signupSubheadText}>{t("auth.resetPasswordSubtitle", { defaultValue: "We will send a secure reset link to your email." })}</Text>
            </View>

            <LightAuthMessage message={message} />

            <View style={styles.signupForm}>
              <LightAuthInput
                icon={<Mail color="#4a5a7a" size={16} />}
                label={t("auth.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("auth.emailPlaceholder", { defaultValue: "you@example.com" })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <Pressable accessibilityRole="button" disabled={!email.trim() || submitting} onPress={submit} style={({ pressed }) => [styles.signupPrimaryButton, pressed && email.trim() && !submitting && styles.signupPrimaryPressed, (!email.trim() || submitting) && styles.signupButtonDisabled]}>
                <Text style={styles.signupPrimaryText}>{submitting ? t("common.sending", { defaultValue: "Sending..." }) : t("auth.sendResetLink")}</Text>
                <ArrowRight color="#ffffff" size={16} />
              </Pressable>
            </View>

            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")} style={styles.signupLoginLink}>
              <Text style={styles.signupLoginText}>
                <Text style={styles.signupLoginHighlight}>{t("auth.backToSignIn", { defaultValue: "Back to Sign In" })}</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function ResetPasswordScreen({ navigation }: ResetPasswordProps) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState(
    auth.recoveringPassword
      ? t("auth.enterNewPassword", { defaultValue: "Enter a new password for your Peefit account." })
      : t("auth.openResetLink", { defaultValue: "Open the secure reset link from your email, then enter a new password here." })
  );
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = Boolean(password.length >= 6 && confirmPassword.length >= 6 && !submitting);

  async function submit() {
    if (password !== confirmPassword) {
      setMessage(t("auth.passwordsDoNotMatch", { defaultValue: "Passwords do not match." }));
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      await auth.updatePassword(password);
      setMessage(t("auth.passwordUpdated", { defaultValue: "Password updated. You can now continue using Peefit." }));
      navigation.navigate("SignIn");
    } catch (error) {
      setMessage(getErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.signupRoot}>
      <SafeAreaView style={styles.signupSafe}>
        <ScrollView contentContainerStyle={styles.signupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.signupCard}>
            <View style={styles.signupTopRow}>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")} style={({ pressed }) => [styles.signupBackButton, pressed && styles.signupPressed]}>
                <ArrowLeft color="#1a2b4f" size={18} />
              </Pressable>
              <View style={styles.signupSecureTag}>
                <ShieldCheck color="#1f3a7a" size={12} />
                <Text style={styles.signupSecureText}>{t("auth.passwordRecovery", { defaultValue: "Password recovery" })}</Text>
              </View>
            </View>

            <View style={styles.signupBrand}>
              <Image source={fitaiBrandMark} style={styles.signupBrandIcon} resizeMode="contain" />
              <Text style={styles.signupBrandText}>Peefit</Text>
            </View>

            <View style={styles.signupSubhead}>
              <Text style={styles.signupSubheadTitle}>{t("auth.createNewPassword", { defaultValue: "Create a new password" })}</Text>
              <Text style={styles.signupSubheadText}>{t("auth.createNewPasswordSubtitle", { defaultValue: "Choose a secure password with at least 6 characters." })}</Text>
            </View>

            <LightAuthMessage message={message} />

            <View style={styles.signupForm}>
              <LightAuthInput
                icon={<LockKeyhole color="#4a5a7a" size={16} />}
                label={t("auth.newPassword", { defaultValue: "New password" })}
                value={password}
                onChangeText={setPassword}
                placeholder={t("auth.minimumPassword", { defaultValue: "Minimum 6 characters" })}
                secureTextEntry={!passwordVisible}
                rightElement={
                  <Pressable accessibilityRole="button" accessibilityLabel={t("auth.togglePassword", { defaultValue: "Toggle password visibility" })} onPress={() => setPasswordVisible((visible) => !visible)} hitSlop={10}>
                    {passwordVisible ? <Eye color="#a3b3d6" size={18} /> : <EyeOff color="#a3b3d6" size={18} />}
                  </Pressable>
                }
              />
              <LightAuthInput
                icon={<CheckCircle2 color="#4a5a7a" size={16} />}
                label={t("auth.confirmPassword")}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={t("auth.repeatPassword", { defaultValue: "Repeat password" })}
                secureTextEntry={!passwordVisible}
              />
              <Pressable accessibilityRole="button" disabled={!canSubmit} onPress={submit} style={({ pressed }) => [styles.signupPrimaryButton, pressed && canSubmit && styles.signupPrimaryPressed, !canSubmit && styles.signupButtonDisabled]}>
                <Text style={styles.signupPrimaryText}>{submitting ? t("common.updating", { defaultValue: "Updating..." }) : t("auth.updatePassword", { defaultValue: "Update Password" })}</Text>
                <ArrowRight color="#ffffff" size={16} />
              </Pressable>
            </View>

            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")} style={styles.signupLoginLink}>
              <Text style={styles.signupLoginText}>
                <Text style={styles.signupLoginHighlight}>{t("auth.backToSignIn", { defaultValue: "Back to Sign In" })}</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function EmailVerificationScreen({ navigation, route }: EmailVerificationProps) {
  const { t } = useTranslation();
  const auth = useAuth();
  const initialEmail = route.params?.email ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [message, setMessage] = useState(t("auth.checkEmailVerify", { defaultValue: "Check your email to verify your Peefit account." }));
  const [submitting, setSubmitting] = useState(false);

  async function resend() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.resendVerification(email.trim());
      setMessage(t("auth.verificationResent", { defaultValue: "Verification email resent. Check your inbox." }));
    } catch (error) {
      setMessage(getErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.signupRoot}>
      <SafeAreaView style={styles.signupSafe}>
        <ScrollView contentContainerStyle={styles.signupScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.signupCard}>
            <View style={styles.signupTopRow}>
              <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.signupBackButton, pressed && styles.signupPressed]}>
                <ArrowLeft color="#1a2b4f" size={18} />
              </Pressable>
              <View style={styles.signupSecureTag}>
                <ShieldCheck color="#1f3a7a" size={12} />
                <Text style={styles.signupSecureText}>{t("auth.verifyEmail", { defaultValue: "Verify email" })}</Text>
              </View>
            </View>

            <View style={styles.signupBrand}>
              <Image source={fitaiBrandMark} style={styles.signupBrandIcon} resizeMode="contain" />
              <Text style={styles.signupBrandText}>Peefit</Text>
            </View>

            <View style={styles.signupSubhead}>
              <Text style={styles.signupSubheadTitle}>{t("auth.checkInbox", { defaultValue: "Check your inbox" })}</Text>
              <Text style={styles.signupSubheadText}>{t("auth.emailVerificationSubtitle", { defaultValue: "Verify your email address before signing in." })}</Text>
            </View>

            <LightAuthMessage message={message} />

            <View style={styles.lightInfoCard}>
              <View style={styles.lightInfoIcon}>
                <ShieldCheck color="#3b7cff" size={18} />
              </View>
              <View style={styles.lightInfoCopy}>
                <Text style={styles.lightInfoTitle}>{t("auth.secureVerification", { defaultValue: "Secure verification" })}</Text>
                <Text style={styles.lightInfoText}>{t("auth.secureVerificationSubtitle", { defaultValue: "Open the verification email, confirm your address, then return to Peefit." })}</Text>
              </View>
            </View>

            <View style={styles.signupForm}>
              <LightAuthInput
                icon={<Mail color="#4a5a7a" size={16} />}
                label={t("auth.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("auth.emailPlaceholder", { defaultValue: "you@example.com" })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <Pressable accessibilityRole="button" disabled={!email.trim() || submitting} onPress={resend} style={({ pressed }) => [styles.signupPrimaryButton, pressed && email.trim() && !submitting && styles.signupPrimaryPressed, (!email.trim() || submitting) && styles.signupButtonDisabled]}>
                <Text style={styles.signupPrimaryText}>{submitting ? t("common.sending", { defaultValue: "Sending..." }) : t("auth.resendVerification", { defaultValue: "Resend Verification" })}</Text>
                <ArrowRight color="#ffffff" size={16} />
              </Pressable>
            </View>

            <View style={styles.verifyActionStack}>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")} style={styles.signupLoginLink}>
                <Text style={styles.signupLoginText}>
                  <Text style={styles.signupLoginHighlight}>{t("auth.alreadyVerified")}</Text>
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function LightAuthInput({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
  rightElement,
  hint
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  keyboardType?: "default" | "email-address";
  rightElement?: ReactNode;
  hint?: string;
}) {
  return (
    <View style={styles.signupInputGroup}>
      <View style={styles.signupInputLabelRow}>
        {icon}
        <Text style={styles.signupInputLabel}>{label}</Text>
      </View>
      <View style={styles.signupInputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#b2bedb"
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          style={styles.signupInput}
        />
        {rightElement ? <View style={styles.signupInputRight}>{rightElement}</View> : null}
      </View>
      {hint ? <Text style={styles.signupHint}>- {hint}</Text> : null}
    </View>
  );
}

function LightAuthMessage({ message }: { message: string }) {
  if (!message) {
    return null;
  }

  return (
    <View style={styles.signupMessageBox}>
      <Text style={styles.signupMessage}>{message}</Text>
    </View>
  );
}

function LightSocialAuthButtons({ onMessage }: { onMessage: (message: string) => void }) {
  const { t } = useTranslation();
  const auth = useAuth();
  const [providerSubmitting, setProviderSubmitting] = useState<SocialAuthProvider | undefined>();
  const showGoogle = auth.socialProviders.google;
  const showApple = auth.socialProviders.apple && Platform.OS === "ios";

  if (!showGoogle && !showApple) return null;

  async function submit(provider: SocialAuthProvider) {
    setProviderSubmitting(provider);
    onMessage("");

    try {
      await auth.signInWithProvider(provider);
    } catch (error) {
      onMessage(getErrorMessage(t, error));
    } finally {
      setProviderSubmitting(undefined);
    }
  }

  return (
    <View style={styles.signupSocialWrap}>
      <View style={styles.signupDivider}>
        <View style={styles.signupDividerLine} />
        <Text style={styles.signupDividerText}>{t("auth.orContinueWith", { defaultValue: "or continue with" })}</Text>
        <View style={styles.signupDividerLine} />
      </View>
      <View style={styles.signupSocialRow}>
        {showGoogle ? <LightSocialButton
          icon={<Text style={styles.signupGoogleGlyph}>G</Text>}
          label={providerSubmitting === "google" ? t("common.opening", { defaultValue: "Opening..." }) : t("auth.google", { defaultValue: "Google" })}
          disabled={Boolean(providerSubmitting)}
          onPress={() => submit("google")}
        /> : null}
        {showApple ? <LightSocialButton
          icon={<Apple color="#1e1e1e" size={19} />}
          label={providerSubmitting === "apple" ? t("common.opening", { defaultValue: "Opening..." }) : t("auth.apple", { defaultValue: "Apple" })}
          disabled={Boolean(providerSubmitting)}
          onPress={() => submit("apple")}
        /> : null}
      </View>
    </View>
  );
}

function LightSocialButton({
  icon,
  label,
  disabled,
  onPress
}: {
  icon: ReactNode;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.signupSocialButton, pressed && !disabled && styles.signupPressed, disabled && styles.socialDisabled]}
    >
      {icon}
      <Text style={styles.signupSocialText}>{label}</Text>
    </Pressable>
  );
}

function getErrorMessage(t: ReturnType<typeof useTranslation>["t"], error: unknown) {
  const message = error instanceof Error ? error.message : t("auth.failed", { defaultValue: "Authentication failed." });
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials") || normalized.includes("invalid credentials")) {
    return t("auth.invalidCredentials", { defaultValue: "Invalid email or password. Please check your details and try again." });
  }

  const cooldownSeconds = message.match(/(?:after|in)\s+(\d+)\s+seconds?/i)?.[1];
  if (normalized.includes("security purposes") && cooldownSeconds) {
    return t("auth.emailCooldown", {
      defaultValue: `Please wait ${cooldownSeconds} seconds before requesting another verification email. Your first request may already be processing.`,
      seconds: cooldownSeconds
    });
  }

  if (normalized.includes("rate limit") || message.includes("429")) {
    return t("auth.rateLimit", { defaultValue: "Too many email requests were made. Please wait a few minutes, then try again." });
  }

  if (normalized.includes("provider is not enabled") || normalized.includes("unsupported provider")) {
    return t("auth.providerUnavailable", { defaultValue: "This sign-in option is temporarily unavailable. Please continue with email." });
  }

  if (normalized.includes("timed out") || normalized.includes("network request failed") || normalized.includes("fetch")) {
    return t("auth.networkTimeout", { defaultValue: "The network is taking too long. Please check your connection and try again." });
  }

  return message;
}

const styles = StyleSheet.create({
  signupRoot: {
    flex: 1,
    backgroundColor: "#f9fafc"
  },
  signupSafe: {
    flex: 1,
    backgroundColor: "#f9fafc"
  },
  signupScroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 28
  },
  signupCard: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    paddingHorizontal: 28,
    paddingTop: 30,
    paddingBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(230,235,245,0.72)",
    borderRadius: 40,
    backgroundColor: "#ffffff",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.08,
    shadowRadius: 40,
    elevation: 8
  },
  signupTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22
  },
  signinSecureRow: {
    alignItems: "flex-start",
    marginBottom: 22
  },
  signupBackButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e5ecf9",
    borderRadius: 18,
    backgroundColor: "#f6f9ff"
  },
  signupSecureTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "#d6e2fc",
    borderRadius: 999,
    backgroundColor: "#e9f0fe"
  },
  signupSecureText: {
    color: "#1f3a7a",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 12,
    textTransform: "uppercase"
  },
  signupBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 22
  },
  signupBrandIcon: {
    width: 48,
    height: 48
  },
  signupBrandText: {
    color: "#0b1a33",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    lineHeight: 34
  },
  signupSubhead: {
    paddingVertical: 13,
    paddingLeft: 14,
    paddingRight: 16,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: "#3b7cff",
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: "#f8faff"
  },
  signupSubheadText: {
    color: "#5b6987",
    fontSize: 14,
    fontWeight: "400",
    letterSpacing: -0.2,
    lineHeight: 21
  },
  signupSubheadTitle: {
    color: "#0b1a33",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
    lineHeight: 28,
    marginBottom: 3
  },
  signupForm: {
    gap: 16
  },
  signupMessageBox: {
    marginTop: -8,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "#d6e2fc",
    borderRadius: 18,
    backgroundColor: "#f8faff"
  },
  signupInputGroup: {
    gap: 6
  },
  signupInputLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingLeft: 2
  },
  signupInputLabel: {
    color: "#4a5a7a",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  signupInputWrap: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#e9edf5",
    borderRadius: 24,
    backgroundColor: "#fbfdff"
  },
  signupInput: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 16,
    color: "#141e33",
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 20
  },
  signupInputRight: {
    paddingRight: 18
  },
  signupHint: {
    paddingLeft: 12,
    color: "#8b9bbd",
    fontSize: 11,
    lineHeight: 14
  },
  signupPrimaryButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
    borderRadius: 40,
    backgroundColor: "#1a2b4f",
    shadowColor: "#1a2b4f",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 5
  },
  signupPrimaryText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
    lineHeight: 20
  },
  signupButtonDisabled: {
    opacity: 0.48
  },
  signupPrimaryPressed: {
    backgroundColor: "#0f1d3a",
    transform: [{ scale: 0.99 }]
  },
  signinForgotRow: {
    alignItems: "flex-end",
    marginTop: -4
  },
  signupInlineLink: {
    color: "#1a2b4f",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
    textDecorationColor: "#b7c7e9",
    textDecorationLine: "underline"
  },
  signupSocialWrap: {
    gap: 18,
    marginTop: 24
  },
  signupDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  signupDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#e2e8f2"
  },
  signupDividerText: {
    color: "#8b9bbd",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 12,
    textTransform: "uppercase"
  },
  signupSocialRow: {
    flexDirection: "row",
    gap: 12
  },
  signupSocialButton: {
    minHeight: 46,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: "#e5ecf9",
    borderRadius: 40,
    backgroundColor: "#f6f9ff"
  },
  signupSocialText: {
    color: "#1a2b4f",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18
  },
  signupGoogleGlyph: {
    width: 22,
    height: 22,
    overflow: "hidden",
    color: "#db4437",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22,
    textAlign: "center",
    borderRadius: 11,
    backgroundColor: "#ffffff"
  },
  signupPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  },
  socialDisabled: {
    opacity: 0.5
  },
  signupLoginLink: {
    alignItems: "center",
    marginTop: 22
  },
  signupLoginText: {
    color: "#54658a",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  },
  signupLoginHighlight: {
    color: "#1a2b4f",
    fontWeight: "900",
    textDecorationLine: "underline",
    textDecorationColor: "#b7c7e9"
  },
  signupMessage: {
    color: "#31466f",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
    textAlign: "left"
  },
  signupTrustNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#f0f4fe"
  },
  signupTrustText: {
    color: "#b1c0dd",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 12,
    textTransform: "uppercase"
  },
  lightInfoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e5ecf9",
    borderRadius: 22,
    backgroundColor: "#f8faff"
  },
  lightInfoIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#eef4ff"
  },
  lightInfoCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  lightInfoTitle: {
    color: "#0b1a33",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18
  },
  lightInfoText: {
    color: "#5b6987",
    fontSize: 12,
    lineHeight: 17
  },
  verifyActionStack: {
    gap: 14,
    marginTop: 4
  },
  lightPreviewButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#e5ecf9",
    borderRadius: 40,
    backgroundColor: "#f6f9ff"
  },
  lightPreviewText: {
    color: "#1a2b4f",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18
  }
});



