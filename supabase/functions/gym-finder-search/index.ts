import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type SearchRequest = {
  query?: string;
  category?: "All" | "Gym" | "Studio" | "Outdoor" | "Recovery";
  origin?: {
    latitude: number;
    longitude: number;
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

  const googleMapsKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!googleMapsKey) {
    return jsonResponse({ gyms: [], mode: "fallback", reason: "GOOGLE_MAPS_API_KEY is not configured." });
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

  const query = buildSearchQuery(body.query, body.category);
  const params = new URLSearchParams({
    query,
    location: `${origin.latitude},${origin.longitude}`,
    radius: "12000",
    key: googleMapsKey
  });

  const response = await fetch(`https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`);
  const result = await response.json();

  if (!response.ok || result.status === "REQUEST_DENIED") {
    return jsonResponse({
      gyms: [],
      mode: "fallback",
      providerStatus: result.status,
      providerMessage: result.error_message ?? "Google Places request failed."
    });
  }

  const gyms = (result.results ?? []).slice(0, 20).map((place: GooglePlaceResult) => normalizePlace(place, origin));
  return jsonResponse({ gyms, mode: "google" });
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

function buildSearchQuery(query = "", category: SearchRequest["category"] = "All") {
  const baseQuery = query.trim();
  const categoryQuery = category === "Studio"
    ? "workout studio fitness"
    : category === "Outdoor"
      ? "outdoor fitness park running trail"
      : category === "Recovery"
        ? "recovery studio sauna stretching fitness"
        : "gym fitness center workout studio";

  return baseQuery ? `${categoryQuery} near ${baseQuery}` : categoryQuery;
}

function normalizePlace(place: GooglePlaceResult, origin: NonNullable<SearchRequest["origin"]>) {
  const coordinates = {
    latitude: place.geometry?.location?.lat ?? origin.latitude,
    longitude: place.geometry?.location?.lng ?? origin.longitude
  };
  const openNow = place.opening_hours?.open_now ?? true;
  const name = place.name ?? "Fitness location";

  return {
    id: place.place_id ?? `${name}-${coordinates.latitude}-${coordinates.longitude}`,
    name,
    category: inferCategory(place),
    distanceMiles: getDistanceMiles(origin, coordinates),
    rating: place.rating ?? 4.6,
    reviewCount: place.user_ratings_total ?? 0,
    address: place.formatted_address ?? place.vicinity ?? "Address unavailable",
    neighborhood: extractNeighborhood(place.formatted_address ?? place.vicinity),
    openHour: 6,
    closeHour: 22,
    priceTier: "$$",
    coordinates,
    amenities: ["Fitness", "Training"],
    bestFor: inferBestFor(place),
    openNow,
    statusLabel: openNow ? "Open now" : "Closed"
  };
}

type GooglePlaceResult = {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  vicinity?: string;
  rating?: number;
  user_ratings_total?: number;
  types?: string[];
  geometry?: {
    location?: {
      lat?: number;
      lng?: number;
    };
  };
  opening_hours?: {
    open_now?: boolean;
  };
};

function inferCategory(place: GooglePlaceResult) {
  const types = place.types ?? [];
  const name = place.name?.toLowerCase() ?? "";

  if (name.includes("yoga") || name.includes("pilates") || name.includes("studio")) {
    return "Studio";
  }

  if (types.includes("park") || name.includes("park") || name.includes("trail")) {
    return "Outdoor";
  }

  if (name.includes("recovery") || name.includes("sauna") || name.includes("stretch")) {
    return "Recovery";
  }

  return "Gym";
}

function inferBestFor(place: GooglePlaceResult) {
  const category = inferCategory(place);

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

function extractNeighborhood(address?: string) {
  const parts = address?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
  return parts.length > 1 ? parts[parts.length - 2] : "Nearby";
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
