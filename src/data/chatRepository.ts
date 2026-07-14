import { supabase } from "../lib/supabase";
import { captureApiError } from "../services/CrashReportingService";

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  userId: string;
  role: ChatRole;
  content: string;
  contextSnapshot?: Record<string, unknown>;
  createdAt: string;
};

export type ChatMessageInput = {
  userId: string;
  role: ChatRole;
  content: string;
  contextSnapshot?: Record<string, unknown>;
};

type ChatMessageRow = {
  id: string;
  user_id: string;
  role: ChatRole;
  content?: string | null;
  message?: string | null;
  context_snapshot?: Record<string, unknown> | null;
  created_at: string;
};

export async function loadChatHistory(userId: string, limit = 24) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("chat_history")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<ChatMessageRow[]>();

  if (error) {
    captureApiError(error, {
      service: "ChatRepository",
      operation: "loadChatHistory",
      table: "chat_history"
    });
    throw error;
  }

  return data.map(mapRowToChatMessage).reverse();
}

export async function deleteChatHistory(userId: string) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase.from("chat_history").delete().eq("user_id", userId);

  if (error) {
    captureApiError(error, {
      service: "ChatRepository",
      operation: "deleteChatHistory",
      table: "chat_history"
    });
    throw error;
  }
}

export async function createChatMessage(input: ChatMessageInput) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("chat_history")
    .insert({
      user_id: input.userId,
      role: input.role,
      content: input.content.trim(),
      message: input.content.trim(),
      context_snapshot: input.contextSnapshot ?? null
    })
    .select("*")
    .single<ChatMessageRow>();

  if (error) {
    captureApiError(error, {
      service: "ChatRepository",
      operation: "createChatMessage",
      table: "chat_history"
    });
    throw error;
  }

  return mapRowToChatMessage(data);
}

function mapRowToChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    userId: row.user_id,
    role: row.role,
    content: row.message ?? row.content ?? "",
    contextSnapshot: row.context_snapshot ?? undefined,
    createdAt: row.created_at
  };
}
