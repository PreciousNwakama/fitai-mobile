import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../lib/supabase";
import type { AudienceSelection } from "../data/privacy";
import { storySegments } from "../utils/storySegments";
import { VideoPreparationError } from "../utils/videoPreparation";
import { inspectStoryVideo, prepareStoryClip } from "./StoryVideoPreparationService";
import { uploadCommunityFile, validateCommunityFile } from "./CommunityUploadService";

type Frame = { id: string; startMs: number; endMs: number; uri?: string; sizeBytes?: number; durationMs?: number; mimeType?: string; objectPath?: string };
export type StoryBatchDraft = { version: 1; id: string; ownerId: string; uri: string; sourceOwned?: boolean; mediaType: "image" | "video"; caption: string; audience: AudienceSelection; metadata?: Awaited<ReturnType<typeof inspectStoryVideo>>; frames: Frame[] };
export type StoryBatchOptions = { signal?: AbortSignal; onProgress?: (progress: number) => void; onStage?: (stage: "preparing" | "uploading" | "publishing") => void };
const key = (owner: string) => `peefit.story-batch.v1:${owner}`;
const jobs = new Set<string>();
function payloadFor(draft: StoryBatchDraft) { return { caption: draft.caption.trim(), audience_scope: draft.audience.scope, audience_exclusions: draft.audience.excludedFriendIds ?? [], audience_allowlist: draft.audience.allowedFriendIds ?? [], frames: draft.frames.map(frame => ({ id: frame.id, upload_id: frame.id, object_path: frame.objectPath, media_type: draft.mediaType, size_bytes: frame.sizeBytes, duration_ms: frame.durationMs ?? null, mime_type: frame.mimeType })) }; }
function uuid() { return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => { const value = Math.floor(Math.random() * 16); return (char === "x" ? value : (value & 3) | 8).toString(16); }); }
async function clientFor(owner: string) {
  if (!supabase) throw new Error("Story service is unavailable");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== owner) throw new Error("Story session changed");
  return supabase;
}
export async function loadStoryBatchDraft(owner: string, id?:string): Promise<StoryBatchDraft | null> {
  const stored = await AsyncStorage.getItem(id?`${key(owner)}:${id}`:key(owner));
  if (!stored) return null;
  const draft = JSON.parse(stored) as StoryBatchDraft;
  if (draft.version !== 1 || draft.ownerId !== owner || !draft.id || !draft.uri || !Array.isArray(draft.frames) || !draft.frames.length) throw new Error("Invalid story draft");
  return draft;
}
async function save(draft: StoryBatchDraft) { await AsyncStorage.setItem(`${key(draft.ownerId)}:${draft.id}`, JSON.stringify(draft)); const current=await loadStoryBatchDraft(draft.ownerId);if((!current||current.id===draft.id)&&!(await AsyncStorage.getItem(`peefit:publication:v1:${draft.ownerId}:${draft.id}`)))await AsyncStorage.setItem(key(draft.ownerId),JSON.stringify(draft)); }
async function cleanLocal(draft: StoryBatchDraft) {
  const files = draft.frames.filter(frame => frame.uri && frame.uri !== draft.uri).map(frame => frame.uri!);
  if (draft.sourceOwned) files.push(draft.uri);
  await Promise.all(files.map(uri => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined)));
}
export async function beginStoryBatchDraft(owner: string, input: { uri: string; mediaType: "image" | "video"; caption?: string; audience: AudienceSelection }): Promise<StoryBatchDraft> {
  await clientFor(owner);
  const metadata = input.mediaType === "video" ? await inspectStoryVideo(input.uri) : undefined;
  if (input.mediaType === "image") await validateCommunityFile(input.uri);
  const ranges = metadata ? storySegments(metadata.durationMs) : [{ startMs: 0, endMs: 0 }];
  const draft: StoryBatchDraft = { version: 1, id: uuid(), ownerId: owner, uri: input.uri, mediaType: input.mediaType, caption: input.caption ?? "", audience: input.audience, metadata, frames: ranges.map(range => ({ id: uuid(), ...range })) };
  const previous = await loadStoryBatchDraft(owner);
  if (previous && jobs.has(previous.id)) throw new Error("Story publication is already running");
  if (!FileSystem.documentDirectory) throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
  const directory = `${FileSystem.documentDirectory}story-drafts/${owner}/${draft.id}/`;
  const extension = input.mediaType === "image" ? imageFormat(input.uri).extension : (/\.(mov|m4v)(?:\?|$)/i.exec(input.uri)?.[1].toLowerCase() ?? "mp4");
  const source = `${directory}source.${extension}`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  try { await FileSystem.copyAsync({ from: input.uri, to: source }); draft.uri = source; draft.sourceOwned = true; await save(draft); await AsyncStorage.setItem(key(owner),JSON.stringify(draft)); }
  catch (error) { await FileSystem.deleteAsync(source, { idempotent: true }).catch(() => undefined); throw error; }
  if (previous && !(await AsyncStorage.getItem(`peefit:publication:v1:${owner}:${previous.id}`))) await cleanLocal(previous);
  return draft;
}
export async function updateStoryBatchDraft(owner: string, id: string, caption: string, audience: AudienceSelection) {
  const draft = await loadStoryBatchDraft(owner);
  if (!draft || draft.id !== id || jobs.has(id)) throw new Error("Story draft is unavailable");
  draft.caption = caption; draft.audience = audience; await save(draft);
}
export async function discardStoryBatchDraft(owner: string, id: string) {
  const draft = await loadStoryBatchDraft(owner);
  if (!draft || draft.id !== id || jobs.has(id)) return;
  await AsyncStorage.removeItem(key(owner));
  await cleanLocal(draft);
  // Unattached remote uploads remain tracked for the existing orphan cleanup job.
}
function imageFormat(uri: string) {
  const extension = uri.split("?")[0].split(".").pop()?.toLowerCase() ?? "jpg";
  const types: Record<string, string> = { png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heic" };
  return { extension: types[extension] ? extension : "jpg", mimeType: types[extension] ?? "image/jpeg" };
}
async function storyObjectExists(client: NonNullable<typeof supabase>, path: string) {
  const result = await client.storage.from("community-media").exists(path);
  if (!result.error) return result.data;
  // Storage SDK 2.x retains the HEAD not-found error alongside data:false.
  // Only its explicit missing-object statuses are safe to treat as absence.
  const error = result.error as { status?: number | string; originalError?: { status?: number } };
  const status = Number(error.status ?? error.originalError?.status);
  if (result.data === false && (status === 400 || status === 404)) return false;
  throw result.error;
}
export async function publishStoryBatch(owner: string, id: string, options: StoryBatchOptions = {}) {
  if (jobs.has(id)) throw new Error("Story publication is already running");
  jobs.add(id);
  let stage = "session";
  try {
    const cancelled = () => { if (options.signal?.aborted) throw new VideoPreparationError("MEDIA_CANCELLED"); };
    cancelled();
    const client = await clientFor(owner), draft = await loadStoryBatchDraft(owner,id) ?? await loadStoryBatchDraft(owner);
    if (!draft || draft.id !== id) throw new Error("Story draft is unavailable");
    const finish = async (receipt: unknown) => {
      if((await loadStoryBatchDraft(owner))?.id===id)await AsyncStorage.removeItem(key(owner)).catch(() => undefined);
      if(!(await AsyncStorage.getItem(`peefit:publication:v1:${owner}:${id}`))){await AsyncStorage.removeItem(`${key(owner)}:${id}`).catch(()=>undefined);await cleanLocal(draft);}
      options.onProgress?.(1); return receipt;
    };
    const { data: existing, error: receiptError } = await client.from("community_story_batches").select("payload").eq("id", id).maybeSingle();
    if (receiptError) throw receiptError;
    if (existing) {
      stage = "publishing"; options.onStage?.("publishing");
      const { data, error } = await client.rpc("publish_community_story_batch", { p_batch_id: id, p_payload: payloadFor(draft) });
      if (error || !data?.published) throw error ?? new Error("Story receipt is unavailable");
      return finish(data);
    }
    cancelled();
    stage = "preparing";
    options.onStage?.("preparing");
    // Keep each completed export in the account-scoped outbox for interruption/retry.
    for (let index = 0; index < draft.frames.length; index++) {
      cancelled(); const frame = draft.frames[index];
      if (frame.objectPath) {
        if (await storyObjectExists(client, frame.objectPath)) continue;
        frame.objectPath = undefined; await save(draft);
      }
      let ready = false;
      if (frame.uri) { try { await validateCommunityFile(frame.uri); ready = true; } catch { /* Regenerate an evicted temporary clip. */ } }
      if (!ready) {
        if (draft.mediaType === "video") {
          const clip = await prepareStoryClip(frame.id, draft.uri, draft.metadata!, frame.startMs, frame.endMs, { signal: options.signal, onProgress: progress => options.onProgress?.(.5 * (index + progress) / draft.frames.length) });
          Object.assign(frame, clip, { mimeType: "video/mp4" });
        } else {
          await validateCommunityFile(draft.uri); const file = await FileSystem.getInfoAsync(draft.uri);
          Object.assign(frame, { uri: draft.uri, sizeBytes: file.exists ? file.size : 0, mimeType: imageFormat(draft.uri).mimeType });
        }
        await save(draft);
      }
      options.onProgress?.(.5 * (index + 1) / draft.frames.length);
    }
    cancelled(); stage = "uploading"; options.onStage?.("uploading");
    for (let index = 0; index < draft.frames.length; index++) {
      cancelled();
      const frame = draft.frames[index], extension = draft.mediaType === "video" ? "mp4" : imageFormat(draft.uri).extension;
      const path = `${owner}/stories/${id}/${frame.id}.${extension}`;
      // A stable path plus an existence check handles a lost upload acknowledgment.
      // Tracking must precede inspection: the pending-object SELECT policy
      // requires it, including retry after a lost upload acknowledgment.
      const { error: trackingError } = await client.from("community_story_uploads").upsert({ id: frame.id, owner_id: owner, object_path: path }, { onConflict: "id", ignoreDuplicates: true });
      if (trackingError) throw trackingError;
      const exists = await storyObjectExists(client, path);
      if (!exists) {
        // A previously uploaded file may have been collected while the app was closed.
        if (!frame.uri) throw new Error("Story clip is unavailable");
        await validateCommunityFile(frame.uri);
      }
      if (!exists) await uploadCommunityFile(frame.uri!, path, frame.mimeType!, progress => options.onProgress?.(.5 + .45 * (index + progress) / draft.frames.length), "community-media", options.signal);
      frame.objectPath = path; await save(draft);
      options.onProgress?.(.5 + .45 * (index + 1) / draft.frames.length);
    }
    cancelled(); await clientFor(owner); cancelled();
    stage = "publishing"; options.onStage?.("publishing");
    const payload = payloadFor(draft);
    const { data, error } = await client.rpc("publish_community_story_batch", { p_batch_id: id, p_payload: payload });
    if (error || !data?.published) throw error ?? new Error("Story batch was not confirmed");
    return finish(data);
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.warn("Story publication", { stage, code: typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? code : "REQUEST_FAILED" });
    throw error;
  } finally { jobs.delete(id); }
}

export async function detachQueuedStory(owner:string,id:string){const draft=await loadStoryBatchDraft(owner);if(!draft||draft.id!==id)throw new Error("Story draft unavailable");await AsyncStorage.setItem(`${key(owner)}:${id}`,JSON.stringify(draft));await AsyncStorage.removeItem(key(owner));}

export async function releaseQueuedStory(owner:string,id:string){const draft=await loadStoryBatchDraft(owner,id);if(!draft)return;await cleanLocal(draft);await AsyncStorage.removeItem(`${key(owner)}:${id}`);}
