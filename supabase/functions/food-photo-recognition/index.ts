import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

type FoodRecognitionRequest = {
  imageBase64?: string;
  imageMimeType?: string;
};

type LogMealFoodCandidate = {
  name?: string;
  foodName?: string;
  food_name?: string;
  prob?: number;
  probability?: number;
  confidence?: number;
  recognition_results?: LogMealFoodCandidate[];
};

type LogMealRecognitionResponse = {
  imageId?: number | string;
  image_id?: number | string;
  foodName?: string;
  food_name?: string;
  segmentation_results?: LogMealFoodCandidate[];
  recognition_results?: LogMealFoodCandidate[];
  foodFamily?: LogMealFoodCandidate[];
  foodType?: LogMealFoodCandidate[];
  foodgroups?: LogMealFoodCandidate[];
};

type LogMealNutritionResponse = {
  nutritional_info?: {
    calories?: number;
    totalNutrients?: Record<string, { quantity?: number; unit?: string }>;
  };
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const nutritionByFood: Record<string, { calories: number; protein: number; carbs: number; fat: number; servingSize: string }> = {
  salad: { calories: 250, protein: 15, carbs: 20, fat: 12, servingSize: "1 bowl" },
  chicken: { calories: 350, protein: 40, carbs: 10, fat: 18, servingSize: "1 serving" },
  rice: { calories: 200, protein: 4, carbs: 45, fat: 1, servingSize: "1 cup" },
  pasta: { calories: 350, protein: 12, carbs: 70, fat: 3, servingSize: "1 cup" },
  pizza: { calories: 300, protein: 15, carbs: 35, fat: 12, servingSize: "1 slice" },
  sandwich: { calories: 350, protein: 20, carbs: 40, fat: 15, servingSize: "1 sandwich" },
  soup: { calories: 150, protein: 8, carbs: 18, fat: 5, servingSize: "1 bowl" },
  fruit: { calories: 80, protein: 1, carbs: 20, fat: 1, servingSize: "1 serving" },
  vegetable: { calories: 50, protein: 2, carbs: 10, fat: 1, servingSize: "1 cup" },
  egg: { calories: 70, protein: 6, carbs: 1, fat: 5, servingSize: "1 large" },
  oatmeal: { calories: 150, protein: 5, carbs: 27, fat: 3, servingSize: "1 cup" },
  yogurt: { calories: 120, protein: 10, carbs: 15, fat: 3, servingSize: "1 cup" },
  smoothie: { calories: 200, protein: 8, carbs: 35, fat: 4, servingSize: "1 glass" },
  burger: { calories: 450, protein: 25, carbs: 40, fat: 25, servingSize: "1 burger" },
  fries: { calories: 300, protein: 4, carbs: 40, fat: 15, servingSize: "1 serving" },
  bowl: { calories: 420, protein: 24, carbs: 55, fat: 12, servingSize: "1 bowl" },
  beans: { calories: 260, protein: 15, carbs: 45, fat: 2, servingSize: "1 cup" },
  stew: { calories: 320, protein: 22, carbs: 18, fat: 18, servingSize: "1 plate" }
};

serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await request.json() as FoodRecognitionRequest;
    if (!body.imageBase64) {
      return json({ error: "imageBase64 is required" }, 400);
    }

    const logMealApiKey = Deno.env.get("LOGMEAL_API_KEY");
    if (!logMealApiKey) {
      return json(buildFallback("Food recognition provider is not configured yet. Showing a reviewable estimate."));
    }

    const recognition = await recognizeWithLogMeal(body.imageBase64, body.imageMimeType, logMealApiKey);
    const estimate = estimateNutrition(recognition.foodName);
    const nutrition = recognition.imageId ? await getLogMealNutrition(recognition.imageId, logMealApiKey) : null;

    return json({
      foodName: recognition.foodName,
      confidence: recognition.confidence,
      calories: roundNutrition(nutrition?.calories ?? estimate.calories),
      protein: roundNutrition(nutrition?.protein ?? estimate.protein),
      carbs: roundNutrition(nutrition?.carbs ?? estimate.carbs),
      fat: roundNutrition(nutrition?.fat ?? estimate.fat),
      servingSize: estimate.servingSize,
      isEstimated: !nutrition,
      requiresManualInput: recognition.confidence < 65 || !nutrition,
      source: "logmeal",
      message: recognition.confidence < 65 || !nutrition ? "Please confirm this meal before saving." : undefined
    });
  } catch {
    return json(buildFallback("Food recognition is temporarily unavailable. Please review this estimate."));
  }
});

