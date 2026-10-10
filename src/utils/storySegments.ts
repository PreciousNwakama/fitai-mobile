export const STORY_FRAME_MS = 60_000;
export function storySegments(durationMs: number): Array<{ startMs: number; endMs: number }> {
  if (!Number.isFinite(durationMs) || durationMs < 1) throw Object.assign(new Error("Invalid video duration"), { code: "MEDIA_PREPARATION_FAILED" });
  const duration = Math.floor(durationMs);
  return Array.from({ length: Math.ceil(duration / STORY_FRAME_MS) }, (_, index) => ({ startMs: index * STORY_FRAME_MS, endMs: Math.min(duration, (index + 1) * STORY_FRAME_MS) }));
}
