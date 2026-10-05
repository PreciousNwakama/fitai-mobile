import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

import type { PendingMessage } from "../data/chatReliability";
import { supabase } from "../lib/supabase";
import { findSentMessage, isUuid, sendDirectMessage } from "./MessagingService";

function mediaDirectory(user: string) {
  if (!FileSystem.documentDirectory || !isUuid(user)) throw new Error("Local media storage unavailable");
  return `${FileSystem.documentDirectory}chat-outbox/${user}/`;
}

export async function stageChatMedia(message: PendingMessage): Promise<PendingMessage> {
  if (!message.mediaLocalUri) return message;
  if (!isUuid(message.clientMessageId)) throw new Error("Invalid message identifier");
  const directory = mediaDirectory(message.senderId);
  const destination = `${directory}${message.clientMessageId}.${message.mediaType === "voice" ? "m4a" : message.mediaType === "video" ? "mp4" : "jpg"}`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  if (message.mediaLocalUri !== destination) await FileSystem.copyAsync({ from: message.mediaLocalUri, to: destination });
  return { ...message, mediaLocalUri: destination };
}

export async function releaseChatMedia(message: PendingMessage) {
  if (message.mediaLocalUri?.startsWith(mediaDirectory(message.senderId))) {
    await FileSystem.deleteAsync(message.mediaLocalUri, { idempotent: true });
  }
}

export async function deliverChatMessage(message: PendingMessage) {
  // Check for a committed send before touching a possibly evicted local file.
  const existing = await findSentMessage(message.clientMessageId, message.threadId, message.senderId);
  if (existing) return existing;
  let mediaUrl = message.mediaUrl;
  if (message.mediaLocalUri && !mediaUrl) {
    if (!supabase) throw new Error("Messaging unavailable");
    const path = `${message.senderId}/${message.threadId}/${message.clientMessageId}.${message.mediaType === "voice" ? "m4a" : message.mediaType === "video" ? "mp4" : "jpg"}`;
    const base64 = await FileSystem.readAsStringAsync(message.mediaLocalUri, { encoding: FileSystem.EncodingType.Base64 });
    const { error } = await supabase.storage.from("message_media").upload(path, decode(base64), { contentType: message.mediaType === "voice" ? "audio/mp4" : message.mediaType === "video" ? "video/mp4" : "image/jpeg" });
    if (error && String(error.statusCode) !== "409" && error.message !== "The resource already exists") throw error;
    const signed = await supabase.storage.from("message_media").createSignedUrl(path, 60 * 60 * 24 * 7);
    if (signed.error || !signed.data?.signedUrl) throw signed.error ?? new Error("Media unavailable");
    mediaUrl = signed.data.signedUrl;
  }
  return sendDirectMessage({ ...message, mediaUrl });
}
