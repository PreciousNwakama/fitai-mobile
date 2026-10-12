import type { EmailOtpType, Provider, Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";

import { getAuthRedirectUrl, getEmailAuthRedirectUrl } from "../lib/authRedirect";
import { getEnabledSocialAuthProviders, getSupabaseConfigMessage, isSupabaseConfigured, supabase } from "../lib/supabase";
import { isAuthBypassEnabled, previewSession } from "../config/preview";
import { captureApiError, setCrashReportingUser } from "../services/CrashReportingService";
import { trackAppEvent } from "../services/EventTrackingService";
import { deliverPendingPushNotifications, setupNotifications, unregisterPushDevice, syncPushDeviceLanguage, resumePushRegistration } from "../services/NotificationService";
import {chatT} from "../utils/chatLocalization";
import i18n from "../i18n";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  recoveringPassword: boolean;
  authNotice?: string;
  isConfigured: boolean;
  configMessage: string;
  socialProviders: { google: boolean; apple: boolean };
  signIn: (email: string, password: string) => Promise<void>;
  signInWithProvider: (provider: SocialAuthProvider) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<"authenticated" | "verification">;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  clearAuthNotice: () => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
export type SocialAuthProvider = Extract<Provider, "apple" | "google">;

WebBrowser.maybeCompleteAuthSession();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(isAuthBypassEnabled ? previewSession : null);
  const [loading, setLoading] = useState(!isAuthBypassEnabled && isSupabaseConfigured);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | undefined>();
  const [socialProviders, setSocialProviders] = useState({ google: false, apple: false });

  useEffect(() => {
    let active = true;
    void getEnabledSocialAuthProviders().then((providers) => {
      if (active) setSocialProviders(providers);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (isAuthBypassEnabled) {
      setSession(previewSession);
      setLoading(false);
      return;
    }

    if (!supabase) {
      setLoading(false);
      return;
    }

    void withTimeout(supabase.auth.getSession(), 8000)
      .then(({ data }) => {
        setSession(data.session);
      })
      .catch((error) => {
        captureApiError(error, {
          service: "AuthProvider",
          operation: "getInitialSession"
        });
        setSession(null);
      })
      .finally(() => {
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveringPassword(true);
      }
      setLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user.id) return;
    resumePushRegistration(session.user.id);
    void setupNotifications(session.user.id).then(() => deliverPendingPushNotifications());
    const userId=session.user.id;
    const languageChanged=()=>{void syncPushDeviceLanguage(userId).catch(()=>undefined);};
    i18n.on('languageChanged',languageChanged);
    return()=>{i18n.off('languageChanged',languageChanged);};
  }, [session?.user.id]);

  useEffect(() => {
    if (isAuthBypassEnabled) {
      return;
    }

    if (!supabase) {
      return;
    }

    async function handleUrl(url: string | null) {
      if (!url) {
        return;
      }

      try {
        const result = await applyAuthUrl(url);
        if (result === "recovery") {
          setRecoveringPassword(true);
        }
      } catch (error) {
        captureApiError(error, {
          service: "AuthProvider",
          operation: "handleAuthRedirect"
        });
        setAuthNotice(getAuthErrorMessage(error));
      }
    }

    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleUrl(url);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    setCrashReportingUser(session?.user ?? null);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      recoveringPassword,
      authNotice,
      isConfigured: isAuthBypassEnabled || isSupabaseConfigured,
      configMessage: isAuthBypassEnabled ? "UI preview mode is active. Authentication is temporarily bypassed." : getSupabaseConfigMessage(),
      socialProviders,
      signIn: async (email, password) => {
        if (isAuthBypassEnabled) {
          setSession(previewSession);
          setAuthNotice(undefined);
          return;
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await withTimeout(supabase.auth.signInWithPassword({ email, password }), 15000);
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "signIn"
          });
          throw error;
        }

        setAuthNotice(undefined);
      },
      signInWithProvider: async (provider) => {
        if (isAuthBypassEnabled) {
          setSession(previewSession);
          setAuthNotice(undefined);
          return;
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const redirectTo = getAuthRedirectUrl("auth/callback");
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo,
            skipBrowserRedirect: Platform.OS !== "web"
          }
        });

        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "signInWithProvider",
            extra: { provider }
          });
          throw error;
        }

        if (Platform.OS !== "web" && data.url) {
          const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

          if (result.type === "success") {
            const authResult = await applyAuthUrl(result.url);
            if (authResult === "recovery") {
              setRecoveringPassword(true);
            }
            setAuthNotice(undefined);
          }
        }
      },
      signUp: async (email, password, fullName) => {
        if (isAuthBypassEnabled) {
          setSession({
            ...previewSession,
            user: {
              ...previewSession.user,
              email,
              user_metadata: {
                ...previewSession.user.user_metadata,
                full_name: fullName,
                name: fullName
              }
            }
          });
          setAuthNotice(undefined);
          return "authenticated";
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { data, error } = await withTimeout(
          supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: fullName
              },
              emailRedirectTo: getEmailAuthRedirectUrl("auth/verified")
            }
          }),
          20000
        );
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "signUp"
          });
          throw error;
        }

        void trackAppEvent(data.user?.id, "sign_up", {
          method: "email"
        });

        if (data.session) {
          setSession(data.session);
        }

        return data.session ? "authenticated" : "verification";
      },
      resetPassword: async (email) => {
        if (isAuthBypassEnabled) {
          setAuthNotice("Password reset is disabled in UI preview mode.");
          return;
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: getEmailAuthRedirectUrl("auth/reset-password")
        });
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "resetPassword"
          });
          throw error;
        }
      },
      updatePassword: async (password) => {
        if (isAuthBypassEnabled) {
          setRecoveringPassword(false);
          return;
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "updatePassword"
          });
          throw error;
        }

        setRecoveringPassword(false);
      },
      resendVerification: async (email) => {
        if (isAuthBypassEnabled) {
          setAuthNotice("Email verification is disabled in UI preview mode.");
          return;
        }

        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: {
            emailRedirectTo: getEmailAuthRedirectUrl("auth/verified")
          }
        });
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "resendVerification"
          });
          throw error;
        }
      },
      clearAuthNotice: () => {
        setAuthNotice(undefined);
      },
      signOut: async () => {
        if (isAuthBypassEnabled) {
          setSession(previewSession);
          setAuthNotice("Sign out is disabled in UI preview mode.");
          return;
        }

        if (!supabase) {
          setSession(null);
          return;
        }

        if (session?.user.id) {
          try { await unregisterPushDevice(session.user.id); }
          catch { throw Error(chatT("tryAgain")); }
        }
        const { error } = await supabase.auth.signOut();
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "signOut"
          });
          throw error;
        }
      },
      deleteAccount: async () => {
        if (isAuthBypassEnabled) {
          setAuthNotice("Account deletion is disabled in UI preview mode.");
          return;
        }

        if (!supabase) {
          setSession(null);
          return;
        }

        const { error } = await supabase.functions.invoke("delete-account", {
          method: "POST"
        });
        if (error) {
          captureApiError(error, {
            service: "AuthProvider",
            operation: "deleteAccount",
            endpoint: "delete-account"
          });
          throw error;
        }

        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          captureApiError(signOutError, {
            service: "AuthProvider",
            operation: "signOutAfterDelete"
          });
          throw signOutError;
        }

        setAuthNotice("Your account was deleted successfully. You have been returned to the Peefit home screen.");
      }
    }),
    [authNotice, loading, recoveringPassword, session, socialProviders]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

