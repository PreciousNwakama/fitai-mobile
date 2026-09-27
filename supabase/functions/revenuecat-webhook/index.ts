import { createClient } from "npm:@supabase/supabase-js@2";

const encoder = new TextEncoder();
const entitlementId = "peefit_premium";

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = Deno.env.get("REVENUECAT_WEBHOOK_AUTH")?.trim();
  const signingSecret = Deno.env.get("REVENUECAT_WEBHOOK_SIGNING_SECRET")?.trim();
  if (!authorization || !signingSecret) return json({ error: "Webhook is not configured" }, 503);
  if (!constantTimeEqual(request.headers.get("authorization") ?? "", authorization)) return json({ error: "Unauthorized" }, 401);

  const rawBody = await request.text();
  const signature = request.headers.get("x-revenuecat-webhook-signature") ?? "";
  if (!(await verifySignature(rawBody, signature, signingSecret))) return json({ error: "Invalid signature" }, 401);

  let body: Record<string, unknown>;
  try { body = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON" }, 400); }
  const event = asRecord(body.event);
  const eventId = stringValue(event.id);
  const eventType = stringValue(event.type);
  const appUserId = resolveAppUserId(event);
  if (!eventId || !eventType) return json({ error: "Missing event identity" }, 400);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  const { error: eventError } = await admin.from("revenuecat_webhook_events").insert({
    event_id: eventId,
    event_type: eventType,
    app_user_id: appUserId,
    environment: stringValue(event.environment),
    payload: body,
    processed_at: null,
    processing_error: null,
  });
  if (eventError?.code === "23505") {
    const { data: existing } = await admin.from("revenuecat_webhook_events").select("processed_at").eq("event_id", eventId).maybeSingle();
    if (existing?.processed_at) return json({ received: true, duplicate: true });
  }
  if (eventError && eventError.code !== "23505") return json({ error: "Could not record event" }, 500);

  if (!appUserId || !isUuid(appUserId)) {
    await markProcessed(admin, eventId);
    return json({ received: true, ignored: "non-Peefit app user" });
  }

  const entitlementIds = arrayOfStrings(event.entitlement_ids);
  const eventEntitlementId = stringValue(event.entitlement_id);
  if (entitlementIds.length > 0 ? !entitlementIds.includes(entitlementId) : eventEntitlementId && eventEntitlementId !== entitlementId) {
    await markProcessed(admin, eventId);
    return json({ received: true, ignored: "unrelated entitlement" });
  }

  const expiresAtMs = numberValue(event.expiration_at_ms);
  const activeUntilExpiration = !expiresAtMs || expiresAtMs > Date.now();
  const inactiveEvents = new Set(["EXPIRATION", "REFUND", "SUBSCRIPTION_PAUSED"]);
  const active = !inactiveEvents.has(eventType) && activeUntilExpiration;
  const canceled = eventType === "CANCELLATION";
  const productId = stringValue(event.product_id);
  const plan = productId.toLowerCase().includes("annual") || productId.toLowerCase().includes("year") ? "premium_yearly" : "premium_monthly";
  const status = eventType === "BILLING_ISSUE" ? "billing_issue" : active ? (canceled ? "canceled" : "active") : eventType === "REFUND" ? "refunded" : eventType === "SUBSCRIPTION_PAUSED" ? "paused" : "expired";

  const { error: subscriptionError } = await admin.from("user_subscriptions").upsert({
    user_id: appUserId,
    plan,
    status,
    start_date: isoFromMs(numberValue(event.purchased_at_ms)),
    end_date: isoFromMs(expiresAtMs),
    entitlement_id: entitlementId,
    product_id: productId || null,
    store: stringValue(event.store) || null,
    environment: stringValue(event.environment) || null,
    is_active: active,
    will_renew: active && !canceled,
    period_type: stringValue(event.period_type) || null,
    revenuecat_app_user_id: appUserId,
    original_transaction_id: stringValue(event.original_transaction_id) || null,
    last_event_id: eventId,
    last_event_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  if (subscriptionError) {
    await admin.from("revenuecat_webhook_events").update({ processing_error: subscriptionError.message }).eq("event_id", eventId);
    return json({ error: "Could not update entitlement" }, 500);
  }
  await markProcessed(admin, eventId);
  return json({ received: true, active, status });
});

async function markProcessed(admin: ReturnType<typeof createClient>, eventId: string) {
  await admin.from("revenuecat_webhook_events").update({ processed_at: new Date().toISOString(), processing_error: null }).eq("event_id", eventId);
}

async function verifySignature(body: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((part) => part.trim().split("=", 2)));
  const timestamp = parts.t;
  const supplied = parts.v1;
  if (!timestamp || !supplied || !/^\d+$/.test(timestamp) || !/^[0-9a-f]{64}$/i.test(supplied)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`));
  const expected = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(expected, supplied.toLowerCase());
}

function resolveAppUserId(event: Record<string, unknown>) {
  const direct = stringValue(event.app_user_id);
  if (isUuid(direct)) return direct;
  return arrayOfStrings(event.aliases).find(isUuid) ?? "";
}
function constantTimeEqual(left: string, right: string) { if (left.length !== right.length) return false; let result = 0; for (let i = 0; i < left.length; i += 1) result |= left.charCodeAt(i) ^ right.charCodeAt(i); return result === 0; }
function asRecord(value: unknown) { return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function stringValue(value: unknown) { return typeof value === "string" ? value : ""; }
function numberValue(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? value : undefined; }
function arrayOfStrings(value: unknown) { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []; }
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function isoFromMs(value?: number) { return value ? new Date(value).toISOString() : null; }
function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }); }
