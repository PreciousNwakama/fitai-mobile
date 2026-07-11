import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { Eye, LockKeyhole, Mail, ShieldCheck } from "lucide-react-native";
import type { ReactNode } from "react";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen, Card, ListRow, PrimaryButton, SecondaryButton } from "../components";
import { useAuth } from "../data/auth";
import type { AuthStackParamList, RootStackParamList } from "../navigation";
import { theme } from "../theme";

type SignInProps = NativeStackScreenProps<AuthStackParamList, "SignIn">;
type SignUpProps = NativeStackScreenProps<AuthStackParamList, "SignUp">;

export function SignInScreen({ navigation }: SignInProps) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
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
      rootNavigation?.replace("Main");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormLayout
      eyebrow="Welcome back"
      title="Sign in to FitAI"
      subtitle="Supabase authentication is wired here. Add credentials to .env to enable real sign-in."
      email={email}
      password={password}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      message={message}
      primaryLabel={submitting ? "Signing in..." : "Sign In"}
      onPrimaryPress={submit}
      secondaryLabel="Create an account"
      onSecondaryPress={() => navigation.navigate("SignUp")}
      onPreviewPress={() => rootNavigation?.replace("Main")}
    />
  );
}

export function SignUpScreen({ navigation }: SignUpProps) {
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(auth.configMessage);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setMessage("");

    try {
      await auth.signUp(email.trim(), password);
      setMessage("Account created. Check your email if confirmation is enabled, then continue to the app.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormLayout
      eyebrow="Start secure"
      title="Create your account"
      subtitle="Email/password signup is prepared for Supabase Auth."
      email={email}
      password={password}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      message={message}
      primaryLabel={submitting ? "Creating..." : "Create Account"}
      onPrimaryPress={submit}
      secondaryLabel="I already have an account"
      onSecondaryPress={() => navigation.navigate("SignIn")}
      onPreviewPress={() => rootNavigation?.replace("Main")}
    />
  );
}

function AuthFormLayout({
  eyebrow,
  title,
  subtitle,
  email,
  password,
  onEmailChange,
  onPasswordChange,
  message,
  primaryLabel,
  onPrimaryPress,
  secondaryLabel,
  onSecondaryPress,
  onPreviewPress
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  email: string;
  password: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  message: string;
  primaryLabel: string;
  onPrimaryPress: () => void;
  secondaryLabel: string;
  onSecondaryPress: () => void;
  onPreviewPress: () => void;
}) {
  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <Card style={styles.formCard}>
        <AuthInput icon={<Mail color={theme.colors.onSurfaceVariant} size={20} />} label="Email" value={email} onChangeText={onEmailChange} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <AuthInput icon={<LockKeyhole color={theme.colors.onSurfaceVariant} size={20} />} label="Password" value={password} onChangeText={onPasswordChange} placeholder="Minimum 6 characters" secureTextEntry />
        <PrimaryButton onPress={onPrimaryPress}>{primaryLabel}</PrimaryButton>
        <SecondaryButton onPress={onSecondaryPress}>{secondaryLabel}</SecondaryButton>
      </Card>

      <Card>
        <ListRow icon={ShieldCheck} title="Session persistence" subtitle="Supabase sessions persist through AsyncStorage once credentials are configured." />
        <View style={styles.divider} />
        <ListRow icon={Eye} title="Preview without backend" subtitle="Use this while Supabase project credentials are not added yet." onPress={onPreviewPress} />
      </Card>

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

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Authentication failed.";
}

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: theme.spacing.lg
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
  message: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  }
});
