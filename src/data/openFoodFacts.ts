export type ScannedFoodProduct = {
  barcode: string;
  name: string;
  brand?: string;
  servingLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type OpenFoodFactsResponse = {
  status: number;
  product?: {
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    serving_size?: string;
    quantity?: string;
    nutriments?: Record<string, number | string | undefined>;
  };
};

export async function lookupFoodByBarcode(barcode: string): Promise<ScannedFoodProduct | null> {
  const cleanedBarcode = barcode.trim();
  if (!cleanedBarcode) {
    return null;
  }

  const fields = [
    "product_name",
    "product_name_en",
    "brands",
    "serving_size",
    "quantity",
    "nutriments"
  ].join(",");
  const response = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanedBarcode)}.json?fields=${fields}`,
    {
      headers: {
        "User-Agent": "Peefit/0.1 mobile-app"
      }
    }
  );

  if (!response.ok) {
    throw new Error("Food lookup failed.");
  }

  const data = (await response.json()) as OpenFoodFactsResponse;
  if (data.status !== 1 || !data.product) {
    return null;
  }

  const nutriments = data.product.nutriments ?? {};

  return {
    barcode: cleanedBarcode,
    name: data.product.product_name_en || data.product.product_name || "Scanned food",
    brand: data.product.brands,
    servingLabel: data.product.serving_size || data.product.quantity,
    calories: readNutrient(nutriments, "energy-kcal"),
    proteinG: readNutrient(nutriments, "proteins"),
    carbsG: readNutrient(nutriments, "carbohydrates"),
    fatG: readNutrient(nutriments, "fat")
  };
}

function readNutrient(nutriments: Record<string, number | string | undefined>, key: string) {
  const servingValue = toNumber(nutriments[`${key}_serving`]);
  if (servingValue > 0) {
    return roundMacro(servingValue);
  }

  return roundMacro(toNumber(nutriments[`${key}_100g`]));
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
