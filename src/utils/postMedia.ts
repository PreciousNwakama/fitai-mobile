export const MAX_POST_MEDIA = 10;

export function postMediaTypes(uris: string[], types?: Array<"image" | "video">, fallback?: "image" | "video"): Array<"image" | "video"> {
  if (types && types.length !== uris.length) throw Object.assign(new Error("Attachment types do not match the selection."), { code: "MEDIA_PREPARATION_FAILED" });
  return uris.map((uri, index) => {
    if (!uri || (types && types[index] !== "image" && types[index] !== "video")) throw Object.assign(new Error("Selected media is unavailable."), { code: "MEDIA_PREPARATION_FAILED" });
    if (types) return types[index];
    // A legacy post-wide video flag must not turn neighbouring photos into videos.
    if (/\.(mp4|mov|m4v)(?:\?|$)/i.test(uri)) return "video";
    if (/\.(jpe?g|png|webp|heic|heif)(?:\?|$)/i.test(uri)) return "image";
    return fallback ?? "image";
  });
}

/** Bounded uploads preserve carousel order and settle before cleanup on failure. */
export async function uploadPostMediaBatch<T>(
  items: string[],
  upload: (uri: string, index: number) => Promise<T>,
  cleanup: (uploads: T[]) => Promise<void>,
  onProgress?: (completed: number, total: number) => void
): Promise<T[]> {
  if (items.length > MAX_POST_MEDIA) throw new Error(`Choose up to ${MAX_POST_MEDIA} photos or videos.`);
  const result: T[] = new Array(items.length);
  const completedUploads: T[] = [];
  let next = 0;
  let failure: unknown;
  let failed = false;
  onProgress?.(0, items.length);
  const worker = async () => {
    while (!failed && next < items.length) {
      const index = next++;
      try {
        const uploaded = await upload(items[index], index);
        result[index] = uploaded;
        completedUploads.push(uploaded);
        onProgress?.(completedUploads.length, items.length);
      } catch (error) { if (!failed) failure = error; failed = true; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
  if (failed) { await cleanup(completedUploads).catch(() => undefined); throw failure; }
  return result;
}
