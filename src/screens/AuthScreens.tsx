import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Apple, ArrowLeft, Eye, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react-native";
import type { ReactNode } from "react";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen, Card, IconButton, ListRow, PrimaryButton, SecondaryButton } from "../components";
import { type SocialAuthProvider, useAuth } from "../data/auth";
import type { AuthStackParamList, RootStackParamList } from "../navigation";
import { theme } from "../theme";

type SignInProps = NativeStackScreenProps<AuthStackParamList, "SignIn">;
type SignUpProps = NativeStackScreenProps<AuthStackParamList, "SignUp">;
type ForgotPasswordProps = NativeStackScreenProps<AuthStackParamList, "ForgotPassword">;
type ResetPasswordProps = NativeStackScreenProps<AuthStackParamList, "ResetPassword">;
type EmailVerificationProps = NativeStackScreenProps<AuthStackParamList, "EmailVerification">;

export function SignInScreen({ navigation }: SignInProps) {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.signIn(email.trim(), password);
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  function setAuthMessage(nextMessage: string) {
    setMessage(nextMessage);
  }

  return (
    <AuthFormLayout
      eyebrow="Welcome back"
      title="Sign in to FitAI"
      subtitle="Continue your nutrition, movement, and coaching journey."
      message={message}
      footer={
        <View style={styles.footerActions}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ForgotPassword")}>
            <Text style={styles.linkText}>Forgot password?</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignUp")}>
            <Text style={styles.linkText}>Create account</Text>
          </Pressable>
        </View>
      }
    >
      <Card style={styles.formCard}>
        <AuthInput icon={<Mail color={theme.colors.onSurfaceVariant} size={20} />} label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry />
        <PrimaryButton disabled={!email.trim() || !password || submitting} onPress={submit}>
          {submitting ? "Signing in..." : "Sign In"}
        </PrimaryButton>
        <SocialAuthButtons onMessage={setAuthMessage} />
      </Card>
    </AuthFormLayout>
  );
}

