import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) return json({ error: "Push delivery is not configured." }, 500);
  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "Missing authorization header." }, 401);
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "Invalid session." }, 401);
  const admin = createClient(url, serviceRoleKey);
  const { data: queue, error: queueError } = await admin.from("notification_delivery_queue").select("id,notification_id,attempts").in("status", ["pending", "failed"]).order("created_at", { ascending: true }).limit(25);
  if (queueError) return json({ error: queueError.message }, 500);
  let sent = 0;
  for (const item of queue ?? []) {
    const { data: notification } = await admin.from("notifications").select("id,user_id,title,message").eq("id", item.notification_id).eq("user_id", authData.user.id).maybeSingle();
    if (!notification) continue;
    const { data: claimed } = await admin
      .from("notification_delivery_queue")
      .update({ status: "processing", attempts: Number(item.attempts ?? 0) + 1 })
      .eq("id", item.id)
      .in("status", ["pending", "failed"])
      .select("id")
      .maybeSingle();
    if (!claimed) continue;
    const { data: tokens } = await admin.from("notification_push_tokens").select("token").eq("user_id", notification.user_id);
    const messages = (tokens ?? []).map((token) => ({ to: token.token, sound: "default", title: notification.title, body: notification.message, data: { fitaiNotificationId: notification.id } }));
    if (!messages.length) {
      await admin.from("notification_delivery_queue").update({ status: "sent", processed_at: new Date().toISOString(), last_error: null }).eq("id", item.id);
      continue;
    }
    const response = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(messages) });
    if (response.ok) {
      await admin.from("notification_delivery_queue").update({ status: "sent", processed_at: new Date().toISOString(), last_error: null }).eq("id", item.id);
      sent += messages.length;
    } else {
      await admin.from("notification_delivery_queue").update({ status: "failed", last_error: await response.text() }).eq("id", item.id);
    }
  }
  return json({ delivered: sent });
});

function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
