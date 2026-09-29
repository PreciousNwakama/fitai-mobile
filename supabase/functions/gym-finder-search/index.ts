import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type Coordinate = { latitude: number; longitude: number };
type SearchRequest = { action?: "places" | "suggest"; query?: string; category?: "All" | "Gym" | "Studio" | "Outdoor" | "Recovery"; origin?: Coordinate; exactCenter?: boolean };
type GeoapifyFeature = {
  properties?: Record<string, unknown> & {
    place_id?: string; name?: string; address_line1?: string; address_line2?: string; formatted?: string; city?: string; suburb?: string;
    lat?: number; lon?: number; categories?: string[]; result_type?: string; country?: string; postcode?: string;
    website?: string; phone?: string; opening_hours?: string; opening_hours_raw?: string;
  };
  geometry?: { coordinates?: [number, number] };
};
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
  const apiKey = Deno.env.get("GEOAPIFY_API_KEY");
  if (!apiKey) return jsonResponse({ gyms: [], mode: "fallback", reason: "GEOAPIFY_API_KEY is not configured." });
  let body: SearchRequest;
  try { body = await request.json(); } catch { return jsonResponse({ error: "Invalid JSON body." }, 400); }
  const query = body.query?.trim() ?? "";
  if (body.action === "suggest") {
    if (query.length < 3) return jsonResponse({ suggestions: [], mode: "geoapify" });
    return suggestLocations(query, apiKey, body.origin);
  }
  if (!body.origin) return jsonResponse({ error: "Origin is required." }, 400);

  const resolved = body.exactCenter ? { center: body.origin, locationMatched: true } : await resolveSearch(query, body.origin, apiKey);
  const searchCenter = resolved.center;
  const params = new URLSearchParams({ categories: getCategories(body.category), filter: `circle:${searchCenter.longitude},${searchCenter.latitude},15000`, bias: `proximity:${searchCenter.longitude},${searchCenter.latitude}`, limit: "40", apiKey });
  let response: Response;
  try {
    response = await fetchWithRetry(`https://api.geoapify.com/v2/places?${params}`, 12_000);
  } catch (error) {
    return jsonResponse({ gyms: [], searchCenter, mode: "fallback", providerMessage: error instanceof Error ? error.message : "Geoapify could not be reached." });
  }
  const result = await response.json();
  if (!response.ok) return jsonResponse({ gyms: [], mode: "fallback", providerStatus: response.status, providerMessage: result?.message ?? "Geoapify Places request failed." });
  let gyms = (result.features ?? []).map((feature: GeoapifyFeature) => normalizePlace(feature, body.origin!)).filter(Boolean);
  if (body.category && body.category !== "All") {
    gyms = gyms.filter((gym: Record<string, unknown>) => gym.category === body.category);
  }
  if (query && !resolved.locationMatched) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    gyms = gyms.filter((gym: Record<string, unknown>) => words.every((word) => `${gym.name} ${gym.address} ${gym.bestFor}`.toLowerCase().includes(word)));
  }
  return jsonResponse({ gyms: gyms.slice(0, 20), searchCenter, mode: "geoapify" });
});

async function suggestLocations(query: string, apiKey: string, origin?: Coordinate) {
  try {
    const cityParams = new URLSearchParams({ text: query, type: "city", limit: "4", format: "geojson", apiKey });
    const allParams = new URLSearchParams({ text: query, limit: "6", format: "geojson", apiKey });
    if (origin) {
      cityParams.set("bias", `proximity:${origin.longitude},${origin.latitude}`);
      allParams.set("bias", `proximity:${origin.longitude},${origin.latitude}`);
    }
    const [cityResponse, allResponse] = await Promise.all([
      fetchWithRetry(`https://api.geoapify.com/v1/geocode/autocomplete?${cityParams}`, 10_000),
      fetchWithRetry(`https://api.geoapify.com/v1/geocode/autocomplete?${allParams}`, 10_000)
    ]);
    const [cityResult, allResult] = await Promise.all([cityResponse.json(), allResponse.json()]);
    if (!cityResponse.ok && !allResponse.ok) return jsonResponse({ suggestions: [], mode: "fallback", providerStatus: allResponse.status });
    const seen = new Set<string>();
    const suggestions = [...(cityResult.features ?? []), ...(allResult.features ?? [])].map((feature: GeoapifyFeature) => {
      const p = feature.properties ?? {}; const coords = feature.geometry?.coordinates;
      if (!coords || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) return null;
      const id = String(p.place_id ?? `${coords[1]}-${coords[0]}`);
      if (seen.has(id)) return null;
      seen.add(id);
      const label = String(p.city ?? p.name ?? p.address_line1 ?? p.postcode ?? p.formatted ?? query);
      const subtitle = String(p.formatted ?? [p.city, p.country].filter(Boolean).join(", "));
      return { id, label, subtitle: subtitle === label ? undefined : subtitle, coordinates: { latitude: coords[1], longitude: coords[0] }, resultType: p.result_type };
    }).filter(Boolean).slice(0, 8);
    return jsonResponse({ suggestions, mode: "geoapify" });
  } catch { return jsonResponse({ suggestions: [], mode: "fallback" }); }
}

