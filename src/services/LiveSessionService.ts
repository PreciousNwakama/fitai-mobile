import { decode } from "base64-arraybuffer";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../lib/supabase";

export type LiveConnectionState = "preparing" | "ready" | "live" | "reconnecting" | "ended" | "failed";
export type LiveSession = {
  id: string; hostId: string; title: string; description?: string; status: "scheduled" | "live" | "ended";
  posterUrl?: string; viewerCount: number; startedAt?: string; provider: "livekit"; roomName?: string;
  connectionState: LiveConnectionState; recordingUrl?: string; playbackUrl?: string; failureCode?: string;
  failureMessage?: string; lastConnectedAt?: string;
  isPremium: boolean;
};
export type LiveKitCredentials = { serverUrl: string; participantToken: string; role: "host" | "viewer"; expiresInSeconds: number };
export type LiveSessionAccess = { session: LiveSession; credentials: LiveKitCredentials };
export type LiveSessionMessage = { id: string; sessionId: string; senderId: string; content: string; createdAt: string };

const sessionColumns = "id,host_id,title,description,status,poster_url,viewer_count,started_at,provider,room_name,connection_state,recording_url,playback_url,failure_code,failure_message,last_connected_at,is_premium";

export async function createLiveSession(input: { title: string; description?: string; posterUrl?: string; posterUri?: string; isPremium?: boolean }): Promise<LiveSessionAccess> {
  const access = await invokeLiveKit<LiveSessionAccess & { session: Record<string, unknown> }>({ action: "create", title: input.title, description: input.description, posterUrl: input.posterUrl, isPremium: input.isPremium });
  const session = mapSession(access.session);
  if (input.posterUri && supabase) {
    try {
      const posterUrl = await uploadLivePoster(input.posterUri);
      const { error } = await supabase.from("live_sessions").update({ poster_url: posterUrl }).eq("id", session.id);
      if (!error) session.posterUrl = posterUrl;
    } catch {
      // A poster is optional; keep the valid live room available if media upload fails.
    }
  }
  return { ...access, session };
}
export async function getLiveSessionAccess(sessionId: string): Promise<LiveSessionAccess> {
  if (!isUuid(sessionId)) throw new Error("This live session is not valid.");
  const access = await invokeLiveKit<LiveSessionAccess & { session: Record<string, unknown> }>({ action: "token", sessionId });
  return { ...access, session: mapSession(access.session) };
}
export async function endLiveSession(sessionId: string) {
  if (isUuid(sessionId)) await invokeLiveKit<{ ended: boolean }>({ action: "end", sessionId });
}
export async function loadLiveSession(sessionId: string): Promise<LiveSession | null> {
  if (!supabase || !isUuid(sessionId)) return null;
  const { data, error } = await supabase.from("live_sessions").select(sessionColumns).eq("id", sessionId).maybeSingle();
  if (error) throw error;
  return data ? mapSession(data) : null;
}
export async function loadActiveLiveSessions(limit = 12): Promise<LiveSession[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("list_live_session_previews", { p_limit: limit });
  if (error) throw error;
  return (data ?? []).map(mapSession);
}
export async function loadCreatorActiveLiveSession(hostId: string): Promise<LiveSession | null> {
  if (!supabase || !isUuid(hostId)) return null;
  const { data, error } = await supabase.from("live_sessions").select(sessionColumns).eq("host_id", hostId).eq("status", "live").not("room_name", "is", null).order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data ? mapSession(data) : null;
}
export async function loadLiveSessionMessages(sessionId: string) {
  if (!supabase || !isUuid(sessionId)) return [];
  const { data, error } = await supabase.from("live_session_messages").select("id,session_id,sender_id,content,created_at").eq("session_id", sessionId).order("created_at", { ascending: true }).limit(100);
  if (error) throw error;
  return (data ?? []).map(mapMessage);
}
export async function joinLiveSession(sessionId: string) {
  if (!supabase || !isUuid(sessionId)) return null;
  const { data, error } = await supabase.rpc("join_live_session", { p_session_id: sessionId });
  if (error) throw error;
  const { data: session } = await supabase.from("live_sessions").select("host_id,is_premium").eq("id", sessionId).maybeSingle();
  const { data: auth } = await supabase.auth.getUser();
  if (session?.is_premium && auth.user) {
    void supabase.from("premium_content_engagement").upsert({ user_id: auth.user.id, creator_id: session.host_id, content_type: "live_session", content_id: sessionId, action: "join" }, { onConflict: "user_id,content_type,content_id,action", ignoreDuplicates: true });
  }
  return Number(data ?? 0);
}
export async function leaveLiveSession(sessionId: string) {
  if (!supabase || !isUuid(sessionId)) return;
  const { error } = await supabase.rpc("leave_live_session", { p_session_id: sessionId });
  if (error) throw error;
}
export async function sendLiveSessionMessage(sessionId: string, senderId: string, content: string) {
  if (!supabase || !isUuid(sessionId) || !content.trim()) return null;
  const { data, error } = await supabase.from("live_session_messages").insert({ session_id: sessionId, sender_id: senderId, content: content.trim() }).select("id,session_id,sender_id,content,created_at").single();
  if (error) throw error;
  return mapMessage(data);
}
export function subscribeToLiveSession(sessionId: string, onSession: (session: LiveSession) => void, onMessage: (message: LiveSessionMessage) => void) {
  if (!supabase || !isUuid(sessionId)) return () => undefined;
  const client = supabase;
  const channel = client.channel(`live-session:${sessionId}`)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${sessionId}` }, (payload) => onSession(mapSession(payload.new)))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_session_messages", filter: `session_id=eq.${sessionId}` }, (payload) => onMessage(mapMessage(payload.new))).subscribe();
  return () => { void client.removeChannel(channel); };
}

async function invokeLiveKit<T = LiveSessionAccess>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("Peefit backend is not configured.");
  const { data, error } = await supabase.functions.invoke("livekit-session", { body });
  if (error) throw new Error(await readFunctionError(error));
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}
async function uploadLivePoster(uri: string) {
  if (!supabase) throw new Error("Peefit backend is not configured.");
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new Error("Sign in before starting a live session.");
  const extension = uri.split("?")[0]?.split(".").pop()?.toLowerCase();
  const safeExtension = extension === "png" || extension === "webp" ? extension : "jpg";
  const contentType = safeExtension === "png" ? "image/png" : safeExtension === "webp" ? "image/webp" : "image/jpeg";
  const objectPath = `${authData.user.id}/live-posters/${Date.now()}.${safeExtension}`;
  const body = decode(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }));
  const { error } = await supabase.storage.from("community-media").upload(objectPath, body, { contentType, upsert: false });
  if (error) throw new Error("The live-session poster could not be uploaded.");
  return `storage://community-media/${objectPath}`;
}
async function readFunctionError(error: unknown) {
  const context = (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context;
  try { const payload = await context?.json?.(); if (payload?.error) return payload.error; } catch { /* use SDK message */ }
  return error instanceof Error ? error.message : "Live video is unavailable.";
}
export function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function optionalString(value: unknown) { return typeof value === "string" && value ? value : undefined; }
function mapSession(row: Record<string, unknown>): LiveSession {
  return { id: String(row.id), hostId: String(row.host_id), title: String(row.title), description: optionalString(row.description), status: row.status as LiveSession["status"], posterUrl: optionalString(row.poster_url), viewerCount: Number(row.viewer_count ?? 0), startedAt: optionalString(row.started_at), provider: "livekit", roomName: optionalString(row.room_name), connectionState: (row.connection_state ?? "preparing") as LiveConnectionState, recordingUrl: optionalString(row.recording_url), playbackUrl: optionalString(row.playback_url), failureCode: optionalString(row.failure_code), failureMessage: optionalString(row.failure_message), lastConnectedAt: optionalString(row.last_connected_at), isPremium: Boolean(row.is_premium) };
}
function mapMessage(row: Record<string, unknown>): LiveSessionMessage { return { id: String(row.id), sessionId: String(row.session_id), senderId: String(row.sender_id), content: String(row.content), createdAt: String(row.created_at) }; }
