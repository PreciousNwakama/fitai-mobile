import { supabase } from "../lib/supabase";
import type { ChatMessage } from "./chatRepository";
import type { UserProfile } from "./profile";

export type AICoachContext = {
  profile: UserProfile | Record<string, unknown>;
  today?: Record<string, unknown>;
  bodyReport?: Record<string, unknown>;
  recentMessages: Array<Pick<ChatMessage, "role" | "content">>;
};

export type AICoachResult = {
  reply: string;
  mode?: "ai" | "fallback";
  providerStatus?: number;
  providerMessage?: string;
};

export async function askAICoach(prompt: string, context: AICoachContext): Promise<AICoachResult> {
  if (!supabase) {
    throw new Error("Supabase is not configured, so the AI coach backend is unavailable.");
  }

  const { data, error } = await supabase.functions.invoke<{
    reply?: string;
    mode?: "ai" | "fallback";
    providerStatus?: number;
    providerMessage?: string;
    error?: string;
  }>("ai-coach", {
    body: {
      prompt: prompt.trim(),
      context
    }
  });

  if (error) {
    throw new Error(error.message || "AI coach request failed.");
  }

  if (!data?.reply) {
    throw new Error(data?.error || "AI coach did not return a reply.");
  }

  return {
    reply: data.reply,
    mode: data.mode ?? "ai",
    providerStatus: data.providerStatus,
    providerMessage: data.providerMessage
  };
}
