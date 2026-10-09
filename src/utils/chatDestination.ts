import type { PendingMessage } from "../data/chatReliability";
import { chatSendFailure } from "./chatSendError";

type Destination = { id: string; group: boolean; recipientId?: string };
type Dependencies = {
  load(id: string, user: string): Promise<{ group: boolean; recipientId?: string }>;
  profile(id: string): Promise<unknown>;
  create(user: string, recipient: string): Promise<string | null>;
  cached?(id: string, user: string): Promise<{ group: boolean; recipientId?: string } | undefined>;
};
/** Profile UUIDs and thread UUIDs belong to different namespaces. */
export async function resolveChatDestination(user: string, thread: string, recipient: string | undefined, group: boolean, deps: Dependencies): Promise<Destination> {
  const create = async (person: string) => {
    if (person === user) throw new Error("Conversation unavailable");
    const id = await deps.create(user, person);
    if (!id) throw new Error("Conversation unavailable");
    const verified = await deps.load(id, user);
    if (verified.group || verified.recipientId !== person) throw new Error("Conversation unavailable");
    return { id, ...verified };
  };
  if (!group && recipient && thread === recipient) return create(recipient);
  try { return { id: thread, ...await deps.load(thread, user) }; }
  catch (error) {
    if (chatSendFailure(error) === "connection" && deps.cached) {
      const saved = await deps.cached(thread, user);
      if (saved && (!recipient || saved.recipientId === recipient) && (!group || saved.group)) return {id:thread,...saved};
    }
    // Only a missing row can be a legacy profile route. Never reinterpret a
    // timeout, expired session or permission failure as a different destination.
    if (group || (error as { code?: string }).code !== "PGRST116") throw error;
    const person = recipient ?? thread;
    if (!await deps.profile(person)) throw error;
    return create(person);
  }
}

export async function moveLegacyChatOutbox(storage: { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> }, user: string, legacy: string, destination: string, recipient: string) {
  if (legacy === destination) return;
  const sourceKey = `peefit:chat:v1:${user}:${legacy}`;
  const targetKey = `peefit:chat:v1:${user}:${destination}`;
  const source = JSON.parse(await storage.getItem(sourceKey) ?? "null");
  if (!source || !Array.isArray(source.pending)) return;
  const moving: PendingMessage[] = source.pending.filter((row: PendingMessage) => row.senderId === user && row.threadId === legacy && typeof row.clientMessageId === "string");
  if (!moving.length) return;
  const target = JSON.parse(await storage.getItem(targetKey) ?? '{"messages":[],"pending":[]}');
  const ids = new Set([...(target.pending ?? []).map((row: PendingMessage) => row.clientMessageId), ...(target.messages ?? []).map((row: { id: string }) => row.id)]);
  target.pending = [...(target.pending ?? []), ...moving.filter(row => !ids.has(row.clientMessageId)).map(row => ({ ...row, threadId: destination, receiverId: recipient, status: "failed" }))];
  // Destination first: an interrupted move can be retried without losing IDs.
  await storage.setItem(targetKey, JSON.stringify(target));
  source.pending = source.pending.filter((row: PendingMessage) => !moving.includes(row));
  await storage.setItem(sourceKey, JSON.stringify(source));
}
