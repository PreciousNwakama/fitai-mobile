import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !supabaseUrl || !anonKey || !serviceKey) return json({ error: "Story media is unavailable." }, 401);

  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Sign in again to view this story." }, 401);

  const body = await request.json().catch(() => ({}));
  const objectPath = typeof body.objectPath === "string" ? body.objectPath.trim() : "";
  if (!objectPath || objectPath.includes("..") || objectPath.startsWith("/")) return json({ error: "Invalid story media path." }, 400);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: asset } = await admin.from("community_media_assets").select("owner_id,content_type,content_id,bucket_id").eq("object_path", objectPath).eq("bucket_id", "community-media").maybeSingle();
  if (!asset) return json({ error: "Story media was not found." }, 404);

  const table = asset.content_type === "story" ? "community_stories" : asset.content_type === "post" ? "community_posts" : null;
  if (!table) return json({ error: "Unsupported media type." }, 400);
  const projection = asset.content_type === "story" ? "id,user_id,audience_scope,expires_at" : "id,user_id,audience_scope";
  const { data: content } = await admin.from(table).select(projection).eq("id", asset.content_id).maybeSingle();
  if (!content || (asset.content_type === "story" && content.expires_at && new Date(content.expires_at).getTime() <= Date.now())) return json({ error: "This story has expired." }, 404);

  const { data: allowed, error: permissionError } = await admin.rpc("can_view_content", {
    p_owner_id: content.user_id,
    p_audience_scope: content.audience_scope,
    p_content_type: asset.content_type,
    p_content_id: content.id,
    p_viewer_id: authData.user.id
  });
  if (permissionError || !allowed) return json({ error: "You cannot view this story." }, 403);

  const { data: signed, error: signError } = await admin.storage.from("community-media").createSignedUrl(objectPath, 60 * 60);
  if (signError || !signed?.signedUrl) return json({ error: "Story media could not be opened." }, 500);
  return json({ signedUrl: signed.signedUrl });
});

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
