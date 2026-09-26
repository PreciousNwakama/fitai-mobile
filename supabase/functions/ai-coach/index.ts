import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type CoachMessage = {
  role: "user" | "assistant";
  content: string;
};

type CoachRequest = {
  prompt?: string;
  context?: {
    profile?: Record<string, unknown>;
    today?: Record<string, unknown>;
    bodyReport?: Record<string, unknown>;
    recentMessages?: CoachMessage[];
  };
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  let body: CoachRequest;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return jsonResponse({ error: "Prompt is required." }, 400);
  }

  const profile = body.context?.profile ?? {};
  const today = body.context?.today ?? {};
  const bodyReport = body.context?.bodyReport ?? {};
  const recentMessages = (body.context?.recentMessages ?? []).slice(-8);
  const openAIKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-6-luna";

  if (!openAIKey) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile, today),
      mode: "fallback"
    });
  }

  let response: Response;
  try {
    response = await fetchWithRetry("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        store: false,
        instructions: [
          "You are Peefit, a practical health and fitness coach inside a wellness app.",
          "Give concise, encouraging, action-oriented guidance.",
          "Use the provided Peefit profile, today metrics, body report, meals, workouts, water, steps, and progress context when relevant. Do not diagnose medical conditions.",
          "For medical, injury, eating disorder, medication, pregnancy, or emergency topics, advise consulting a qualified professional.",
          "Keep replies under 160 words unless the user asks for detail."
        ].join(" "),
        input: [
          {
            role: "user",
            content: `Peefit user context: ${JSON.stringify({ profile, today, bodyReport })}`
          },
          ...recentMessages.map((message) => ({
            role: message.role,
            content: message.content
          })),
          {
            role: "user",
            content: prompt
          }
        ],
        max_output_tokens: 450
      })
    }, 25_000);
  } catch (providerError) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile, today),
      mode: "fallback",
      providerMessage: providerError instanceof Error ? providerError.message : "OpenAI request could not be reached."
    });
  }

  const result = await response.json();

  if (!response.ok) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile, today),
      mode: "fallback",
      providerStatus: response.status,
      providerMessage: result?.error?.message ?? "OpenAI request failed."
    });
  }

  const reply = extractText(result);
  if (!reply) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile, today),
      mode: "fallback"
    });
  }

  return jsonResponse({ reply, mode: "ai" });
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

async function fetchWithRetry(url: string, init: RequestInit, timeoutMs: number) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (![408, 409, 429, 500, 502, 503, 504].includes(response.status) || attempt === 1) return response;
      await response.body?.cancel();
    } catch (error) {
      lastError = error;
      if (attempt === 1) throw error;
    } finally {
      clearTimeout(timeout);
    }
    await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
  }
  throw lastError ?? new Error("OpenAI request failed.");
}

function extractText(result: {
  output_text?: string;
  output?: Array<{
    content?: Array<{
      text?: string;
      type?: string;
    }>;
  }>;
}) {
  if (typeof result.output_text === "string") {
    return result.output_text.trim();
  }

  return (
    result.output
      ?.flatMap((item) => item.content ?? [])
      .map((content) => content.text)
      .filter(Boolean)
      .join("\n")
      .trim() ?? ""
  );
}

function buildFallbackReply(prompt: string, profile: Record<string, unknown> = {}, today: Record<string, unknown> = {}) {
  const lowerPrompt = prompt.toLowerCase();
  const goal = String(profile.goal ?? profile.fitnessGoal ?? "Stay Healthy");
  const activityLevel = String(profile.activityLevel ?? "your current activity level");
  const steps = Number(today.steps ?? 0);
  const stepGoal = Number(today.stepGoal ?? 0);
  const calories = Number(today.caloriesConsumed ?? 0);
  const protein = Number(today.proteinCurrent ?? 0);
  const proteinGoal = Number(today.proteinGoal ?? 0);
  const water = Number(today.waterCurrentL ?? 0);
  const waterGoal = Number(today.waterGoalL ?? 0);

  if (containsAny(lowerPrompt, ["protein", "meal", "food", "calorie", "nutrition", "diet", "eat"])) {
    return [
      `For your ${goal.toLowerCase()} goal, keep this simple today: build each meal around a lean protein, a high-fiber carb, and colorful produce.`,
      `Today you are around ${protein}g / ${proteinGoal || "your"}g protein and ${calories} kcal logged. Review your next meal before saving so your targets stay accurate.`,
      "This is general wellness guidance, not medical advice."
    ].join(" ");
  }

  if (containsAny(lowerPrompt, ["workout", "exercise", "training", "gym", "run", "cardio", "strength"])) {
    return [
      `Based on ${activityLevel}, choose a workout you can finish cleanly rather than chasing intensity. Your steps are around ${steps.toLocaleString()}${stepGoal ? ` / ${stepGoal.toLocaleString()}` : ""} today.`,
      "A good default is 5 minutes warmup, 20 to 35 minutes focused training, then 5 minutes cooldown.",
      "If you feel pain, dizziness, or unusual symptoms, stop and speak with a qualified professional."
    ].join(" ");
  }

  if (containsAny(lowerPrompt, ["water", "hydrate", "hydration", "drink"])) {
    return [
      `You are around ${water.toFixed(1)}L${waterGoal ? ` / ${waterGoal.toFixed(1)}L` : ""} today.`,
      "Add a small glass now, then spread the rest through the day instead of catching up all at once."
    ].join(" ");
  }

  if (containsAny(lowerPrompt, ["tired", "sleep", "recovery", "sore", "rest"])) {
    return [
      "For recovery, prioritize sleep, hydration, and an easier movement day.",
      "Try a walk, mobility work, and a protein-forward meal rather than a hard session.",
      "If soreness feels sharp or unusual, treat it cautiously."
    ].join(" ");
  }

  return [
    `For your ${goal.toLowerCase()} goal, pick one small action for the next hour: log a meal, drink water, take a short walk, or complete a planned workout.`,
    "Small, consistent actions matter more than perfect days.",
    "Peefit is using your profile and today's logged context when available."
  ].join(" ");
}

function containsAny(value: string, terms: string[]) {
  return terms.some((term) => value.includes(term));
}
