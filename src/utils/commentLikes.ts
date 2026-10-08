export type CommentLike = { id: string; liked?: boolean; likes?: number };

// Keep each local intent independent while older feed requests finish.
export class CommentLikeIntents {
  private desired = new Map<string, boolean>();
  private pending = new Set<string>();

  merge<T extends CommentLike>(comments: T[]): T[] {
    return comments.map(comment => {
      const liked = this.desired.get(comment.id);
      if (liked === undefined) return { ...comment, likePending: this.pending.has(comment.id) };
      const delta = Number(liked) - Number(Boolean(comment.liked));
      return { ...comment, liked, likes: Math.max(0, (comment.likes ?? 0) + delta), likePending: this.pending.has(comment.id) };
    });
  }

  begin(comment: CommentLike, liked: boolean) {
    if (this.pending.has(comment.id) || Boolean(comment.liked) === liked) return false;
    this.pending.add(comment.id);
    this.desired.set(comment.id, liked);
    return true;
  }

  finish(id: string, previous: boolean, failed = false) {
    this.pending.delete(id);
    if (failed) this.desired.set(id, previous);
  }
}
