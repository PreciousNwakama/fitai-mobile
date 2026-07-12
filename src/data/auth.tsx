import type { EmailOtpType, Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getAuthRedirectUrl } from "../lib/authRedirect";
import { getSupabaseConfigMessage, isSupabaseConfigured, supabase } from "../lib/supabase";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  recoveringPassword: boolean;
  isConfigured: boolean;
  configMessage: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [recoveringPassword, setRecoveringPassword] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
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
    if (!supabase) {
      return;
    }

    async function handleUrl(url: string | null) {
      if (!url || !supabase) {
        return;
      }

      const params = getAuthParams(url);
      const accessToken = getParam(params, "access_token");
      const refreshToken = getParam(params, "refresh_token");
      const tokenHash = getParam(params, "token_hash");
      const type = getParam(params, "type") as EmailOtpType | undefined;

      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        });

        if (!error && type === "recovery") {
          setRecoveringPassword(true);
        }

        return;
      }

      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type
        });

        if (!error && type === "recovery") {
          setRecoveringPassword(true);
        }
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

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      recoveringPassword,
      isConfigured: isSupabaseConfigured,
      configMessage: getSupabaseConfigMessage(),
      signIn: async (email, password) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          throw error;
        }
      },
      signUp: async (email, password, fullName) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName
            },
            emailRedirectTo: getAuthRedirectUrl("auth/verified")
          }
        });
        if (error) {
          throw error;
        }

        if (data.user) {
          const { error: profileError } = await supabase.from("profiles").upsert({
            id: data.user.id,
            email: data.user.email ?? email,
            full_name: fullName.trim(),
            onboarding_completed: false,
            onboarding_skipped: false,
            updated_at: new Date().toISOString()
          });

          if (profileError && data.session) {
            throw profileError;
          }
        }
      },
      resetPassword: async (email) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: getAuthRedirectUrl("auth/reset-password")
        });
        if (error) {
          throw error;
        }
      },
      updatePassword: async (password) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          throw error;
        }

        setRecoveringPassword(false);
      },
      resendVerification: async (email) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: {
            emailRedirectTo: getAuthRedirectUrl("auth/verified")
          }
        });
        if (error) {
          throw error;
        }
      },
      signOut: async () => {
        if (!supabase) {
          setSession(null);
          return;
        }

        const { error } = await supabase.auth.signOut();
        if (error) {
          throw error;
        }
      },
      deleteAccount: async () => {
        if (!supabase) {
          setSession(null);
          return;
        }

        const { error } = await supabase.functions.invoke("delete-account", {
          method: "POST"
        });
        if (error) {
          throw error;
        }

        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          throw signOutError;
        }
      }
    }),
    [loading, recoveringPassword, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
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

function getParam(params: URLSearchParams, key: string) {
  return params.get(key) ?? undefined;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return value;
}
