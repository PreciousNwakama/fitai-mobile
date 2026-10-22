import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { createMessageId as randomUUID } from "../services/MessagingService";
import { supabase } from "../lib/supabase";
import { uploadCommunityFile } from "./CommunityUploadService";
import { createChannelPost, type ChannelPostInput } from "../data/channels";
import { preparePostVideo } from "./VideoPreparationService";

export type ChannelDraftMedia = { id: string; uri: string; type: "image" | "video" };
export type ChannelDraft = { id: string; content: string; mediaUrl?: string; media?: ChannelDraftMedia[]; pinned: boolean; commentsEnabled: boolean };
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
export async function retainChannelPhoto(owner: string, uri: string, type: "image" | "video" = "image") {
  if (!FileSystem.documentDirectory) throw new Error("Private storage unavailable");
  const ext = type === "video" ? (/\.mov(?:\?|$)/i.test(uri) ? "mov" : "mp4") : /\.png(?:\?|$)/i.test(uri) ? "png" : /\.webp(?:\?|$)/i.test(uri) ? "webp" : /\.hei[cf](?:\?|$)/i.test(uri) ? "heic" : "jpg";
  const directory = `${FileSystem.documentDirectory}channel-drafts/${owner}/`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const target = `${directory}${randomUUID()}.${ext}`;
  await FileSystem.copyAsync({ from: uri, to: target });
  return target;
}
export async function publishChannelDraft(owner: string, channel: string, draft: ChannelDraft, name: string, options: {queued?:boolean; signal?: AbortSignal; onProgress?: (phase: "prepare" | "upload" | "publish", value: number) => void} = {}) {
  const check = () => { if(options.signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"}); };
  check();
  if (!supabase || (await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
  if(!options.queued)await writeChannelDraft(owner, channel, draft);
  const existing = await supabase.from("channel_posts").select("id").eq("id", draft.id).eq("channel_id", channel).eq("author_id",owner).maybeSingle();
  if (existing.error) throw existing.error;
  if (!existing.data) {
    const media = draft.media ?? (draft.mediaUrl ? [{id:"photo",uri:draft.mediaUrl,type:"image" as const}] : []);
    if(media.length>10 || (!draft.content.trim()&&!media.length))throw new Error("Invalid post");
    const mediaUrls: string[] = [];
    for (const [index,item] of media.entries()) {
      check();
      const ext = item.type === "video" ? "mp4" : /\.png(?:\?|$)/i.test(item.uri) ? "png" : /\.webp(?:\?|$)/i.test(item.uri) ? "webp" : /\.hei[cf](?:\?|$)/i.test(item.uri) ? "heic" : "jpg";
      const filename = `${item.id}.${ext}`, path = `${owner}/${channel}/${draft.id}/${filename}`;
      const uploaded = await supabase.storage.from("channel-media").list(`${owner}/${channel}/${draft.id}`, { search: filename });
      if (uploaded.error) throw uploaded.error;
      if (!uploaded.data?.some(file => file.name === filename)) {
        const prepared = item.type === "video" ? await preparePostVideo(item.uri,{force:true,signal:options.signal,onProgress:value=>options.onProgress?.("prepare",(index+value)/media.length)}) : {uri:item.uri,temporary:false};
        try { check(); await uploadCommunityFile(prepared.uri,path,item.type === "video" ? "video/mp4" : `image/${ext === "jpg" ? "jpeg" : ext}`,value=>options.onProgress?.("upload",(index+value)/media.length),"channel-media",options.signal); }
        finally { if(prepared.temporary)await FileSystem.deleteAsync(prepared.uri,{idempotent:true}).catch(()=>undefined); }
      }
      mediaUrls.push(`storage://channel-media/${path}`);
      options.onProgress?.("upload",(index+1)/media.length);
    }
    check();
    if ((await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
    const input: ChannelPostInput = { id: draft.id, channelId: channel, authorId: owner, authorName: name, content: draft.content, type: mediaUrls.length ? (media[0].type==="video"?"video":"image") : "text", mediaUrl:mediaUrls[0], mediaUrls, pinned: draft.pinned, commentsEnabled: draft.commentsEnabled };
    options.onProgress?.("publish",1);
    await createChannelPost(input);
  }
  if ((await supabase.auth.getUser()).data.user?.id !== owner) throw new Error("Account changed");
  if((await readChannelDraft(owner,channel)).id===draft.id)await AsyncStorage.removeItem(key(owner, channel));
  const retained = draft.media ?? (draft.mediaUrl ? [{uri:draft.mediaUrl}] : []);
  for(const item of retained)if(FileSystem.documentDirectory && item.uri.startsWith(`${FileSystem.documentDirectory}channel-drafts/${owner}/`))await FileSystem.deleteAsync(item.uri,{idempotent:true}).catch(()=>undefined);
}

export async function detachQueuedChannel(owner:string,channel:string,id:string){await writes.get(key(owner,channel));const raw=await AsyncStorage.getItem(key(owner,channel));if(raw&&JSON.parse(raw).id===id)await AsyncStorage.removeItem(key(owner,channel));}
