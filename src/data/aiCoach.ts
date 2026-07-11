import { supabase } from "../lib/supabase";
import type { ChatMessage } from "./chatRepository";
import type { UserProfile } from "./profile";

export type AICoachContext = {
  profile: UserProfile;
  recentMessages: Array<Pick<ChatMessage, "role" | "content">>;
};

export async function askAICoach(prompt: string, context: AICoachContext) {
  if (!supabase) {
    throw new Error("Supabase is not configured, so the AI coach backend is unavailable.");
  }

  const { data, error } = await supabase.functions.invoke<{
    reply?: string;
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

  return data.reply;
}
