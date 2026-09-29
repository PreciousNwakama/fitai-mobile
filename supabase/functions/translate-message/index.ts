import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const { text, targetLanguage } = await request.json().catch(() => ({}));
  if (typeof text !== "string" || !text.trim() || typeof targetLanguage !== "string") return json({ error: "Text and targetLanguage are required" }, 400);
  if (text.length > 5000) return json({ error: "Message is too long" }, 400);
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "Translation is unavailable" }, 503);
  const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") ?? "gpt-6-luna", store: false, instructions: `Translate the user's message into ${targetLanguage}. Return only the translation, preserving names, emoji, tone, and line breaks.`, input: text, max_output_tokens: 1200 }) });
  const result = await response.json();
  const translation = result.output?.flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content ?? []).find((item: { type?: string }) => item.type === "output_text")?.text;
  return response.ok && translation ? json({ translation }) : json({ error: result.error?.message ?? "Translation failed" }, 502);
});

function json(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } }); }
