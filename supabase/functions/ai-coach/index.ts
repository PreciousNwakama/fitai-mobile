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

  const openAIKey = Deno.env.get("OPENAI_API_KEY");
  if (!openAIKey) {
    return jsonResponse({ error: "OPENAI_API_KEY is not configured for the ai-coach function." }, 503);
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
  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-5.5";

  const response = await fetch("https://api.openai.com/v1/responses", {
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

  const result = await response.json();

  if (!response.ok) {
    return jsonResponse(
      {
        error: result?.error?.message ?? "OpenAI request failed."
      },
      response.status
    );
  }

  const reply = extractText(result);
  if (!reply) {
    return jsonResponse({ error: "OpenAI response did not contain text." }, 502);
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