async function resolveSearch(query: string, origin: Coordinate, apiKey: string) {
  if (!query) return { center: origin, locationMatched: false };
  try {
    const params = new URLSearchParams({ text: query, limit: "1", format: "geojson", apiKey });
    const response = await fetchWithRetry(`https://api.geoapify.com/v1/geocode/search?${params}`, 10_000); const result = await response.json();
    const feature = result.features?.[0] as GeoapifyFeature | undefined; const coordinates = feature?.geometry?.coordinates;
    const locationTypes = new Set(["country", "state", "county", "city", "postcode", "district", "suburb", "street", "amenity", "building"]);
    if (coordinates && locationTypes.has(String(feature?.properties?.result_type))) return { center: { latitude: coordinates[1], longitude: coordinates[0] }, locationMatched: true };
  } catch { /* keep current center */ }
  return { center: origin, locationMatched: false };
}

function normalizePlace(feature: GeoapifyFeature, origin: Coordinate) {
  const p = feature.properties ?? {}; const raw = p as Record<string, unknown>;
  const coordinates = { latitude: feature.geometry?.coordinates?.[1] ?? p.lat, longitude: feature.geometry?.coordinates?.[0] ?? p.lon };
  if (!Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude)) return null;
  const name = String(p.name ?? p.address_line1 ?? "Fitness location");
  const address = String(p.formatted ?? [p.address_line1, p.address_line2].filter(Boolean).join(", ") ?? "Address unavailable");
  const openingHours = stringValue(p.opening_hours) ?? stringValue(p.opening_hours_raw);
  return {
    id: String(p.place_id ?? `${name}-${coordinates.latitude}-${coordinates.longitude}`), name,
    category: inferCategory(p.categories ?? [], name), distanceMiles: getDistanceMiles(origin, coordinates as Coordinate), address,
    neighborhood: String(p.suburb ?? p.city ?? "Nearby"), coordinates, amenities: inferAmenities(p.categories ?? []),
    bestFor: inferBestFor(p.categories ?? [], name), phone: stringValue(p.phone ?? raw.contact_phone), website: stringValue(p.website ?? raw.contact_website),
    openingHours, statusLabel: openingHours
  };
}
function stringValue(value: unknown) { return typeof value === "string" && value.trim() ? value.trim() : undefined; }
function jsonResponse(body: Record<string, unknown>, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
function getCategories(category: SearchRequest["category"] = "All") {
  // Query stable Geoapify parent categories and classify locally. Some former
  // leaf categories are provider-version dependent and caused valid requests
  // to fail when members switched filters.
  if (category === "Outdoor") return "leisure,sport";
  if (category === "Recovery") return "commercial.health_and_beauty,healthcare,leisure";
  return "sport,leisure";
}
function inferCategory(categories: string[], name: string) {
  const text = `${categories.join(" ")} ${name}`.toLowerCase();
  if (/yoga|pilates|studio/.test(text)) return "Studio"; if (/park|trail|outdoor/.test(text)) return "Outdoor"; if (/recovery|spa|physio/.test(text)) return "Recovery"; return "Gym";
}
function inferAmenities(categories: string[]) {
  const labels = new Set<string>(); const text = categories.join(" ").toLowerCase();
  if (text.includes("fitness")) labels.add("Fitness"); if (text.includes("swimming")) labels.add("Swimming"); if (text.includes("yoga")) labels.add("Yoga"); if (text.includes("spa")) labels.add("Recovery"); return [...labels];
}
function inferBestFor(categories: string[], name: string) {
  const category = inferCategory(categories, name);
  if (category === "Studio") return "Classes, coaching, and guided movement"; if (category === "Outdoor") return "Outdoor cardio, walking, and conditioning"; if (category === "Recovery") return "Recovery, mobility, and post-workout care"; return "Strength training, cardio, and fitness equipment";
}
function getDistanceMiles(origin: Coordinate, destination: Coordinate) {
  const toRad = (value: number) => value * Math.PI / 180; const dLat = toRad(destination.latitude - origin.latitude); const dLon = toRad(destination.longitude - origin.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(origin.latitude)) * Math.cos(toRad(destination.latitude)) * Math.sin(dLon / 2) ** 2;
  return Number((3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}
async function fetchWithRetry(url: string, timeoutMs: number) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt === 1) return response;
      await response.body?.cancel();
    } catch (error) { lastError = error; if (attempt === 1) throw error; }
    finally { clearTimeout(timeout); }
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  throw lastError ?? new Error("Geoapify request failed.");
}
