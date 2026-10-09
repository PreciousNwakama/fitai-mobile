import type { ConversationSnapshot } from "../data/chatReliability";
import type { ChatCopyKey } from "./chatLocalization";
import type { chatSendFailure } from "./chatSendError";

export function chatHeaderStatus(snapshot: ConversationSnapshot, resolution: false | ReturnType<typeof chatSendFailure>, draftError: boolean, resolving: boolean): ChatCopyKey | undefined {
  if (draftError || snapshot.error === "storage") return "statusStorage";
  const failure = resolution || (snapshot.error && snapshot.error !== "read" ? snapshot.failure ?? "unknown" : undefined);
  if (failure === "session") return "statusSession";
  if (failure === "unavailable") return "chatUnavailable";
  if (failure === "connection" || snapshot.offline) return snapshot.loading ? "statusReconnecting" : "statusConnection";
  if (failure) return "statusLoadFailed";
  if (resolving || snapshot.loading && !snapshot.messages.length && !snapshot.pending.length) return "loadingMessages";
  if (snapshot.error === "read") return "statusReadPending";
  return undefined;
}
