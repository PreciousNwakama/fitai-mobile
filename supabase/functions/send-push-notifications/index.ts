import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

type ExpoTicket = {
  status?: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
};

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
  const { data: notifications, error: notificationError } = await admin
    .from("notifications")
    .select("id,user_id,type,title,message")
    .eq("user_id", authData.user.id)
    .order("created_at", { ascending: true })
    .limit(100);

  if (notificationError) return json({ error: notificationError.message }, 500);
  const notificationById = new Map((notifications ?? []).map((item) => [item.id, item]));
  const notificationIds = [...notificationById.keys()];
  if (!notificationIds.length) return json({ delivered: 0, processed: 0 });

  const { data: queue, error: queueError } = await admin
    .from("notification_delivery_queue")
    .select("id,notification_id,attempts")
    .in("notification_id", notificationIds)
    .in("status", ["pending", "failed"])
    .lt("attempts", 5)
    .order("created_at", { ascending: true })
    .limit(25);

  if (queueError) return json({ error: queueError.message }, 500);

  const { data: tokens, error: tokenError } = await admin
    .from("notification_push_tokens")
    .select("token")
    .eq("user_id", authData.user.id);

  if (tokenError) return json({ error: tokenError.message }, 500);
  const validTokens = [...new Set((tokens ?? []).map((item) => item.token).filter(isExpoPushToken))];

  let delivered = 0;
  let processed = 0;
  for (const item of queue ?? []) {
    const notification = notificationById.get(item.notification_id);
    if (!notification) continue;
    // Re-check current mute state for events queued before the user muted a group.
    if (notification.type === "message" || notification.type === "group_invite") {
      const {data:allowed,error:muteError}=await admin.rpc("chat_notification_push_allowed",{target:notification.id});
      if(muteError)continue;
      if(!allowed){await markQueue(admin,item.id,"sent",null);processed+=1;continue;}
    }

    const { data: claimed } = await admin
      .from("notification_delivery_queue")
      .update({
        status: "processing",
        attempts: Number(item.attempts ?? 0) + 1,
        last_error: null
      })
      .eq("id", item.id)
      .in("status", ["pending", "failed"])
      .select("id")
      .maybeSingle();

    if (!claimed) continue;
    processed += 1;

    if (!validTokens.length) {
      await markQueue(admin, item.id, "failed", "No valid Expo push token is registered for this user.");
      continue;
    }

    try {
      const messages = validTokens.map((token) => ({
        to: token,
        sound: "default",
        title: notification.title,
        body: notification.message,
        data: { peefitNotificationId: notification.id }
      }));
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(messages)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        await markQueue(admin, item.id, "failed", `Expo push service returned HTTP ${response.status}.`);
        continue;
      }

      const tickets: ExpoTicket[] = Array.isArray(payload?.data) ? payload.data : [];
      const errors = tickets.filter((ticket) => ticket.status === "error");
      const invalidIndexes = tickets
        .map((ticket, index) => ticket.details?.error === "DeviceNotRegistered" ? index : -1)
        .filter((index) => index >= 0);

      if (invalidIndexes.length) {
        await admin
          .from("notification_push_tokens")
          .delete()
          .eq("user_id", authData.user.id)
          .in("token", invalidIndexes.map((index) => validTokens[index]));
      }

      if (errors.length === tickets.length && tickets.length > 0) {
        const reason = errors.map((ticket) => ticket.message ?? ticket.details?.error ?? "Push rejected").join("; ");
        await markQueue(admin, item.id, "failed", reason.slice(0, 1000));
        continue;
      }

      await markQueue(admin, item.id, "sent", null);
      delivered += tickets.filter((ticket) => ticket.status === "ok").length;
    } catch (error) {
      await markQueue(admin, item.id, "failed", error instanceof Error ? error.message : "Push delivery failed.");
    }
  }

  return json({ delivered, processed });
});

function isExpoPushToken(token: unknown): token is string {
  return typeof token === "string" && /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(token);
}

async function markQueue(
  admin: ReturnType<typeof createClient>,
  id: string,
  status: "sent" | "failed",
  lastError: string | null
) {
  await admin
    .from("notification_delivery_queue")
    .update({
      status,
      processed_at: status === "sent" ? new Date().toISOString() : null,
      last_error: lastError
    })
    .eq("id", id);
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}
