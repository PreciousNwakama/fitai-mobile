import * as FileSystem from "expo-file-system/legacy";
import NativeMedia, { type VideoMetadata } from "../../modules/fitai-media-preparation/src";
import { MAX_COMMUNITY_FILE_BYTES, VideoPreparationError } from "../utils/videoPreparation";

function preparationFailure(error:unknown,stage:string){
 const raw=(error as {code?:unknown})?.code;
 const diagnostic=typeof raw==="string" && /^MEDIA_EXPORT_[0-9]{1,6}$/.test(raw)?raw:"MEDIA_PREPARATION_FAILED";
 return Object.assign(new VideoPreparationError("MEDIA_PREPARATION_FAILED"),{stage,diagnostic});
}

export async function inspectStoryVideo(uri: string): Promise<VideoMetadata> {
  if (!NativeMedia?.prepareClipAsync) throw new VideoPreparationError("MEDIA_UPDATE_REQUIRED");
  try {
    const metadata = await NativeMedia.metadataAsync(uri);
    if (!Number.isFinite(metadata.durationMs) || metadata.durationMs < 1 || !Number.isFinite(metadata.width) || !Number.isFinite(metadata.height) || metadata.width < 1 || metadata.height < 1 || typeof metadata.hasAudio !== "boolean") throw new Error("Invalid metadata");
    return metadata;
  } catch(error) { throw preparationFailure(error,"metadata"); }
}

export async function prepareStoryClip(id: string, uri: string, original: VideoMetadata, startMs: number, endMs: number, options: { signal?: AbortSignal; onProgress?: (progress: number) => void }) {
  const native = NativeMedia;
  if (!native?.prepareClipAsync || !FileSystem.cacheDirectory) throw new VideoPreparationError("MEDIA_UPDATE_REQUIRED");
  if (options.signal?.aborted) throw new VideoPreparationError("MEDIA_CANCELLED");
  const directory = `${FileSystem.cacheDirectory}peefit-prepared/`;
  // A fresh export job/output avoids races with cancellation of a previous attempt.
  const job = `${id}-${Date.now()}-${Math.random().toString(36).slice(2)}`, output = `${directory}${job}.mp4`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  if (options.signal?.aborted) throw new VideoPreparationError("MEDIA_CANCELLED");
  const cancel = () => { void native.cancelAsync(job).catch(() => undefined); };
  options.signal?.addEventListener("abort", cancel, { once: true });
  let active = true, polling = false, progress = 0;
  const timer = setInterval(() => {
    if (polling) return; polling = true;
    void native.progressAsync(job).then(value => {
      if (active && !options.signal?.aborted && Number.isFinite(value)) { progress = Math.max(progress, Math.min(.99, Math.max(0, value))); options.onProgress?.(progress); }
    }).catch(() => undefined).finally(() => { polling = false; });
  }, 250);
  let stage="export";
  try {
    const clip = await native.prepareClipAsync(job, uri, output, 4_000_000, startMs, endMs);
    if (options.signal?.aborted) throw new VideoPreparationError("MEDIA_CANCELLED");
    stage="output";
    const file = await FileSystem.getInfoAsync(clip.uri);
    if (options.signal?.aborted) throw new VideoPreparationError("MEDIA_CANCELLED");
    if (!file.exists || !Number.isFinite(file.size) || file.size < 1) throw preparationFailure(null,"output");
    if(file.size > MAX_COMMUNITY_FILE_BYTES)throw new VideoPreparationError("MEDIA_TOO_LARGE");
    if (!Number.isFinite(clip.durationMs) || clip.durationMs < 1 || clip.durationMs > 60_000 || Math.abs(clip.durationMs - (endMs - startMs)) > 150 || typeof clip.hasAudio !== "boolean" || original.hasAudio && !clip.hasAudio || !Number.isFinite(clip.width) || !Number.isFinite(clip.height) || clip.width < 1 || clip.height < 1 || Math.max(clip.width, clip.height) > 1280 || Math.min(clip.width, clip.height) > 720 || Math.abs((clip.width / clip.height) / (original.width / original.height) - 1) > .03) throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
    options.onProgress?.(1);
    return { uri: clip.uri, sizeBytes: file.size, durationMs: Math.floor(clip.durationMs) };
  } catch (error) {
    await FileSystem.deleteAsync(output, { idempotent: true }).catch(() => undefined);
    if (error instanceof VideoPreparationError) throw error;
    if(options.signal?.aborted)throw new VideoPreparationError("MEDIA_CANCELLED");
    throw preparationFailure(error,stage);
  } finally { active = false; clearInterval(timer); options.signal?.removeEventListener("abort", cancel); }
}
