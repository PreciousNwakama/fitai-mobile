import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken, RoomServiceClient } from "npm:livekit-server-sdk@2.19.1";

type Action = "create" | "token" | "end";
type RequestBody = { action?: Action; sessionId?: string; title?: string; description?: string; posterUrl?: string; isPremium?: boolean };

const sessionColumns = "id,host_id,title,description,status,poster_url,viewer_count,started_at,provider,room_name,connection_state,recording_url,playback_url,failure_code,failure_message,last_connected_at,is_premium";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const livekitUrl = Deno.env.get("LIVEKIT_URL")?.trim();
  const apiKey = Deno.env.get("LIVEKIT_API_KEY")?.trim();
  const apiSecret = Deno.env.get("LIVEKIT_API_SECRET")?.trim();
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")?.trim();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!livekitUrl || !apiKey || !apiSecret) return json({ error: "Live video is not configured." }, 503);
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Backend configuration is incomplete." }, 503);

  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);
  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  const user = userData.user;
  if (userError || !user) return json({ error: "Invalid session." }, 401);

  let body: RequestBody;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  if (body.action === "create") {
    const { data: profile, error: profileError } = await admin.from("profiles").select("full_name,is_creator,is_verified").eq("id", user.id).maybeSingle();
    if (profileError) return json({ error: "Creator profile could not be verified." }, 500);
    if (!profile?.is_creator) return json({ error: "Only approved creators can start live sessions." }, 403);

    const { data: existing } = await admin.from("live_sessions").select(sessionColumns).eq("host_id", user.id).eq("status", "live").not("room_name", "is", null).order("started_at", { ascending: false }).limit(1).maybeSingle();
    if (existing?.room_name) {
      return json({ session: existing, credentials: await credentials(apiKey, apiSecret, livekitUrl, existing.room_name, user.id, profile.full_name ?? "Peefit creator", true) });
    }

    const title = body.title?.trim().slice(0, 120) || "Peefit live session";
    const description = body.description?.trim().slice(0, 500) || null;
    const sessionId = crypto.randomUUID();
    const roomName = `peefit-live-${sessionId}`;
    const roomService = new RoomServiceClient(livekitUrl.replace(/^wss:/, "https:"), apiKey, apiSecret);
    try {
      await roomService.createRoom({ name: roomName, emptyTimeout: 300, maxParticipants: 500 });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Live room could not be created." }, 502);
    }

    const now = new Date().toISOString();
    const { data: session, error } = await admin.from("live_sessions").insert({
      id: sessionId, host_id: user.id, title, description, poster_url: body.posterUrl ?? null,
      provider: "livekit", room_name: roomName, status: "live", connection_state: "ready", started_at: now,
      is_premium: Boolean(body.isPremium)
    }).select(sessionColumns).single();
    if (error) {
      await roomService.deleteRoom(roomName).catch(() => undefined);
      return json({ error: "Live session could not be saved." }, 500);
    }
    return json({ session, credentials: await credentials(apiKey, apiSecret, livekitUrl, roomName, user.id, profile.full_name ?? "Peefit creator", true) }, 201);
  }

  if (!body.sessionId) return json({ error: "Session ID is required." }, 400);
  const { data: session, error: sessionError } = await admin.from("live_sessions").select(sessionColumns).eq("id", body.sessionId).maybeSingle();
  if (sessionError) return json({ error: "Live session could not be loaded." }, 500);
  if (!session || !session.room_name) return json({ error: "Live session was not found." }, 404);

  if (body.action === "end") {
    if (session.host_id !== user.id) return json({ error: "Only the host can end this session." }, 403);
    const roomService = new RoomServiceClient(livekitUrl.replace(/^wss:/, "https:"), apiKey, apiSecret);
    await roomService.deleteRoom(session.room_name).catch(() => undefined);
    const { error } = await admin.from("live_sessions").update({ status: "ended", connection_state: "ended", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", session.id);
    if (error) return json({ error: "Live session could not be ended." }, 500);
    return json({ ended: true });
  }

  if (body.action !== "token") return json({ error: "Unknown action." }, 400);
  if (session.status !== "live") return json({ error: "This live session has ended." }, 409);
  const isHost = session.host_id === user.id;
  if (session.is_premium && !isHost) {
    const { data: premium, error: premiumError } = await admin.rpc("has_active_peefit_premium", { p_user_id: user.id });
    if (premiumError) return json({ error: "Premium access could not be verified." }, 500);
    if (!premium) return json({ error: "Peefit Premium is required for this live session.", code: "PREMIUM_REQUIRED" }, 403);
  }
  const { data: profile } = await admin.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  await admin.from("live_sessions").update({ last_connected_at: new Date().toISOString(), connection_state: "live", failure_code: null, failure_message: null }).eq("id", session.id);
  return json({ session, credentials: await credentials(apiKey, apiSecret, livekitUrl, session.room_name, user.id, profile?.full_name ?? "Peefit member", isHost) });
});

async function credentials(apiKey: string, apiSecret: string, serverUrl: string, roomName: string, identity: string, name: string, host: boolean) {
  const token = new AccessToken(apiKey, apiSecret, { identity, name, ttl: "15m", metadata: JSON.stringify({ role: host ? "host" : "viewer" }) });
  token.addGrant({ roomJoin: true, room: roomName, canPublish: host, canSubscribe: true, canPublishData: host });
  return { serverUrl, participantToken: await token.toJwt(), role: host ? "host" : "viewer", expiresInSeconds: 900 };
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
