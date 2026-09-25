import { supabase } from "../lib/supabase";

export type LiveSession = {
  id: string;
  hostId: string;
  title: string;
  description?: string;
  status: "scheduled" | "live" | "ended";
  posterUrl?: string;
  streamUrl?: string;
  viewerCount: number;
  startedAt?: string;
};

export type LiveSessionMessage = { id: string; sessionId: string; senderId: string; content: string; createdAt: string };

export async function createLiveSession(input: { hostId: string; title: string; description?: string; posterUrl?: string }) {
  if (!supabase || !isUuid(input.hostId)) return null;
  const { data, error } = await supabase.from("live_sessions").insert({
    host_id: input.hostId,
    title: input.title.trim() || "Peefit live session",
    description: input.description?.trim() || null,
    poster_url: input.posterUrl ?? null,
    status: "live",
    started_at: new Date().toISOString()
  }).select("id,host_id,title,description,status,poster_url,stream_url,viewer_count,started_at").single();
  if (error) throw error;
  return mapSession(data);
}

export async function endLiveSession(sessionId: string) {
  if (!supabase || !isUuid(sessionId)) return;
  const { error } = await supabase.from("live_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", sessionId);
  if (error) throw error;
}

export async function loadLiveSession(sessionId: string): Promise<LiveSession | null> {
  if (!supabase || !isUuid(sessionId)) return null;
  const { data, error } = await supabase.from("live_sessions").select("id,host_id,title,description,status,poster_url,stream_url,viewer_count,started_at").eq("id", sessionId).maybeSingle();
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
  return Number(data ?? 0);
}

export async function leaveLiveSession(sessionId: string) {
  if (!supabase || !isUuid(sessionId)) return;
  const { error } = await supabase.rpc("leave_live_session", { p_session_id: sessionId });
  if (error) throw error;
}

export async function sendLiveSessionMessage(sessionId: string, senderId: string, content: string) {
  if (!supabase || !isUuid(sessionId)) return null;
  const { data, error } = await supabase.from("live_session_messages").insert({ session_id: sessionId, sender_id: senderId, content: content.trim() }).select("id,session_id,sender_id,content,created_at").single();
  if (error) throw error;
  return mapMessage(data);
}

export function subscribeToLiveSession(sessionId: string, onSession: (session: LiveSession) => void, onMessage: (message: LiveSessionMessage) => void) {
  if (!supabase || !isUuid(sessionId)) return () => undefined;
  const client = supabase;
  const channel = client.channel(`live-session:${sessionId}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${sessionId}` }, (payload) => onSession(mapSession(payload.new))).on("postgres_changes", { event: "INSERT", schema: "public", table: "live_session_messages", filter: `session_id=eq.${sessionId}` }, (payload) => onMessage(mapMessage(payload.new))).subscribe();
  return () => { void client.removeChannel(channel); };
}

export function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function mapSession(row: Record<string, unknown>): LiveSession { return { id: row.id as string, hostId: row.host_id as string, title: row.title as string, description: row.description as string | undefined, status: row.status as LiveSession["status"], posterUrl: row.poster_url as string | undefined, streamUrl: row.stream_url as string | undefined, viewerCount: Number(row.viewer_count ?? 0), startedAt: row.started_at as string | undefined }; }
function mapMessage(row: Record<string, unknown>): LiveSessionMessage { return { id: row.id as string, sessionId: row.session_id as string, senderId: row.sender_id as string, content: row.content as string, createdAt: row.created_at as string }; }
