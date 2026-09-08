import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const userOwnedTables = [
  "community_likes",
  "community_comments",
  "community_posts",
  "user_subscriptions",
  "app_event_logs",
  "chat_history",
  "calendar_events",
  "body_reports_history",
  "body_reports",
  "blood_pressure_readings",
  "daily_summaries",
  "water_logs",
  "daily_steps",
  "workout_logs",
  "workouts",
  "saved_meals",
  "favorite_foods",
  "recent_foods",
  "food_logs",
  "profiles"
];

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Account deletion is not configured." }, 500);
  }

  if (!authorization) {
    return jsonResponse({ error: "Missing authorization header." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: authorization
      }
    }
  });

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: "Invalid or expired session." }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const userId = userData.user.id;
  const deletionErrors: Array<{ table: string; message: string }> = [];

  for (const table of userOwnedTables) {
    const idColumn = table === "profiles" ? "id" : "user_id";
    const { error } = await adminClient.from(table).delete().eq(idColumn, userId);

    if (error) {
      deletionErrors.push({ table, message: error.message });
    }
  }

  if (deletionErrors.length) {
    return jsonResponse({ error: "Could not delete all account data.", details: deletionErrors }, 500);
  }

  const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteUserError) {
    return jsonResponse({ error: deleteUserError.message }, 500);
  }

  return jsonResponse({ deleted: true });
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}
