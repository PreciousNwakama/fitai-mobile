export type PostMediaItem = { type: "image" | "video"; uri: string; storagePath?: string; storageBucket?: "community-media" | "channel-media" };

export async function resolvePostMedia(references: string[], resolve: (reference: string) => Promise<{ imageUrl?: string; imageStoragePath?: string }>): Promise<PostMediaItem[]> {
  return Promise.all(references.map(async reference => {
    const storagePath = reference.startsWith("storage://community-media/") ? reference.slice("storage://community-media/".length) : undefined;
    const resolved = await resolve(reference).catch(() => ({} as { imageUrl?: string; imageStoragePath?: string }));
    return { type: /\.(mp4|mov|m4v)(?:\?|$)/i.test(reference) ? "video" : "image", uri: resolved.imageUrl ?? "", storagePath: resolved.imageStoragePath ?? storagePath };
  }));
}
