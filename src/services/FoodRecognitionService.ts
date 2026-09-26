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
  source: "edge" | "openai" | "offline";
  message?: string;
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
  source?: "openai" | "fallback";
};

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

    try {
      const base64Image = await this.imageToBase64(imageUri);
      const edgeResult = await this.recognizeWithEdgeFunction(base64Image, imageUri);
      if (edgeResult) {
        return edgeResult;
      }
    } catch {
      // Fall through to the reviewable local estimate.
    }

    return this.fallbackRecognition();
  }

  estimateNutritionFromCategory(foodName: string): NutritionEstimate {
    const lowerName = foodName.toLowerCase();
    const match = Object.entries(nutritionByFood).find(([key]) => lowerName.includes(key));
    return match?.[1] ?? { calories: 250, protein: 10, carbs: 25, fat: 10, servingSize: "1 serving" };
  }

  async fallbackRecognition(): Promise<FoodRecognitionResult> {
    return {
      foodName: "Meal photo needs review",
      confidence: 0,
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      servingSize: "Enter serving size",
      isEstimated: true,
      requiresManualInput: true,
      source: "offline",
      message: "Food photo analysis is unavailable. Enter the meal details manually."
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

  private async recognizeWithEdgeFunction(base64Image: string, imageUri: string): Promise<FoodRecognitionResult | null> {
    if (!supabase || !base64Image) {
      return null;
    }

    try {
      const { data, error } = await supabase.functions.invoke<EdgeFoodRecognitionResponse>("food-photo-recognition", {
        body: {
          imageBase64: base64Image,
          imageMimeType: getMimeType(imageUri)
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
        calories: roundNutrition(data.calories ?? 0),
        protein: roundNutrition(data.protein ?? 0),
        carbs: roundNutrition(data.carbs ?? 0),
        fat: roundNutrition(data.fat ?? 0),
        servingSize: data.servingSize ?? "Enter serving size",
        isEstimated: data.isEstimated ?? true,
        requiresManualInput: data.requiresManualInput ?? confidence < 65,
        source: data.source === "openai" ? "openai" : "edge",
        message: data.message
      };
    } catch {
      return null;
    }
  }
}

function normalizeConfidence(value: number) {
  return Math.min(100, Math.max(1, Math.round(value > 1 ? value : value * 100)));
}

function roundNutrition(value: number) {
  return Math.max(0, Math.round(value * 10) / 10);
}

function getMimeType(uri: string) {
  const lowerUri = uri.toLowerCase();
  if (lowerUri.endsWith(".png")) {
    return "image/png";
  }

  if (lowerUri.endsWith(".webp")) {
    return "image/webp";
  }

  return "image/jpeg";
}

export const foodRecognitionService = new FoodRecognitionService();
