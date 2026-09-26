import axios from "axios";

import i18n from "../i18n";
import { supabase } from "../lib/supabase";
import { captureApiError } from "./CrashReportingService";
import { rebuildDailySummaryForDate } from "./DailySummaryService";
import { trackAppEvent } from "./EventTrackingService";
import { FoodImageService } from "./FoodImageService";

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";
export type FoodSource = "usda" | "openfoodfacts" | "manual";

export type FoodSearchResult = {
  id: string;
  externalId?: string;
  name: string;
  brand?: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  servingSize?: string;
  servingWeightG?: number;
  imageUrl?: string;
  ingredients?: string[];
  nutritionBenefits?: string;
  barcode?: string;
  source: FoodSource;
};

export type FoodLog = {
  id: string;
  userId: string;
  foodId?: string;
  mealType: MealType;
  foodName: string;
  brand?: string;
  servingLabel?: string;
  servingQuantity: number;
  servingWeightG?: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  barcode?: string;
  isFavorite: boolean;
  imageUrl?: string;
  ingredients?: string[];
  nutritionBenefits?: string;
  loggedAt: string;
};

export type FoodLogInput = {
  userId: string;
  foodId?: string;
  mealType: MealType;
  foodName: string;
  brand?: string;
  servingLabel?: string;
  servingQuantity?: number;
  servingWeightG?: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  barcode?: string;
  imageUrl?: string;
  isFavorite?: boolean;
  loggedAt?: string;
};

export type RecentFood = {
  id: string;
  foodId?: string;
  foodName: string;
  lastUsed: string;
  usageCount: number;
};

export type FavoriteFood = {
  id: string;
  foodId?: string;
  foodName: string;
  createdAt: string;
};

export type SavedMeal = {
  id: string;
  name: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  imageUrl?: string;
  createdAt: string;
};

type FoodRow = {
  id: string;
  fdc_id: string | null;
  name: string;
  brand: string | null;
  calories_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
  serving_size: string | null;
  serving_weight_g: number | null;
  image_url: string | null;
  ingredients?: string[] | null;
  nutrition_benefits?: string | null;
  source: FoodSource | null;
};

type FoodLogRow = {
  id: string;
  user_id: string;
  food_id?: string | null;
  meal_type: string | null;
  food_name: string;
  brand?: string | null;
  serving_label?: string | null;
  serving_size?: string | null;
  serving_quantity?: number | null;
  serving_weight_g?: number | null;
  calories: number;
  protein_g?: number | null;
  protein_grams?: number | null;
  carbs_g?: number | null;
  carbs_grams?: number | null;
  fat_g?: number | null;
  fat_grams?: number | null;
  barcode?: string | null;
  image_url?: string | null;
  is_favorite?: boolean | null;
  foods?: {
    image_url?: string | null;
    ingredients?: string[] | null;
    nutrition_benefits?: string | null;
  } | null;
  logged_at: string;
};

type UsdaFoodSearchResponse = {
  foods?: Array<{
    fdcId?: number;
    description?: string;
    brandOwner?: string;
    brandName?: string;
    servingSize?: number;
    servingSizeUnit?: string;
    foodNutrients?: Array<{
      nutrientName?: string;
      nutrientNumber?: string;
      value?: number;
    }>;
  }>;
};

type OpenFoodFactsResponse = {
  status: number;
  product?: {
    product_name?: string;
    product_name_en?: string;
    generic_name?: string;
    abbreviated_product_name?: string;
    brands?: string;
    serving_size?: string;
    quantity?: string;
    image_front_url?: string;
    nutriments?: Record<string, number | string | undefined>;
  };
};

export const mealTypes: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

