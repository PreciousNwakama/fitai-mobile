import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../lib/supabase";
import { requestErrorMessage } from "../utils/requestError";

export async function validateCommunityFile(uri: string) {
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists || !Number.isFinite(info.size) || info.size <= 0) throw Object.assign(new Error("The selected file is no longer available. Choose it again."), { code: "MEDIA_PREPARATION_FAILED" });
  if (info.size > 100 * 1024 * 1024) throw Object.assign(new Error("Post and story files must be 100 MB or smaller."), { code: "MEDIA_TOO_LARGE" });
}

// Stream native files instead of allocating both a base64 string and an ArrayBuffer.
export async function uploadCommunityFile(uri: string, path: string, contentType: string,onProgress?:(progress:number)=>void, bucket = "community-media", signal?: AbortSignal) {
  if (!supabase) throw new Error("Media uploads are unavailable.");
  if(signal?.aborted) throw Object.assign(new Error("Cancelled"), {code:"MEDIA_CANCELLED"});
  await validateCommunityFile(uri);
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) throw new Error(requestErrorMessage(error, "The upload could not be prepared."));
  const options = {
    httpMethod: "PUT",
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { "Content-Type": contentType, "x-upsert": "false" }
  } as const;
  const task = FileSystem.createUploadTask(data.signedUrl,uri,options,progress=>{
    if(progress.totalBytesExpectedToSend>0)onProgress?.(Math.max(0,Math.min(1,progress.totalBytesSent/progress.totalBytesExpectedToSend)));
  });
  const cancel=()=>{void task.cancelAsync().catch(()=>undefined);};
  signal?.addEventListener("abort",cancel,{once:true});
  let result;
  try { if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"}); result=await task.uploadAsync(); }
  catch(error) { if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"}); throw error; }
  finally { signal?.removeEventListener("abort",cancel); }
  if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
  if(!result)throw new Error("The upload was cancelled. Please try again.");
  if (result.status < 200 || result.status >= 300) {
    let message = "The upload did not complete. Please try again.";
    try { const body = JSON.parse(result.body) as { message?: string; error?: string }; message = body.message || body.error || message; } catch { /* A proxy may return non-JSON. */ }
    throw new Error(requestErrorMessage({ status: result.status, message }, message));
  }
}
