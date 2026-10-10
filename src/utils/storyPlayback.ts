export const STORY_PHOTO_MS = 60_000;
/** Counts only loaded, visible playback time. */
export class StoryPhotoClock {
  private elapsed = 0;
  private started: number | null = null;
  update(now: number, running: boolean) {
    if (this.started !== null) this.elapsed = Math.min(STORY_PHOTO_MS, this.elapsed + Math.max(0, now - this.started));
    this.started = running ? now : null;
    return this.elapsed / STORY_PHOTO_MS;
  }
}
export function storyVideoProgress(position: number, duration: number) {
  return Number.isFinite(position) && Number.isFinite(duration) && duration > 0 ? Math.max(0, Math.min(1, position / Math.min(60, duration))) : 0;
}
export function storyReleaseAction(durationMs: number, dx: number, dy: number, x: number, width: number): "previous" | "next" | "resume" {
  if (durationMs >= 250) return "resume";
  if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "next" : "previous";
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return "resume";
  return x < width * .38 ? "previous" : "next";
}