const localFoodResults: FoodSearchResult[] = [
  {
    id: "manual-greek-yogurt",
    name: "Greek Yogurt",
    brand: "Peefit common food",
    caloriesPer100g: 59,
    proteinPer100g: 10,
    carbsPer100g: 3.6,
    fatPer100g: 0.4,
    servingSize: "170 g cup",
    servingWeightG: 170,
    source: "manual"
  },
  {
    id: "manual-chicken-breast",
    name: "Grilled Chicken Breast",
    brand: "Peefit common food",
    caloriesPer100g: 165,
    proteinPer100g: 31,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    servingSize: "100 g",
    servingWeightG: 100,
    source: "manual"
  },
  {
    id: "manual-oats",
    name: "Rolled Oats",
    brand: "Peefit common food",
    caloriesPer100g: 389,
    proteinPer100g: 16.9,
    carbsPer100g: 66.3,
    fatPer100g: 6.9,
    servingSize: "40 g bowl",
    servingWeightG: 40,
    source: "manual"
  }
];

export async function searchUSDA(query: string) {
  const cleanedQuery = query.trim();
  if (cleanedQuery.length < 2) {
    return [];
  }

  const apiKey = process.env.EXPO_PUBLIC_USDA_API_KEY;
  if (!apiKey) {
    return enrichFoodImages(searchLocalFoods(cleanedQuery));
  }

  const response = await axios.get<UsdaFoodSearchResponse>("https://api.nal.usda.gov/fdc/v1/foods/search", {
    params: {
      api_key: apiKey,
      query: cleanedQuery,
      pageSize: 20,
      dataType: ["Foundation", "SR Legacy", "Branded"]
    }
  });

  const results = response.data.foods?.map(mapUsdaFood).filter(isFoodSearchResult) ?? [];
  return enrichFoodImages(results.length ? results : searchLocalFoods(cleanedQuery));
}

