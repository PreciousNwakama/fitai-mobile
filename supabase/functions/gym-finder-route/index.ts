import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type RouteRequest = {
  origin?: {
    latitude: number;
    longitude: number;
  };
  destination?: {
    latitude: number;
    longitude: number;
  };
  travelMode?: "WALK" | "DRIVE" | "BICYCLE";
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
    return jsonResponse({ coordinates: [], mode: "fallback", reason: "GOOGLE_MAPS_API_KEY is not configured." });
  }

  let body: RouteRequest;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  if (!body.origin || !body.destination) {
    return jsonResponse({ error: "Origin and destination are required." }, 400);
  }

  const params = new URLSearchParams({
    origin: `${body.origin.latitude},${body.origin.longitude}`,
    destination: `${body.destination.latitude},${body.destination.longitude}`,
    mode: mapTravelMode(body.travelMode),
    key: googleMapsKey
  });

  const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`);
  const result = await response.json();

  if (!response.ok || result.status !== "OK") {
    return jsonResponse({
      coordinates: [],
      mode: "fallback",
      providerStatus: result.status,
      providerMessage: result.error_message ?? "Google Directions request failed."
    });
  }

  const points = result.routes?.[0]?.overview_polyline?.points;
  const coordinates = typeof points === "string" ? decodePolyline(points) : [];
  return jsonResponse({ coordinates, mode: "google" });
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

function mapTravelMode(mode: RouteRequest["travelMode"]) {
  if (mode === "DRIVE") {
    return "driving";
  }

  if (mode === "BICYCLE") {
    return "bicycling";
  }

  return "walking";
}

function decodePolyline(encoded: string) {
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  const coordinates: Array<{ latitude: number; longitude: number }> = [];

  while (index < encoded.length) {
    const latitudeChange = decodeNextValue(encoded, () => index++);
    index = latitudeChange.nextIndex;
    const longitudeChange = decodeNextValue(encoded, () => index++);
    index = longitudeChange.nextIndex;

    latitude += latitudeChange.value;
    longitude += longitudeChange.value;

    coordinates.push({
      latitude: latitude / 1e5,
      longitude: longitude / 1e5
    });
  }

  return coordinates;
}

function decodeNextValue(encoded: string, incrementIndex: () => number) {
  let result = 0;
  let shift = 0;
  let byte: number;
  let nextIndex = 0;

  do {
    nextIndex = incrementIndex();
    byte = encoded.charCodeAt(nextIndex) - 63;
    result |= (byte & 0x1f) << shift;
    shift += 5;
  } while (byte >= 0x20);

  return {
    value: (result & 1) ? ~(result >> 1) : result >> 1,
    nextIndex: nextIndex + 1
  };
}
