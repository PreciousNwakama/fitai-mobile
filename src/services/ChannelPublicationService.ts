import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { createMessageId as randomUUID } from "../services/MessagingService";
import { supabase } from "../lib/supabase";
import { uploadCommunityFile } from "./CommunityUploadService";
import { createChannelPost, type ChannelPostInput } from "../data/channels";

export type ChannelDraft = { id: string; content: string; mediaUrl?: string; pinned: boolean; commentsEnabled: boolean };
const key = (owner: string, channel: string) => `peefit:channel-draft:${owner}:${channel}`;
export const newChannelDraft = (): ChannelDraft => ({ id: randomUUID(), content: "", pinned: false, commentsEnabled: true });
export async function readChannelDraft(owner: string, channel: string): Promise<ChannelDraft> {
  await writes.get(key(owner,channel));
  const raw = await AsyncStorage.getItem(key(owner, channel));
  return raw ? JSON.parse(raw) : newChannelDraft();
}
const writes = new Map<string, Promise<void>>();
export async function writeChannelDraft(owner: string, channel: string, draft: ChannelDraft) {
  const target = key(owner,channel), value = JSON.stringify(draft);
  const pending = (writes.get(target) ?? Promise.resolve()).catch(()=>undefined).then(()=>AsyncStorage.setItem(target,value));
  writes.set(target,pending);
  try { await pending; } finally { if(writes.get(target)===pending)writes.delete(target); }
}
export async function retainChannelPhoto(owner: string, uri: string) {
  if (!FileSystem.documentDirectory) throw new Error("Private storage unavailable");
  const ext = /\.png(?:\?|$)/i.test(uri) ? "png" : /\.webp(?:\?|$)/i.test(uri) ? "webp" : "jpg";
  const directory = `${FileSystem.documentDirectory}channel-drafts/${owner}/`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const target = `${directory}${randomUUID()}.${ext}`;
  await FileSystem.copyAsync({ from: uri, to: target });
  return target;
}
export async function publishChannelDraft(owner: string, channel: string, draft: ChannelDraft, name: string) {
  if (!supabase || (await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
  await writeChannelDraft(owner, channel, draft);
  const existing = await supabase.from("channel_posts").select("id").eq("id", draft.id).eq("channel_id", channel).eq("author_id",owner).maybeSingle();
  if (existing.error) throw existing.error;
  if (!existing.data) {
    let mediaUrl: string | undefined;
    if (draft.mediaUrl) {
      const ext = /\.png(?:\?|$)/i.test(draft.mediaUrl) ? "png" : /\.webp(?:\?|$)/i.test(draft.mediaUrl) ? "webp" : "jpg";
      const path = `${owner}/${channel}/${draft.id}/photo.${ext}`;
      const uploaded = await supabase.storage.from("channel-media").list(`${owner}/${channel}/${draft.id}`, { search: `photo.${ext}` });
      if (uploaded.error) throw uploaded.error;
      if (!uploaded.data?.some(file => file.name === `photo.${ext}`)) await uploadCommunityFile(draft.mediaUrl, path, `image/${ext === "jpg" ? "jpeg" : ext}`, undefined, "channel-media");
      mediaUrl = `storage://channel-media/${path}`;
    }
    if ((await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
    const input: ChannelPostInput = { id: draft.id, channelId: channel, authorId: owner, authorName: name, content: draft.content, type: mediaUrl ? "image" : "text", mediaUrl, pinned: draft.pinned, commentsEnabled: draft.commentsEnabled };
    await createChannelPost(input);
  }
  await AsyncStorage.removeItem(key(owner, channel));
}
