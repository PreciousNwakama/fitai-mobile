import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const expected = Deno.env.get("STORY_CLEANUP_SECRET");
  const supplied = request.headers.get("x-story-cleanup-secret");
  if (!expected || supplied !== expected) return json({ error: "Unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("claim_expired_story_cleanup", { p_limit: 100 });
  if (error) return json({ error: error.message }, 500);

  const rows = (data ?? []) as { story_id: string | null; object_path: string | null }[];
  const paths = Array.from(new Set(rows.map((row) => row.object_path).filter((path): path is string => Boolean(path))));
  const storyIds = Array.from(new Set(rows.map((row) => row.story_id).filter((id): id is string => Boolean(id))));
  if (paths.length) {
    const { error: storageError } = await supabase.storage.from("community-media").remove(paths);
    if (storageError) return json({ error: storageError.message }, 502);
  }
  if (storyIds.length) {
    await supabase.from("content_audience_members").delete().eq("content_type", "story").in("content_id", storyIds);
    await supabase.from("community_media_assets").delete().eq("content_type", "story").in("content_id", storyIds);
    const { error: deleteError } = await supabase.from("community_stories").delete().in("id", storyIds);
    if (deleteError) return json({ error: deleteError.message }, 500);
  }
  if (paths.length) await supabase.from("community_story_uploads").delete().in("object_path", paths);
  return json({ expiredStoriesDeleted: storyIds.length, mediaObjectsDeleted: paths.length });
});
