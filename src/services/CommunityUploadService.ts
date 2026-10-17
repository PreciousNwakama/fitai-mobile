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
  const client = supabase;
  const timeoutError = () => Object.assign(new Error("The media upload stopped responding. Please try again."), { code: "MEDIA_UPLOAD_TIMEOUT" });
  const cancelledError = () => Object.assign(new Error("Cancelled"), { code: "MEDIA_CANCELLED" });
  let setupTimer: ReturnType<typeof setTimeout> | undefined;
  let abortSetup: (() => void) | undefined;
  const setup = (async () => {
    await validateCommunityFile(uri);
    if (signal?.aborted) throw cancelledError();
    return client.storage.from(bucket).createSignedUploadUrl(path);
  })();
  const deadline = new Promise<never>((_, reject) => {
    setupTimer = setTimeout(() => reject(timeoutError()), 30_000);
    abortSetup = () => reject(cancelledError());
    signal?.addEventListener("abort", abortSetup, { once: true });
    if (signal?.aborted) abortSetup();
  });
  let signed;
  try { signed = await Promise.race([setup, deadline]); }
  finally { clearTimeout(setupTimer); if (abortSetup) signal?.removeEventListener("abort", abortSetup); }
  const { data, error } = signed;
  if (error || !data) throw Object.assign(new Error(requestErrorMessage(error, "The upload could not be prepared.")),{code:error?.name,status:Number((error as {statusCode?:string})?.statusCode) || undefined});
  const options = {
    httpMethod: "PUT",
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { "Content-Type": contentType, "x-upsert": "false" }
  } as const;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let totalTimer: ReturnType<typeof setTimeout> | undefined;
  let sentBytes = 0;
  let stopped = false;
  let rejectTransfer: (error: Error) => void = () => undefined;
  const stop = (error: Error) => {
    if (stopped) return;
    stopped = true;
    rejectTransfer(error);
    // Release the UI even if the native cancellation promise never settles.
    void task.cancelAsync().catch(() => undefined);
  };
  const armIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => stop(timeoutError()), 90_000);
  };
  const task = FileSystem.createUploadTask(data.signedUrl,uri,options,progress=>{
    if (stopped) return;
    if (progress.totalBytesSent > sentBytes) { sentBytes = progress.totalBytesSent; armIdle(); }
    if(progress.totalBytesExpectedToSend>0)onProgress?.(Math.max(0,Math.min(1,progress.totalBytesSent/progress.totalBytesExpectedToSend)));
  });
  const cancel=()=>stop(cancelledError());
  const interrupted = new Promise<never>((_, reject) => { rejectTransfer = reject; });
  signal?.addEventListener("abort",cancel,{once:true});
  let result;
  try {
    if(signal?.aborted)throw cancelledError();
    armIdle();
    totalTimer = setTimeout(() => stop(timeoutError()), 15 * 60_000);
    result=await Promise.race([task.uploadAsync(), interrupted]);
  }
  catch(error) { if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"}); throw error; }
  finally { stopped = true; clearTimeout(idleTimer); clearTimeout(totalTimer); signal?.removeEventListener("abort",cancel); }
  if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
  if(!result)throw new Error("The upload was cancelled. Please try again.");
  if (result.status < 200 || result.status >= 300) {
    let message = "The upload did not complete. Please try again.";
    try { const body = JSON.parse(result.body) as { message?: string; error?: string }; message = body.message || body.error || message; } catch { /* A proxy may return non-JSON. */ }
    throw Object.assign(new Error(requestErrorMessage({ status: result.status, message }, message)),{status:result.status});
  }
}
