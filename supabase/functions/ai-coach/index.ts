import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type CoachMessage = {
  role: "user" | "assistant";
  content: string;
};

type CoachRequest = {
  prompt?: string;
  context?: {
    profile?: {
      age?: number;
      gender?: string;
      heightCm?: number;
      weightKg?: number;
      goal?: string;
      activityLevel?: string;
    };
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
  const recentMessages = (body.context?.recentMessages ?? []).slice(-8);
  const openAIKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-5.5";

  if (!openAIKey) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile),
      mode: "fallback"
    });
  }

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        instructions: [
          "You are FitAI, a practical health and fitness coach inside a wellness app.",
          "Give concise, encouraging, action-oriented guidance.",
          "Use the user's profile only as context. Do not diagnose medical conditions.",
          "For medical, injury, eating disorder, medication, pregnancy, or emergency topics, advise consulting a qualified professional.",
          "Keep replies under 160 words unless the user asks for detail."
        ].join(" "),
        input: [
          {
            role: "user",
            content: `User profile context: ${JSON.stringify({
              age: profile.age,
              gender: profile.gender,
              heightCm: profile.heightCm,
              weightKg: profile.weightKg,
              goal: profile.goal,
              activityLevel: profile.activityLevel
            })}`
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
    });
  } catch {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile),
      mode: "fallback"
    });
  }

  const result = await response.json();

  if (!response.ok) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile),
      mode: "fallback",
      providerStatus: response.status,
      providerMessage: result?.error?.message ?? "OpenAI request failed."
    });
  }

  const reply = extractText(result);
  if (!reply) {
    return jsonResponse({
      reply: buildFallbackReply(prompt, profile),
      mode: "fallback"
    });
  }

  return jsonResponse({ reply });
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

function buildFallbackReply(prompt: string, profile: NonNullable<CoachRequest["context"]>["profile"] = {}) {
  const lowerPrompt = prompt.toLowerCase();
  const goal = profile.goal ?? "Stay Healthy";
  const activityLevel = profile.activityLevel ?? "your current activity level";

  if (containsAny(lowerPrompt, ["protein", "meal", "food", "calorie", "nutrition", "diet", "eat"])) {
    return [
      `For your ${goal.toLowerCase()} goal, keep this simple today: build each meal around a lean protein, a high-fiber carb, and colorful produce.`,
      "A practical next step is to log your next meal in Fuel, then check whether protein is still behind target.",
      "This is general wellness guidance, not medical advice."
    ].join(" ");
  }

  if (containsAny(lowerPrompt, ["workout", "exercise", "training", "gym", "run", "cardio", "strength"])) {
    return [
      `Based on ${activityLevel}, choose a workout you can finish cleanly rather than chasing intensity.`,
      "A good default is 5 minutes warmup, 20 to 35 minutes focused training, then 5 minutes cooldown.",
      "If you feel pain, dizziness, or unusual symptoms, stop and speak with a qualified professional."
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
    "This free FitAI coach mode gives general guidance until premium AI is enabled later."
  ].join(" ");
}

function containsAny(value: string, terms: string[]) {
  return terms.some((term) => value.includes(term));
}