async function applyAuthUrl(url: string) {
  if (!supabase) {
    return "ignored";
  }

  const params = getAuthParams(url);
  const errorDescription = getParam(params, "error_description");
  const accessToken = getParam(params, "access_token");
  const refreshToken = getParam(params, "refresh_token");
  const tokenHash = getParam(params, "token_hash");
  const code = getParam(params, "code");
  const type = getParam(params, "type") as EmailOtpType | undefined;

  if (errorDescription) {
    throw new Error(errorDescription.replace(/\+/g, " "));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      throw error;
    }

    return "authenticated";
  }

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });

    if (error) {
      throw error;
    }

    return type === "recovery" ? "recovery" : "authenticated";
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type
    });

    if (error) {
      throw error;
    }

    return type === "recovery" ? "recovery" : "authenticated";
  }

  return "ignored";
}

function getAuthParams(url: string) {
  const params = new URLSearchParams();

  try {
    const parsedUrl = new URL(url);
    parsedUrl.searchParams.forEach((value, key) => params.set(key, value));
    const hash = parsedUrl.hash.replace(/^#/, "");

    if (hash) {
      new URLSearchParams(hash).forEach((value, key) => params.set(key, value));
    }
  } catch {
    const parsed = Linking.parse(url);
    Object.entries(parsed.queryParams ?? {}).forEach(([key, value]) => {
      if (typeof value === "string") {
        params.set(key, value);
      }
    });
  }

  return params;
}

function getAuthErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "We could not complete that sign-in link. Please request a new link and try again.";
}

function getParam(params: URLSearchParams, key: string) {
  return params.get(key) ?? undefined;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Authentication startup timed out."));
    }, timeoutMs);

    promise
      .then(resolve)
      .catch(reject)
      .finally(() => {
        clearTimeout(timeout);
      });
  });
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return value;
}
