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
  travelMode?: "WALK" | "DRIVE" | "BICYCLE" | "TRANSIT";
};

type GeoapifyRouteFeature = {
  properties?: {
    distance?: number;
    time?: number;
  };
  geometry?: {
    type?: string;
    coordinates?: unknown;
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
    return jsonResponse({ coordinates: [], mode: "fallback", reason: "GEOAPIFY_API_KEY is not configured." });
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
    waypoints: `${body.origin.latitude},${body.origin.longitude}|${body.destination.latitude},${body.destination.longitude}`,
    mode: mapTravelMode(body.travelMode),
    apiKey: geoapifyKey
  });

  const response = await fetch(`https://api.geoapify.com/v1/routing?${params.toString()}`);
  const result = await response.json();

  if (!response.ok) {
    return jsonResponse({
      coordinates: [],
      mode: "fallback",
      providerStatus: response.status,
      providerMessage: result?.message ?? "Geoapify Routing request failed."
    });
  }

  const feature = result.features?.[0] as GeoapifyRouteFeature | undefined;
  const coordinates = flattenGeoapifyCoordinates(feature?.geometry?.coordinates);

  if (coordinates.length < 2) {
    return jsonResponse({
      coordinates: [],
      mode: "fallback",
      providerMessage: "Geoapify did not return a usable route."
    });
  }

  return jsonResponse({
    coordinates,
    distanceMeters: feature?.properties?.distance,
    durationSeconds: feature?.properties?.time,
    mode: "geoapify"
  });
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
  if (mode === "TRANSIT") {
    return "transit";
  }
  if (mode === "DRIVE") {
    return "drive";
  }

  if (mode === "BICYCLE") {
    return "bicycle";
  }

  return "walk";
}

function flattenGeoapifyCoordinates(rawCoordinates: unknown) {
  const routeCoordinates: Array<{ latitude: number; longitude: number }> = [];

  function visit(value: unknown) {
    if (!Array.isArray(value)) {
      return;
    }

    if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
      routeCoordinates.push({
        latitude: value[1],
        longitude: value[0]
      });
      return;
    }

    value.forEach(visit);
  }

  visit(rawCoordinates);
  return routeCoordinates;
}
