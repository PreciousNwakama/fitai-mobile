import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type SearchRequest = {
  query?: string;
  category?: "All" | "Gym" | "Studio" | "Outdoor" | "Recovery";
  origin?: {
    latitude: number;
    longitude: number;
  };
};

type GeoapifyFeature = {
  properties?: {
    place_id?: string;
    name?: string;
    address_line1?: string;
    address_line2?: string;
    formatted?: string;
    city?: string;
    suburb?: string;
    lat?: number;
    lon?: number;
    categories?: string[];
    distance?: number;
  };
  geometry?: {
    coordinates?: [number, number];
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

  const geoapifyKey = Deno.env.get("GEOAPIFY_API_KEY");
  if (!geoapifyKey) {
    return jsonResponse({ gyms: [], mode: "fallback", reason: "GEOAPIFY_API_KEY is not configured." });
  }

  let body: SearchRequest;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  const origin = body.origin;
  if (!origin) {
    return jsonResponse({ error: "Origin is required." }, 400);
  }

  const searchCenter = await resolveSearchCenter(body.query, origin, geoapifyKey);
  const categories = getGeoapifyCategories(body.category);
  const params = new URLSearchParams({
    categories,
    filter: `circle:${searchCenter.longitude},${searchCenter.latitude},15000`,
    bias: `proximity:${searchCenter.longitude},${searchCenter.latitude}`,
    limit: "30",
    apiKey: geoapifyKey
  });

  const response = await fetch(`https://api.geoapify.com/v2/places?${params.toString()}`);
  const result = await response.json();

  if (!response.ok) {
    return jsonResponse({
      gyms: [],
      mode: "fallback",
      providerStatus: response.status,
      providerMessage: result?.message ?? "Geoapify Places request failed."
    });
  }

  const gyms = (result.features ?? [])
    .map((feature: GeoapifyFeature) => normalizePlace(feature, origin))
    .filter(Boolean)
    .slice(0, 20);

  return jsonResponse({ gyms, mode: "geoapify" });
});

async function resolveSearchCenter(query = "", origin: NonNullable<SearchRequest["origin"]>, apiKey: string) {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return origin;
  }

  try {
    const params = new URLSearchParams({
      text: trimmedQuery,
      limit: "1",
      apiKey
    });
    const response = await fetch(`https://api.geoapify.com/v1/geocode/search?${params.toString()}`);
    const result = await response.json();
    const coordinates = result.features?.[0]?.geometry?.coordinates;

    if (Array.isArray(coordinates) && typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
      return {
        latitude: coordinates[1],
        longitude: coordinates[0]
      };
    }
  } catch {
    // Keep the user's current area if geocoding fails.
  }

  return origin;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

function getGeoapifyCategories(category: SearchRequest["category"] = "All") {
  if (category === "Studio") {
    return "sport.fitness,leisure.spa";
  }

  if (category === "Outdoor") {
    return "leisure.park,sport.sports_centre,tourism.attraction";
  }

  if (category === "Recovery") {
    return "leisure.spa,healthcare.physiotherapist,sport.fitness";
  }

  return "sport.fitness,sport.sports_centre";
}

function normalizePlace(feature: GeoapifyFeature, origin: NonNullable<SearchRequest["origin"]>) {
  const properties = feature.properties ?? {};
  const coordinates = {
    latitude: feature.geometry?.coordinates?.[1] ?? properties.lat,
    longitude: feature.geometry?.coordinates?.[0] ?? properties.lon
  };

  if (!coordinates.latitude || !coordinates.longitude) {
    return null;
  }

  const name = properties.name ?? properties.address_line1 ?? "Fitness location";
  const address = properties.formatted
    ?? [properties.address_line1, properties.address_line2].filter(Boolean).join(", ")
    ?? "Address unavailable";

  return {
    id: properties.place_id ?? `${name}-${coordinates.latitude}-${coordinates.longitude}`,
    name,
    category: inferCategory(properties.categories ?? [], name),
    distanceMiles: getDistanceMiles(origin, coordinates),
    rating: 4.6,
    reviewCount: 0,
    address,
    neighborhood: properties.suburb ?? properties.city ?? "Nearby",
    openHour: 6,
    closeHour: 22,
    priceTier: "$$",
    coordinates,
    amenities: ["Fitness", "Training"],
    bestFor: inferBestFor(properties.categories ?? [], name),
    openNow: true,
    statusLabel: "Hours vary"
  };
}

function inferCategory(categories: string[], name: string) {
  const lowerName = name.toLowerCase();
  const joinedCategories = categories.join(" ");

  if (lowerName.includes("yoga") || lowerName.includes("pilates") || lowerName.includes("studio")) {
    return "Studio";
  }

  if (joinedCategories.includes("park") || lowerName.includes("park") || lowerName.includes("trail")) {
    return "Outdoor";
  }

  if (lowerName.includes("recovery") || lowerName.includes("spa") || lowerName.includes("physio")) {
    return "Recovery";
  }

  return "Gym";
}

function inferBestFor(categories: string[], name: string) {
  const category = inferCategory(categories, name);

  if (category === "Studio") {
    return "Classes, coaching, and guided movement";
  }

  if (category === "Outdoor") {
    return "Outdoor cardio, walking, and conditioning";
  }

  if (category === "Recovery") {
    return "Recovery, mobility, and post-workout care";
  }

  return "Strength training, cardio, and fitness equipment";
}

function getDistanceMiles(origin: NonNullable<SearchRequest["origin"]>, destination: NonNullable<SearchRequest["origin"]>) {
  const earthRadiusMiles = 3958.8;
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLon = toRadians(destination.longitude - origin.longitude);
  const originLat = toRadians(origin.latitude);
  const destinationLat = toRadians(destination.latitude);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(originLat) * Math.cos(destinationLat) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Number((earthRadiusMiles * c).toFixed(1));
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}
