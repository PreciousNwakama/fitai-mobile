export function reelMediaKey(postKey: string, index: number) {
  return index === 0 ? postKey : `${postKey}:media:${index}`;
}

/** Async source replacement must consult current visibility, not its starting state. */
export class ReelPlaybackGate {
  private appActive = false;
  private overlay = false;
  private dragging = false;
  update(appActive: boolean, overlay: boolean, dragging: boolean) {
    this.appActive = appActive;
    this.overlay = overlay;
    this.dragging = dragging;
  }
  updateAppActive(active: boolean) { this.appActive = active; }
  get canPlay() { return this.appActive && !this.overlay && !this.dragging; }
}

export class ReelCursor {
  private keys: string[] = [];
  private current?: string;
  open(keys: string[], selected: string | null) {
    this.keys = keys;
    this.current = selected && keys.includes(selected) ? selected : keys[0];
    return this.index;
  }
  sync(keys: string[]) {
    const previous = this.index;
    this.keys = keys;
    if (!this.current || !keys.includes(this.current)) this.current = keys[Math.min(previous, keys.length - 1)];
    return this.index;
  }
  select(index: number) {
    if (this.keys[index]) this.current = this.keys[index];
    return this.index;
  }
  get index() { return Math.max(0, this.keys.indexOf(this.current ?? "")); }
  finished(index: number, paused: boolean, dragging: boolean) {
    return !paused && !dragging && index === this.index && index + 1 < this.keys.length ? index + 1 : undefined;
  }
}