async function recognizeWithLogMeal(imageBase64: string, imageMimeType = "image/jpeg", apiKey: string) {
  const formData = new FormData();
  const imageBytes = base64ToBytes(imageBase64);
  formData.append("image", new Blob([imageBytes], { type: imageMimeType }), "meal.jpg");

  const response = await fetch("https://api.logmeal.com/v2/image/segmentation/complete", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: formData
  });

  if (!response.ok) {
    throw new Error(`LogMeal recognition failed with ${response.status}`);
  }

  const data = await response.json() as LogMealRecognitionResponse;
  const candidate = getBestCandidate(data);
  const foodName = candidate?.name
    ?? candidate?.foodName
    ?? candidate?.food_name
    ?? data.foodName
    ?? data.food_name
    ?? "Photo meal estimate";

  return {
    foodName,
    confidence: normalizeConfidence(candidate?.confidence ?? candidate?.probability ?? candidate?.prob ?? 0.58),
    imageId: data.imageId ?? data.image_id
  };
}

async function getLogMealNutrition(imageId: string | number, apiKey: string) {
  try {
    const response = await fetch("https://api.logmeal.com/v2/nutrition/recipe/nutritionalInfo", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ imageId })
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json() as LogMealNutritionResponse;
    const nutrients = data.nutritional_info?.totalNutrients ?? {};

    return {
      calories: readNutrient(nutrients, ["ENERC_KCAL", "Energy", "Calories"]) ?? data.nutritional_info?.calories,
      protein: readNutrient(nutrients, ["PROCNT", "Protein"]),
      carbs: readNutrient(nutrients, ["CHOCDF", "Carbohydrate", "Carbs"]),
      fat: readNutrient(nutrients, ["FAT", "Fat"])
    };
  } catch {
    return null;
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

function buildFallback(message: string) {
  return {
    foodName: "Photo meal estimate",
    confidence: 42,
    calories: 320,
    protein: 22,
    carbs: 34,
    fat: 12,
    servingSize: "1 plate",
    isEstimated: true,
    requiresManualInput: true,
    source: "fallback",
    message
  };
}

function estimateNutrition(foodName: string) {
  const lowerName = foodName.toLowerCase();
  const match = Object.entries(nutritionByFood).find(([key]) => lowerName.includes(key));
  return match?.[1] ?? { calories: 250, protein: 10, carbs: 25, fat: 10, servingSize: "1 serving" };
}

function normalizeConfidence(value: number) {
  return Math.min(100, Math.max(1, Math.round(value > 1 ? value : value * 100)));
}

function roundNutrition(value: number) {
  return Math.max(0, Math.round(value * 10) / 10);
}

function base64ToBytes(base64: string) {
  const cleaned = base64.includes(",") ? base64.split(",").pop() ?? base64 : base64;
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function getBestCandidate(data: LogMealRecognitionResponse) {
  const candidates = [
    ...(data.segmentation_results ?? []),
    ...(data.recognition_results ?? []),
    ...(data.foodFamily ?? []),
    ...(data.foodType ?? []),
    ...(data.foodgroups ?? [])
  ].flatMap((candidate) => [candidate, ...(candidate.recognition_results ?? [])]);

  return candidates.sort((left, right) =>
    (right.confidence ?? right.probability ?? right.prob ?? 0)
    - (left.confidence ?? left.probability ?? left.prob ?? 0)
  )[0];
}

function readNutrient(nutrients: Record<string, { quantity?: number }>, keys: string[]) {
  for (const key of keys) {
    const exact = nutrients[key]?.quantity;
    if (typeof exact === "number") {
      return exact;
    }

    const nutrientKey = Object.keys(nutrients).find((name) => name.toLowerCase().includes(key.toLowerCase()));
    const value = nutrientKey ? nutrients[nutrientKey]?.quantity : undefined;
    if (typeof value === "number") {
      return value;
    }
  }

  return undefined;
}
