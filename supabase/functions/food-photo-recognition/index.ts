import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type FoodRecognitionRequest = {
  imageBase64?: string;
  imageMimeType?: string;
};

type FoodPhotoEstimate = {
  foodName: string;
  confidence: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: string;
  detectedItems: string[];
  message: string;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const maxBase64Length = 16_000_000;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let body: FoodRecognitionRequest;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const imageBase64 = cleanBase64(body.imageBase64 ?? "");
  if (!imageBase64) {
    return json({ error: "imageBase64 is required" }, 400);
  }

  if (imageBase64.length > maxBase64Length) {
    return json({ error: "The food photo is too large. Please choose a smaller image." }, 413);
  }

  const imageMimeType = supportedImageTypes.has(body.imageMimeType ?? "")
    ? body.imageMimeType!
    : "image/jpeg";
  const openAIKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL") ?? "gpt-6-luna";

  if (!openAIKey) {
    return json(buildFallback("Food photo analysis is temporarily unavailable. Enter or review the meal details manually."));
  }

  try {
    const response = await fetchWithRetry("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        store: false,
        reasoning: { effort: "low" },
        instructions: [
          "You analyze meal photos for Peefit, a global food and fitness app.",
          "Recognize foods from diverse American, African, Asian, European, Middle Eastern, Caribbean, and Latin American cuisines without replacing an unfamiliar dish with a Western equivalent.",
          "Estimate the visible edible portion and total calories, protein, carbohydrates, and fat for the complete pictured meal.",
          "Use the most likely preparation method and ingredients visible in the photo, but do not invent certainty about hidden ingredients.",
          "If the photo is unclear or is not food, use a low confidence score and explain what the user should correct.",
          "Return confidence as a whole-number percentage from 0 to 100, and write serving sizes with plain ASCII decimals such as 1.5 cups.",
          "Nutrition from a single photo is always an estimate. Keep the message concise and tell the user to review the portion and values before saving."
        ].join(" "),
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: "Identify this meal and return one structured nutrition estimate for everything visible on the plate."
              },
              {
                type: "input_image",
                image_url: `data:${imageMimeType};base64,${imageBase64}`,
                detail: "auto"
              }
            ]
          }
        ],
        max_output_tokens: 700,
        text: {
          format: {
            type: "json_schema",
            name: "peefit_food_photo_estimate",
            strict: true,
            schema: {
              type: "object",
              properties: {
                foodName: { type: "string" },
                confidence: { type: "integer", minimum: 0, maximum: 100 },
                calories: { type: "number", minimum: 0 },
                protein: { type: "number", minimum: 0 },
                carbs: { type: "number", minimum: 0 },
                fat: { type: "number", minimum: 0 },
                servingSize: { type: "string" },
                detectedItems: {
                  type: "array",
                  items: { type: "string" },
                  maxItems: 12
                },
                message: { type: "string" }
              },
              required: [
                "foodName",
                "confidence",
                "calories",
                "protein",
                "carbs",
                "fat",
                "servingSize",
                "detectedItems",
                "message"
              ],
              additionalProperties: false
            }
          }
        }
      })
    }, 35_000);

    const result = await response.json();
    if (!response.ok) {
      return json(buildFallback("Food photo analysis could not be completed. Enter or review the meal details manually."));
    }

    const estimate = parseEstimate(extractText(result));
    if (!estimate) {
      return json(buildFallback("The meal could not be identified confidently. Enter or review the meal details manually."));
    }

    return json({
      foodName: estimate.foodName,
      confidence: clamp(estimate.confidence, 0, 100),
      calories: roundNutrition(estimate.calories),
      protein: roundNutrition(estimate.protein),
      carbs: roundNutrition(estimate.carbs),
      fat: roundNutrition(estimate.fat),
      servingSize: estimate.servingSize,
      detectedItems: estimate.detectedItems,
      isEstimated: true,
      requiresManualInput: true,
      source: "openai",
      message: estimate.message || "AI estimate—review the portion and nutrition before saving."
    });
  } catch {
    return json(buildFallback("Food photo analysis is temporarily unavailable. Enter or review the meal details manually."));
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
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
    await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
  }
  throw lastError ?? new Error("OpenAI request failed.");
}

function buildFallback(message: string) {
  return {
    foodName: "Meal photo needs review",
    confidence: 0,
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    servingSize: "Enter serving size",
    detectedItems: [],
    isEstimated: true,
    requiresManualInput: true,
    source: "fallback",
    message
  };
}

function extractText(result: Record<string, unknown>) {
  if (typeof result.output_text === "string") {
    return result.output_text;
  }

  const output = Array.isArray(result.output) ? result.output : [];
  for (const item of output) {
    if (!item || typeof item !== "object") continue;
    const content = Array.isArray((item as { content?: unknown[] }).content)
      ? (item as { content: unknown[] }).content
      : [];
    for (const part of content) {
      if (!part || typeof part !== "object") continue;
      const text = (part as { text?: unknown }).text;
      if (typeof text === "string" && text.trim()) return text;
    }
  }

  return "";
}

function parseEstimate(value: string): FoodPhotoEstimate | null {
  try {
    const parsed = JSON.parse(value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")) as Partial<FoodPhotoEstimate>;
    if (
      typeof parsed.foodName !== "string"
      || typeof parsed.confidence !== "number"
      || typeof parsed.calories !== "number"
      || typeof parsed.protein !== "number"
      || typeof parsed.carbs !== "number"
      || typeof parsed.fat !== "number"
      || typeof parsed.servingSize !== "string"
      || !Array.isArray(parsed.detectedItems)
      || typeof parsed.message !== "string"
    ) {
      return null;
    }

    return parsed as FoodPhotoEstimate;
  } catch {
    return null;
  }
}

function cleanBase64(value: string) {
  const payload = value.includes(",") ? value.split(",").pop() ?? "" : value;
  return payload.replace(/\s/g, "");
}

function roundNutrition(value: number) {
  return Math.max(0, Math.round(value * 10) / 10);
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}
