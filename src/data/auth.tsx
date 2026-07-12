import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getSupabaseConfigMessage, isSupabaseConfigured, supabase } from "../lib/supabase";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  configMessage: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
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
            }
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
          redirectTo: "fitai://reset-password"
        });
        if (error) {
          throw error;
        }
      },
      resendVerification: async (email) => {
        if (!supabase) {
          throw new Error(getSupabaseConfigMessage());
        }

        const { error } = await supabase.auth.resend({
          type: "signup",
          email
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
    [loading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return value;
}
