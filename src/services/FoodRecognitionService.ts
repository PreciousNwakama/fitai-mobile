import axios from "axios";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";

import { supabase } from "../lib/supabase";

export type FoodRecognitionResult = {
  foodName?: string;
  confidence: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  servingSize?: string;
  isEstimated: boolean;
  requiresManualInput: boolean;
  source: "edge" | "spoonacular" | "offline";
  message?: string;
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
  recipes?: Array<{
    title?: string;
    imageType?: string;
  }>;
};

type NutritionEstimate = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: string;
};

type EdgeFoodRecognitionResponse = {
  foodName?: string;
  confidence?: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  servingSize?: string;
  isEstimated?: boolean;
  requiresManualInput?: boolean;
  message?: string;
};

const spoonacularApiKey = process.env.EXPO_PUBLIC_SPOONACULAR_API_KEY;
const spoonacularBaseUrl = "https://api.spoonacular.com";

const nutritionByFood: Record<string, NutritionEstimate> = {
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

export class FoodRecognitionService {
  async recognizeFoodFromImage(imageUri: string): Promise<FoodRecognitionResult> {
    if (!imageUri) {
      return this.fallbackRecognition();
    }

    if (!spoonacularApiKey) {
      return this.fallbackRecognition();
    }

    try {
      const base64Image = await this.imageToBase64(imageUri);
      const edgeResult = await this.recognizeWithEdgeFunction(base64Image);
      if (edgeResult) {
        return edgeResult;
      }

      if (!spoonacularApiKey) {
        return this.fallbackRecognition();
      }

      const { data } = await axios.post<SpoonacularImageResponse>(
        `${spoonacularBaseUrl}/food/images/analyze`,
        { image: base64Image },
        {
          headers: {
            "Content-Type": "application/json",
            "x-api-key": spoonacularApiKey
          },
          timeout: 15000
        }
      );

      const foodName = this.getFoodName(data);
      if (!foodName) {
        return this.fallbackRecognition();
      }

      return this.parseFoodResult(foodName, data);
    } catch {
      return this.fallbackRecognition();
    }
  }

  private async recognizeWithEdgeFunction(base64Image: string): Promise<FoodRecognitionResult | null> {
    if (!supabase || !base64Image) {
      return null;
    }

    try {
      const { data, error } = await supabase.functions.invoke<EdgeFoodRecognitionResponse>("food-photo-recognition", {
        body: {
          imageBase64: base64Image
        }
      });

      if (error || !data) {
        return null;
      }

      const foodName = data.foodName?.trim();
      if (!foodName) {
        return null;
      }

      const confidence = normalizeConfidence(data.confidence ?? 0.42);

      return {
        foodName,
        confidence,
        calories: roundNutrition(data.calories ?? 320),
        protein: roundNutrition(data.protein ?? 18),
        carbs: roundNutrition(data.carbs ?? 35),
        fat: roundNutrition(data.fat ?? 12),
        servingSize: data.servingSize ?? "1 plate",
        isEstimated: data.isEstimated ?? true,
        requiresManualInput: data.requiresManualInput ?? confidence < 55,
        source: "edge",
        message: data.message
      };
    } catch {
      return null;
    }
  }

  private parseFoodResult(foodName: string, data: SpoonacularImageResponse): FoodRecognitionResult {
    const estimate = this.estimateNutritionFromCategory(foodName);
    const apiNutrition = data.nutrition;

    return {
      foodName,
      confidence: normalizeConfidence(data.category?.confidence ?? data.category?.probability ?? 0.62),
      calories: roundNutrition(apiNutrition?.calories?.value ?? estimate.calories),
      protein: roundNutrition(apiNutrition?.protein?.value ?? estimate.protein),
      carbs: roundNutrition(apiNutrition?.carbs?.value ?? estimate.carbs),
      fat: roundNutrition(apiNutrition?.fat?.value ?? estimate.fat),
      servingSize: estimate.servingSize,
      isEstimated: true,
      requiresManualInput: normalizeConfidence(data.category?.confidence ?? data.category?.probability ?? 0.62) < 55,
      source: "spoonacular"
    };
  }

  estimateNutritionFromCategory(foodName: string): NutritionEstimate {
    const lowerName = foodName.toLowerCase();
    const match = Object.entries(nutritionByFood).find(([key]) => lowerName.includes(key));
    return match?.[1] ?? { calories: 250, protein: 10, carbs: 25, fat: 10, servingSize: "1 serving" };
  }

  async fallbackRecognition(): Promise<FoodRecognitionResult> {
    return {
      foodName: "Photo meal estimate",
      confidence: 42,
      calories: 320,
      protein: 22,
      carbs: 34,
      fat: 12,
      servingSize: "1 plate",
      isEstimated: true,
      requiresManualInput: false,
      source: "offline"
    };
  }

  private async imageToBase64(uri: string) {
    if (Platform.OS === "web") {
      const response = await fetch(uri);
      const blob = await response.blob();
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    return FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64
    });
  }

  private getFoodName(data: SpoonacularImageResponse) {
    return data.category?.name ?? data.recipes?.find((recipe) => recipe.title)?.title;
  }
}

function normalizeConfidence(value: number) {
  return Math.min(100, Math.max(1, Math.round(value > 1 ? value : value * 100)));
}

function roundNutrition(value: number) {
  return Math.max(0, Math.round(value * 10) / 10);
}

export const foodRecognitionService = new FoodRecognitionService();
