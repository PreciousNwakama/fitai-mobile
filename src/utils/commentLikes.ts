export type CommentLike = { id: string; liked?: boolean; likes?: number };
type Intent = { desired: boolean; confirmed: boolean; revision: number; running: boolean; uncertain: boolean };

/** Each comment has its own latest intent and at most one active write. */
export class CommentLikeIntents {
  private entries = new Map<string, Intent>();
  constructor(private changed: () => void = () => undefined, private failed: () => void = () => undefined) {}

  merge<T extends CommentLike>(comments: T[]): Array<T & { likePending: boolean }> {
    return comments.map(comment => {
      const entry = this.entries.get(comment.id);
      if (!entry) return { ...comment, likePending: false };
      return { ...comment, liked: entry.desired, likes: Math.max(0, (comment.likes ?? 0) + Number(entry.desired) - Number(Boolean(comment.liked))), likePending: entry.running };
    });
  }

  request(comment: CommentLike, desired: boolean, write: (id: string, liked: boolean) => Promise<void>) {
    let entry = this.entries.get(comment.id);
    if (!entry) { entry = { desired: Boolean(comment.liked), confirmed: Boolean(comment.liked), revision: 0, running: false, uncertain: false }; this.entries.set(comment.id, entry); }
    entry.desired = desired; entry.revision++;
    if (entry.running) { this.changed(); return; }
    entry.running = true; this.changed();
    void this.drain(comment.id, entry, write);
  }

  forget(id: string) { this.entries.delete(id); }

  private async drain(id: string, entry: Intent, write: (id: string, liked: boolean) => Promise<void>) {
    try {
      while (this.entries.get(id) === entry && (entry.desired !== entry.confirmed || entry.uncertain)) {
        const target = entry.desired, revision = entry.revision;
        try { await write(id, target); entry.confirmed = target; entry.uncertain = false; }
        catch {
          if (this.entries.get(id) !== entry) return;
          // A failed older request must not discard input received while it ran.
          if (entry.revision !== revision) { entry.uncertain = true; continue; }
          entry.desired = entry.confirmed; this.changed(); this.failed(); break;
        }
        if (this.entries.get(id) === entry) this.changed();
      }
    } finally {
      entry.running = false;
      if (this.entries.get(id) === entry) this.changed();
    }
  }
}
