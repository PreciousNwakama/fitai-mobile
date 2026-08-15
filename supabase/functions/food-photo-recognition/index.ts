import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

type FoodRecognitionRequest = {
  imageBase64?: string;
};

type SpoonacularImageResponse = {
  category?: {
    name?: string;
    probability?: number;
    confidence?: number;
  };
  nutrition?: {
    calories?: { value?: number };
    protein?: { value?: number };
    carbs?: { value?: number };
    fat?: { value?: number };
  };
  recipes?: Array<{ title?: string }>;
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
  bowl: { calories: 420, protein: 24, carbs: 55, fat: 12, servingSize: "1 bowl" }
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

    const spoonacularApiKey = Deno.env.get("SPOONACULAR_API_KEY");
    if (!spoonacularApiKey) {
      return json({
        foodName: "Photo meal estimate",
        confidence: 42,
        calories: 320,
        protein: 22,
        carbs: 34,
        fat: 12,
        servingSize: "1 plate",
        isEstimated: true,
        requiresManualInput: true,
        message: "Food recognition provider is not configured yet. Showing a reviewable estimate."
      });
    }

    const response = await fetch("https://api.spoonacular.com/food/images/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": spoonacularApiKey
      },
      body: JSON.stringify({ image: body.imageBase64 })
    });

    if (!response.ok) {
      return json({
        foodName: "Photo meal estimate",
        confidence: 40,
        calories: 320,
        protein: 22,
        carbs: 34,
        fat: 12,
        servingSize: "1 plate",
        isEstimated: true,
        requiresManualInput: true,
        message: "Food recognition is temporarily unavailable. Please review this estimate."
      });
    }

    const data = await response.json() as SpoonacularImageResponse;
    const foodName = data.category?.name ?? data.recipes?.find((recipe) => recipe.title)?.title ?? "Photo meal estimate";
    const confidence = normalizeConfidence(data.category?.confidence ?? data.category?.probability ?? 0.5);
    const estimate = estimateNutrition(foodName);

    return json({
      foodName,
      confidence,
      calories: roundNutrition(data.nutrition?.calories?.value ?? estimate.calories),
      protein: roundNutrition(data.nutrition?.protein?.value ?? estimate.protein),
      carbs: roundNutrition(data.nutrition?.carbs?.value ?? estimate.carbs),
      fat: roundNutrition(data.nutrition?.fat?.value ?? estimate.fat),
      servingSize: estimate.servingSize,
      isEstimated: true,
      requiresManualInput: confidence < 55,
      message: confidence < 55 ? "Please confirm this meal before saving." : undefined
    });
  } catch {
    return json({ error: "Food recognition failed." }, 500);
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