export function SignUpScreen({ navigation }: SignUpProps) {
  const auth = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = Boolean(fullName.trim() && email.trim() && password.length >= 6 && confirmPassword.length >= 6 && !submitting);

  async function submit() {
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      await auth.signUp(email.trim(), password, fullName.trim());
      navigation.navigate("EmailVerification", { email: email.trim() });
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  function setAuthMessage(nextMessage: string) {
    setMessage(nextMessage);
  }

  return (
    <AuthFormLayout
      eyebrow="Start secure"
      title="Create your FitAI account"
      subtitle="Your profile personalizes calories, workouts, reports, and coaching."
      message={message}
      onBack={() => navigation.goBack()}
      footer={
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SignIn")}>
          <Text style={styles.linkText}>I already have an account</Text>
        </Pressable>
      }
    >
      <Card style={styles.formCard}>
        <AuthInput icon={<UserRound color={theme.colors.onSurfaceVariant} size={20} />} label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" autoCapitalize="words" />
        <AuthInput icon={<Mail color={theme.colors.onSurfaceVariant} size={20} />} label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="Password" value={password} onChangeText={setPassword} placeholder="Minimum 6 characters" secureTextEntry />
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repeat password" secureTextEntry />
        <PrimaryButton disabled={!canSubmit} onPress={submit}>
          {submitting ? "Creating..." : "Create Account"}
        </PrimaryButton>
        <SocialAuthButtons onMessage={setAuthMessage} />
      </Card>
    </AuthFormLayout>
  );
}

export function ForgotPasswordScreen({ navigation }: ForgotPasswordProps) {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.resetPassword(email.trim());
      setMessage("Password reset email sent. Check your inbox for the secure reset link.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormLayout
      eyebrow="Account recovery"
      title="Reset your password"
      subtitle="We will send a secure reset link to your email."
      message={message}
      onBack={() => navigation.goBack()}
    >
      <Card style={styles.formCard}>
        <AuthInput icon={<Mail color={theme.colors.onSurfaceVariant} size={20} />} label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <PrimaryButton disabled={!email.trim() || submitting} onPress={submit}>
          {submitting ? "Sending..." : "Send Reset Link"}
        </PrimaryButton>
        <SecondaryButton onPress={() => navigation.navigate("SignIn")}>Back to Sign In</SecondaryButton>
      </Card>
    </AuthFormLayout>
  );
}

export function ResetPasswordScreen({ navigation }: ResetPasswordProps) {
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState(
    auth.recoveringPassword
      ? "Enter a new password for your FitAI account."
      : "Open the secure reset link from your email, then enter a new password here."
  );
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = Boolean(password.length >= 6 && confirmPassword.length >= 6 && !submitting);

  async function submit() {
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      await auth.updatePassword(password);
      setMessage("Password updated. You can now continue using FitAI.");
      navigation.navigate("SignIn");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormLayout
      eyebrow="Password recovery"
      title="Create a new password"
      subtitle="Choose a secure password with at least 6 characters."
      message={message}
      onBack={() => navigation.navigate("SignIn")}
    >
      <Card style={styles.formCard}>
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="New password" value={password} onChangeText={setPassword} placeholder="Minimum 6 characters" secureTextEntry />
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repeat password" secureTextEntry />
        <PrimaryButton disabled={!canSubmit} onPress={submit}>
          {submitting ? "Updating..." : "Update Password"}
        </PrimaryButton>
        <SecondaryButton onPress={() => navigation.navigate("SignIn")}>Back to Sign In</SecondaryButton>
      </Card>
    </AuthFormLayout>
  );
}

export function EmailVerificationScreen({ navigation, route }: EmailVerificationProps) {
  const auth = useAuth();
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const initialEmail = route.params?.email ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [message, setMessage] = useState("Check your email to verify your FitAI account.");
  const [submitting, setSubmitting] = useState(false);

  async function resend() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.resendVerification(email.trim());
      setMessage("Verification email resent. Check your inbox.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormLayout
      eyebrow="Verify email"
      title="Check your inbox"
      subtitle="Supabase may require email verification before sign in."
      message={message}
      onBack={() => navigation.goBack()}
    >
      <Card style={styles.formCard}>
        <ListRow icon={ShieldCheck} title="Secure verification" subtitle="Open the email from Supabase, then return to FitAI." />
        <View style={styles.divider} />
        <AuthInput icon={<Mail color={theme.colors.onSurfaceVariant} size={20} />} label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <PrimaryButton disabled={!email.trim() || submitting} onPress={resend}>
          {submitting ? "Sending..." : "Resend Verification"}
        </PrimaryButton>
        <SecondaryButton onPress={() => navigation.navigate("SignIn")}>Already Verified? Sign In</SecondaryButton>
      </Card>

      <Card>
        <ListRow icon={Eye} title="Preview mode" subtitle="Temporarily open the app without auth while developing." onPress={() => rootNavigation?.replace("Main")} />
      </Card>
    </AuthFormLayout>
  );
}

function AuthFormLayout({
  eyebrow,
  title,
  subtitle,
  message,
  children,
  footer,
  onBack
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  message: string;
  children: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
}) {
  return (
    <AppScreen contentStyle={styles.screen}>
      {onBack ? (
        <View style={styles.backRow}>
          <IconButton icon={ArrowLeft} label="Go back" color={theme.colors.primary} onPress={onBack} />
        </View>
      ) : null}

      <View style={styles.header}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {children}
      {footer}
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </AppScreen>
  );
}

function AuthInput({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  autoCapitalize,
  keyboardType
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  keyboardType?: "default" | "email-address";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        {icon}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={`${theme.colors.onSurfaceVariant}88`}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          style={styles.input}
        />
      </View>
    </View>
  );
}

function SocialAuthButtons({ onMessage }: { onMessage: (message: string) => void }) {
  const auth = useAuth();
  const [providerSubmitting, setProviderSubmitting] = useState<SocialAuthProvider | undefined>();

  async function submit(provider: SocialAuthProvider) {
    setProviderSubmitting(provider);
    onMessage("");

    try {
      await auth.signInWithProvider(provider);
    } catch (error) {
      onMessage(getErrorMessage(error));
    } finally {
      setProviderSubmitting(undefined);
    }
  }

  return (
    <View style={styles.socialWrap}>
      <View style={styles.orRow}>
        <View style={styles.orLine} />
        <Text style={styles.orText}>or continue with</Text>
        <View style={styles.orLine} />
      </View>
      <View style={styles.socialGrid}>
        <SocialButton
          icon={<Text style={styles.googleGlyph}>G</Text>}
          label={providerSubmitting === "google" ? "Opening..." : "Google"}
          disabled={Boolean(providerSubmitting)}
          onPress={() => submit("google")}
        />
        <SocialButton
          icon={<Apple color={theme.colors.onSurface} size={18} />}
          label={providerSubmitting === "apple" ? "Opening..." : "Apple"}
          disabled={Boolean(providerSubmitting)}
          onPress={() => submit("apple")}
        />
      </View>
    </View>
  );
}

function SocialButton({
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
      style={({ pressed }) => [styles.socialButton, pressed && !disabled && styles.socialPressed, disabled && styles.socialDisabled]}
    >
      {icon}
      <Text style={styles.socialButtonText}>{label}</Text>
    </Pressable>
  );
}

function getErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Authentication failed.";

  if (message.toLowerCase().includes("rate limit") || message.includes("429")) {
    return "Supabase email limit reached. Please wait a few minutes before requesting another email.";
  }

  return message;
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: theme.spacing.lg
  },
  backRow: {
    alignItems: "flex-start"
  },
  header: {
    gap: theme.spacing.sm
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
  formCard: {
    gap: theme.spacing.md
  },
  field: {
    gap: theme.spacing.xs
  },
  fieldLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  inputWrap: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  input: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  socialWrap: {
    gap: theme.spacing.md
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  orText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  socialGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  socialButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  socialButtonText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  googleGlyph: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  socialPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }]
  },
  socialDisabled: {
    opacity: 0.5
  },
  message: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  footerActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  linkText: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