export async function searchOpenFoodFacts(barcode: string, options?: { signal?: AbortSignal }) {
  const cleanedBarcode = barcode.replace(/\D/g, "");
  if (!/^\d{6,14}$/.test(cleanedBarcode)) {
    return null;
  }

  const fields = [
    "product_name",
    "product_name_en",
    "generic_name",
    "abbreviated_product_name",
    "brands",
    "serving_size",
    "quantity",
    "image_front_url",
    "nutriments"
  ].join(",");
  let matchedBarcode = cleanedBarcode;
  let matchedProduct: OpenFoodFactsResponse["product"];
  for (const candidate of getBarcodeCandidates(cleanedBarcode)) {
    const response = await axios.get<OpenFoodFactsResponse>(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(candidate)}.json`,
      {
        headers: { "User-Agent": "Peefit/1.0 (support@peefit.com)" },
        params: { fields },
        timeout: 12000,
        validateStatus: (status) => (status >= 200 && status < 300) || status === 404,
        signal: options?.signal
      }
    );
    if (response.data.status === 1 && response.data.product) {
      matchedBarcode = candidate;
      matchedProduct = response.data.product;
      break;
    }
  }
  if (!matchedProduct) return null;

  const product = matchedProduct;
  const nutriments = product.nutriments ?? {};

  return {
    id: `off-${matchedBarcode}`,
    externalId: matchedBarcode,
    barcode: matchedBarcode,
    name: product.product_name_en || product.product_name || product.abbreviated_product_name || product.generic_name || "Scanned food",
    brand: product.brands,
    caloriesPer100g: readNutrient(nutriments, "energy-kcal"),
    proteinPer100g: readNutrient(nutriments, "proteins"),
    carbsPer100g: readNutrient(nutriments, "carbohydrates"),
    fatPer100g: readNutrient(nutriments, "fat"),
    servingSize: product.serving_size || product.quantity,
    servingWeightG: parseServingWeight(product.serving_size || product.quantity),
    imageUrl: product.image_front_url,
    ingredients: [],
    nutritionBenefits: i18n.t("fuel.openFoodFactsBenefits", {
      source: i18n.t("fuel.openFoodFacts"),
      defaultValue: "Nutrition data from {{source}}."
    }),
    source: "openfoodfacts"
  } satisfies FoodSearchResult;
}

function getBarcodeCandidates(barcode: string) {
  const candidates = [barcode];
  if (barcode.length === 12) candidates.push(`0${barcode}`);
  if (barcode.length === 13 && barcode.startsWith("0")) candidates.push(barcode.slice(1));
  return [...new Set(candidates)];
}

export async function searchFoodWithImages(query: string) {
  return searchUSDA(query);
}

export async function getFoodDetails(foodId: string) {
  if (!supabase) {
    return localFoodResults.find((food) => food.id === foodId) ?? null;
  }

  const { data, error } = await supabase.from("foods").select("*").eq("id", foodId).maybeSingle<FoodRow>();
  if (error) {
    throw error;
  }

  return data ? mapFoodRow(data) : null;
}

export async function saveFoodToCache(foodData: FoodSearchResult) {
  if (!supabase) {
    return foodData;
  }

  const imageUrl = foodData.imageUrl ?? await FoodImageService.getFoodImage(foodData.name);
  const { data, error } = await supabase
    .from("foods")
    .upsert(
      {
        fdc_id: foodData.externalId ?? foodData.id,
        name: foodData.name,
        brand: foodData.brand ?? null,
        calories_per_100g: Math.round(foodData.caloriesPer100g),
        protein_per_100g: foodData.proteinPer100g,
        carbs_per_100g: foodData.carbsPer100g,
        fat_per_100g: foodData.fatPer100g,
        serving_size: foodData.servingSize ?? null,
        serving_weight_g: foodData.servingWeightG ?? null,
        image_url: imageUrl,
        ingredients: foodData.ingredients ?? [],
        nutrition_benefits: foodData.nutritionBenefits ?? buildNutritionBenefits(foodData),
        source: foodData.source
      },
      { onConflict: "fdc_id" }
    )
    .select("*")
    .single<FoodRow>();

  if (error) {
    throw error;
  }

  return mapFoodRow(data);
}

export async function logFood(userId: string, foodData: FoodSearchResult, servingSize: ServingSelection, mealType: MealType, isFavorite = false, loggedAt?: Date) {
  const cachedFood = await saveFoodToCache(foodData);
  const calculated = calculateServingNutrition(foodData, servingSize.quantity, servingSize.weightG);

  return createFoodLog({
    userId,
    foodId: cachedFood.id.startsWith("manual-") ? undefined : cachedFood.id,
    mealType,
    foodName: foodData.name,
    brand: foodData.brand,
    servingLabel: servingSize.label,
    servingQuantity: servingSize.quantity,
    servingWeightG: servingSize.weightG,
    calories: calculated.calories,
    proteinG: calculated.proteinG,
    carbsG: calculated.carbsG,
    fatG: calculated.fatG,
    barcode: foodData.barcode,
    imageUrl: foodData.imageUrl ?? cachedFood.imageUrl,
    isFavorite,
    loggedAt: loggedAt?.toISOString()
  });
}

export type ServingSelection = {
  label: string;
  quantity: number;
  weightG?: number;
};

export async function getTodayLogs(userId: string, now = new Date()) {
  const { start, end } = getLocalDayBounds(now);
  return getFoodLogsInRange(userId, start, end);
}

export async function getFoodLogsInRange(userId: string, start: Date, end: Date) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("food_logs")
    .select("*, foods(image_url, ingredients, nutrition_benefits)")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .order("logged_at", { ascending: false })
    .returns<FoodLogRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapFoodLogRow);
}

export async function createFoodLog(input: FoodLogInput) {
  if (!supabase) {
    return null;
  }

  const payload = {
    user_id: input.userId,
    food_id: input.foodId ?? null,
    meal_type: input.mealType,
    food_name: input.foodName,
    brand: input.brand ?? null,
    serving_label: input.servingLabel?.trim() || null,
    serving_size: input.servingLabel?.trim() || null,
    serving_quantity: input.servingQuantity ?? 1,
    serving_weight_g: input.servingWeightG ?? null,
    calories: Math.max(0, Math.round(input.calories)),
    protein_g: Math.max(0, input.proteinG),
    protein_grams: Math.max(0, input.proteinG),
    carbs_g: Math.max(0, input.carbsG),
    carbs_grams: Math.max(0, input.carbsG),
    fat_g: Math.max(0, input.fatG),
    fat_grams: Math.max(0, input.fatG),
    barcode: input.barcode ?? null,
    image_url: input.imageUrl ?? null,
    is_favorite: Boolean(input.isFavorite),
    logged_at: input.loggedAt ?? new Date().toISOString()
  };

  let { data, error } = await supabase.from("food_logs").insert(payload).select("*, foods(image_url, ingredients, nutrition_benefits)").single<FoodLogRow>();

  if (error && isMissingFoodLogImageColumnError(error)) {
    if (input.imageUrl) {
      captureApiError(error, {
        service: "FoodService",
        operation: "createFoodLog",
        table: "food_logs",
        extra: { missingColumn: "image_url" }
      });
      throw new Error(getMissingFoodLogImageColumnMessage());
    }

    const { image_url: _imageUrl, ...payloadWithoutImage } = payload;
    const retry = await supabase.from("food_logs").insert(payloadWithoutImage).select("*, foods(image_url, ingredients, nutrition_benefits)").single<FoodLogRow>();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    captureApiError(error, {
      service: "FoodService",
      operation: "createFoodLog",
      table: "food_logs"
    });
    throw error;
  }

  if (!data) {
    throw new Error("Food log could not be created.");
  }

  await Promise.all([
    upsertRecentFood(input.userId, data.food_id ?? undefined, input.foodName),
    input.isFavorite && data.food_id ? addToFavorites(input.userId, data.food_id, input.foodName) : Promise.resolve(),
    updateDailySummary(input.userId, new Date(payload.logged_at))
  ]);

  void trackAppEvent(input.userId, "log_food", {
    mealType: input.mealType,
    calories: payload.calories,
    proteinG: payload.protein_g,
    source: input.foodId ? "cached_food" : "manual_or_external"
  });

  return mapFoodLogRow(data);
}

export async function updateFoodLog(logId: string, userId: string, input: Omit<FoodLogInput, "userId">) {
  if (!supabase) {
    return null;
  }

  const payload = {
    meal_type: input.mealType,
    food_name: input.foodName,
    brand: input.brand ?? null,
    serving_label: input.servingLabel?.trim() || null,
    serving_size: input.servingLabel?.trim() || null,
    serving_quantity: input.servingQuantity ?? 1,
    serving_weight_g: input.servingWeightG ?? null,
    calories: Math.max(0, Math.round(input.calories)),
    protein_g: Math.max(0, input.proteinG),
    protein_grams: Math.max(0, input.proteinG),
    carbs_g: Math.max(0, input.carbsG),
    carbs_grams: Math.max(0, input.carbsG),
    fat_g: Math.max(0, input.fatG),
    fat_grams: Math.max(0, input.fatG),
    barcode: input.barcode ?? null,
    image_url: input.imageUrl ?? null,
    is_favorite: Boolean(input.isFavorite),
    updated_at: new Date().toISOString()
  };

  let { data, error } = await supabase
    .from("food_logs")
    .update(payload)
    .eq("id", logId)
    .eq("user_id", userId)
    .select("*, foods(image_url, ingredients, nutrition_benefits)")
    .single<FoodLogRow>();

  if (error && isMissingFoodLogImageColumnError(error)) {
    if (input.imageUrl) {
      captureApiError(error, {
        service: "FoodService",
        operation: "updateFoodLog",
        table: "food_logs",
        extra: { missingColumn: "image_url" }
      });
      throw new Error(getMissingFoodLogImageColumnMessage());
    }

    const { image_url: _imageUrl, ...payloadWithoutImage } = payload;
    const retry = await supabase
      .from("food_logs")
      .update(payloadWithoutImage)
      .eq("id", logId)
      .eq("user_id", userId)
      .select("*, foods(image_url, ingredients, nutrition_benefits)")
      .single<FoodLogRow>();

    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error("Food log could not be updated.");
  }

  await updateDailySummary(userId);
  return mapFoodLogRow(data);
}

export async function deleteFoodLog(logId: string, userId: string) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase.from("food_logs").delete().eq("id", logId).eq("user_id", userId);
  if (error) {
    throw error;
  }

  await updateDailySummary(userId);
}

export async function getTodayFoodLogs(userId: string, now = new Date()) {
  return getTodayLogs(userId, now);
}

export function getMealCalorieTarget(dailyCalorieGoal: number, mealType: MealType) {
  const distribution: Record<MealType, number> = {
    Breakfast: 0.25,
    Lunch: 0.3,
    Dinner: 0.3,
    Snack: 0.15
  };

  return Math.round(dailyCalorieGoal * distribution[mealType]);
}

export async function getDailySummary(userId: string, now = new Date()) {
  if (!supabase) {
    return null;
  }

  const date = toDateKey(now);
  const { data, error } = await supabase
    .from("daily_summaries")
    .select("*")
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateDailySummary(userId: string, now = new Date()) {
  return rebuildDailySummaryForDate(userId, now);
}

export async function getRecentFoods(userId: string) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("recent_foods")
    .select("*")
    .eq("user_id", userId)
    .order("last_used", { ascending: false })
    .limit(8);

  if (error) {
    throw error;
  }

  return data.map((row) => ({
    id: row.id as string,
    foodId: typeof row.food_id === "string" ? row.food_id : undefined,
    foodName: String(row.food_name ?? "Food"),
    lastUsed: String(row.last_used),
    usageCount: Number(row.usage_count ?? 1)
  })) satisfies RecentFood[];
}

export async function getFavoriteFoods(userId: string) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("favorite_foods")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(8);

  if (error) {
    throw error;
  }

  return data.map((row) => ({
    id: row.id as string,
    foodId: typeof row.food_id === "string" ? row.food_id : undefined,
    foodName: String(row.food_name ?? "Food"),
    createdAt: String(row.created_at)
  })) satisfies FavoriteFood[];
}

export async function addToFavorites(userId: string, foodId: string, foodName?: string) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase
    .from("favorite_foods")
    .upsert({ user_id: userId, food_id: foodId, food_name: foodName ?? null }, { onConflict: "user_id,food_id" });

  if (error) {
    throw error;
  }
}

export async function removeFromFavorites(userId: string, foodId: string) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase.from("favorite_foods").delete().eq("user_id", userId).eq("food_id", foodId);
  if (error) {
    throw error;
  }
}

export async function saveMeal(userId: string, mealData: { name: string; logs: FoodLog[] }) {
  if (!supabase) {
    return null;
  }

  const totals = summarizeFoodLogs(mealData.logs);
  const { data, error } = await supabase
    .from("saved_meals")
    .insert({
      user_id: userId,
      name: mealData.name,
      foods: mealData.logs.map((log) => ({
        food_name: log.foodName,
        quantity: log.servingQuantity,
        unit: log.servingLabel
      })),
      total_calories: totals.calories,
      total_protein: totals.protein,
      total_carbs: totals.carbs,
      total_fat: totals.fat
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return mapSavedMeal(data);
}

export async function getSavedMeals(userId: string) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("saved_meals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(8);

  if (error) {
    throw error;
  }

  return data.map(mapSavedMeal);
}

export async function deleteSavedMeal(savedMealId: string, userId: string) {
  if (!supabase) {
    return;
  }

  const { error } = await supabase
    .from("saved_meals")
    .delete()
    .eq("id", savedMealId)
    .eq("user_id", userId);

  if (error) {
    captureApiError(error, {
      service: "FoodService",
      operation: "deleteSavedMeal",
      table: "saved_meals"
    });
    throw error;
  }
}

export function calculateServingNutrition(food: FoodSearchResult, quantity: number, servingWeightG?: number) {
  const weight = servingWeightG && servingWeightG > 0 ? servingWeightG : food.servingWeightG && food.servingWeightG > 0 ? food.servingWeightG : 100;
  const multiplier = (Math.max(quantity, 0) * weight) / 100;

  return {
    calories: Math.round(food.caloriesPer100g * multiplier),
    proteinG: roundMacro(food.proteinPer100g * multiplier),
    carbsG: roundMacro(food.carbsPer100g * multiplier),
    fatG: roundMacro(food.fatPer100g * multiplier)
  };
}

export function summarizeFoodLogs(logs: FoodLog[]) {
  return logs.reduce(
    (summary, log) => ({
      calories: summary.calories + log.calories,
      protein: roundMacro(summary.protein + log.proteinG),
      carbs: roundMacro(summary.carbs + log.carbsG),
      fat: roundMacro(summary.fat + log.fatG)
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

async function upsertRecentFood(userId: string, foodId: string | undefined, foodName: string) {
  if (!supabase) {
    return;
  }

  const { data } = await supabase
    .from("recent_foods")
    .select("id, usage_count")
    .eq("user_id", userId)
    .eq(foodId ? "food_id" : "food_name", foodId ?? foodName)
    .maybeSingle();

  if (data?.id) {
    await supabase
      .from("recent_foods")
      .update({ usage_count: Number(data.usage_count ?? 1) + 1, last_used: new Date().toISOString() })
      .eq("id", data.id);
    return;
  }

  await supabase.from("recent_foods").insert({
    user_id: userId,
    food_id: foodId ?? null,
    food_name: foodName
  });
}

function searchLocalFoods(query: string) {
  const normalized = query.toLowerCase();
  return localFoodResults.filter((food) => food.name.toLowerCase().includes(normalized));
}

async function enrichFoodImages(foods: FoodSearchResult[]) {
  return Promise.all(
    foods.map(async (food) => ({
      ...food,
      imageUrl: food.imageUrl ?? await FoodImageService.getFoodImage(food.name),
      ingredients: food.ingredients ?? inferIngredients(food.name),
      nutritionBenefits: food.nutritionBenefits ?? buildNutritionBenefits(food)
    }))
  );
}

function isFoodSearchResult(value: FoodSearchResult | null): value is FoodSearchResult {
  return Boolean(value);
}

function isMissingFoodLogImageColumnError(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as { code?: string; details?: string | null; message?: string | null };
  const text = `${candidate.code ?? ""} ${candidate.details ?? ""} ${candidate.message ?? ""}`.toLowerCase();
  return text.includes("image_url") && (text.includes("schema cache") || text.includes("column") || text.includes("could not find"));
}

function getMissingFoodLogImageColumnMessage() {
  return "Food photo support is not applied in Supabase. Apply migration 20260725010000_food_log_images.sql so food_logs.image_url can store meal photos.";
}

function mapUsdaFood(food: NonNullable<UsdaFoodSearchResponse["foods"]>[number]): FoodSearchResult | null {
  if (!food.fdcId || !food.description) {
    return null;
  }

  const nutrients = food.foodNutrients ?? [];

  return {
    id: `usda-${food.fdcId}`,
    externalId: String(food.fdcId),
    name: sentenceCase(food.description),
    brand: food.brandOwner || food.brandName,
    caloriesPer100g: readUsdaNutrient(nutrients, ["Energy", "208"]),
    proteinPer100g: readUsdaNutrient(nutrients, ["Protein", "203"]),
    carbsPer100g: readUsdaNutrient(nutrients, ["Carbohydrate", "205"]),
    fatPer100g: readUsdaNutrient(nutrients, ["Total lipid", "204"]),
    servingSize: food.servingSize ? `${food.servingSize} ${food.servingSizeUnit ?? "g"}` : "100 g",
    servingWeightG: food.servingSize,
    ingredients: inferIngredients(food.description),
    nutritionBenefits: "USDA nutrition profile with calories and macros.",
    source: "usda"
  };
}

function mapFoodRow(row: FoodRow): FoodSearchResult {
  return {
    id: row.id,
    externalId: row.fdc_id ?? undefined,
    name: row.name,
    brand: row.brand ?? undefined,
    caloriesPer100g: Number(row.calories_per_100g ?? 0),
    proteinPer100g: Number(row.protein_per_100g ?? 0),
    carbsPer100g: Number(row.carbs_per_100g ?? 0),
    fatPer100g: Number(row.fat_per_100g ?? 0),
    servingSize: row.serving_size ?? undefined,
    servingWeightG: row.serving_weight_g ? Number(row.serving_weight_g) : undefined,
    imageUrl: row.image_url ?? undefined,
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    nutritionBenefits: row.nutrition_benefits ?? undefined,
    source: row.source ?? "manual"
  };
}

function mapFoodLogRow(row: FoodLogRow): FoodLog {
  return {
    id: row.id,
    userId: row.user_id,
    foodId: row.food_id ?? undefined,
    mealType: normalizeMealType(row.meal_type),
    foodName: row.food_name,
    brand: row.brand ?? undefined,
    servingLabel: row.serving_label ?? row.serving_size ?? undefined,
    servingQuantity: Number(row.serving_quantity ?? 1),
    servingWeightG: row.serving_weight_g ? Number(row.serving_weight_g) : undefined,
    calories: Number(row.calories ?? 0),
    proteinG: Number(row.protein_g ?? row.protein_grams ?? 0),
    carbsG: Number(row.carbs_g ?? row.carbs_grams ?? 0),
    fatG: Number(row.fat_g ?? row.fat_grams ?? 0),
    barcode: row.barcode ?? undefined,
    isFavorite: Boolean(row.is_favorite),
    imageUrl: row.image_url ?? row.foods?.image_url ?? undefined,
    ingredients: Array.isArray(row.foods?.ingredients) ? row.foods?.ingredients : [],
    nutritionBenefits: row.foods?.nutrition_benefits ?? undefined,
    loggedAt: row.logged_at
  };
}

function mapSavedMeal(row: Record<string, unknown>): SavedMeal {
  return {
    id: String(row.id),
    name: String(row.name ?? "Saved meal"),
    totalCalories: Number(row.total_calories ?? 0),
    totalProtein: Number(row.total_protein ?? 0),
    totalCarbs: Number(row.total_carbs ?? 0),
    totalFat: Number(row.total_fat ?? 0),
    createdAt: String(row.created_at)
  };
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function normalizeMealType(value?: string | null): MealType {
  const normalized = value?.toLowerCase();
  if (normalized === "breakfast") {
    return "Breakfast";
  }
  if (normalized === "lunch") {
    return "Lunch";
  }
  if (normalized === "dinner") {
    return "Dinner";
  }
  return "Snack";
}

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function inferIngredients(foodName: string) {
  const lower = foodName.toLowerCase();
  const ingredients: string[] = [];
  if (lower.includes("yogurt")) {
    ingredients.push("Milk", "Live cultures");
  }
  if (lower.includes("chicken")) {
    ingredients.push("Chicken");
  }
  if (lower.includes("oat")) {
    ingredients.push("Oats");
  }
  if (lower.includes("rice")) {
    ingredients.push("Rice");
  }
  if (lower.includes("egg")) {
    ingredients.push("Eggs");
  }
  return ingredients;
}

function buildNutritionBenefits(food: Pick<FoodSearchResult, "proteinPer100g" | "carbsPer100g" | "fatPer100g" | "name">) {
  if (food.proteinPer100g >= 15) {
    return `${food.name} is protein-forward and can support muscle recovery.`;
  }
  if (food.carbsPer100g >= 40) {
    return `${food.name} is carbohydrate-rich and can help fuel training.`;
  }
  if (food.fatPer100g >= 15) {
    return `${food.name} is higher in fats, so portion size matters for calorie balance.`;
  }
  return `${food.name} can fit into your day when the serving matches your goals.`;
}

function readUsdaNutrient(nutrients: NonNullable<UsdaFoodSearchResponse["foods"]>[number]["foodNutrients"], aliases: string[]) {
  const match = nutrients?.find((nutrient) =>
    aliases.some((alias) => nutrient.nutrientName?.toLowerCase().includes(alias.toLowerCase()) || nutrient.nutrientNumber === alias)
  );
  return roundMacro(match?.value ?? 0);
}

function readNutrient(nutriments: Record<string, number | string | undefined>, key: string) {
  // Every field returned by searchOpenFoodFacts is explicitly per 100 g.
  return roundMacro(toNumber(nutriments[`${key}_100g`]));
}

function parseServingWeight(value?: string) {
  if (!value) {
    return undefined;
  }

  const match = value.match(/([\d.]+)\s*g/i);
  return match ? Number.parseFloat(match[1]) : undefined;
}

function toNumber(value: number | string | undefined) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {
    return Number.parseFloat(value) || 0;
  }

  return 0;
}

function roundMacro(value: number) {
  return Math.round(value * 10) / 10;
}

function sentenceCase(value: string) {
  return value.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}
