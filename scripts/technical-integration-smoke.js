const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { spawnSync } = require("child_process");

const root = process.cwd();
const strict = process.argv.includes("--strict");
const results = [];

function loadDotEnv() {
  const envPath = path.join(root, ".env");
  const values = {};
  if (!fs.existsSync(envPath)) return values;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1).replace(/^["']|["']$/g, "");
  }
  return values;
}

const dotEnv = loadDotEnv();
function env(key) {
  return process.env[key] || dotEnv[key];
}

function record(name, status, message, details) {
  results.push({ name, status, message, details });
}

function requireClientConfig() {
  const supabaseUrl = env("EXPO_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL");
  const anonKey = env("EXPO_PUBLIC_SUPABASE_ANON_KEY") || env("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !anonKey) {
    record("Supabase client config", "fail", "EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are required for integration smoke tests.");
    return null;
  }
  record("Supabase client config", "pass", "Supabase URL and anon key are available.");
  return { supabaseUrl: supabaseUrl.replace(/\/$/, ""), anonKey };
}

async function invokeFunction(config, name, body) {
  let response;
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await axios.post(`${config.supabaseUrl}/functions/v1/${name}`, body, {
        headers: {
          "Content-Type": "application/json",
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`
        },
        timeout: 60000,
        validateStatus: () => true
      });
      response = { ok: result.status >= 200 && result.status < 300, status: result.status, json: async () => result.data };
      if (response.ok || ![408, 429, 500, 502, 503, 504].includes(response.status)) break;
    } catch (error) {
      lastError = error;
      if (attempt === 2) {
        const fallback = invokeFunctionWithPowerShell(config, name, body);
        if (fallback) return fallback;
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
  }
  if (!response) throw lastError ?? new Error(`${name} did not return a response.`);
  let data;
  try {
    data = await response.json();
  } catch {
    data = { raw: await response.text() };
  }
  return { ok: response.ok, status: response.status, data };
}

function invokeFunctionWithPowerShell(config, name, body) {
  if (process.platform !== "win32") return null;
  const script = [
    "$headers = @{ apikey = $env:PEEFIT_SMOKE_KEY; Authorization = ('Bearer ' + $env:PEEFIT_SMOKE_KEY); 'Content-Type' = 'application/json' }",
    "$body = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:PEEFIT_SMOKE_BODY))",
    "$response = Invoke-WebRequest -Method Post -Uri $env:PEEFIT_SMOKE_URL -Headers $headers -Body $body -UseBasicParsing -TimeoutSec 60",
    "[Console]::WriteLine(($response.StatusCode.ToString() + [Environment]::NewLine + $response.Content))"
  ].join("; ");
  const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", script], {
    encoding: "utf8",
    timeout: 70000,
    env: {
      ...process.env,
      PEEFIT_SMOKE_KEY: config.anonKey,
      PEEFIT_SMOKE_BODY: Buffer.from(JSON.stringify(body), "utf8").toString("base64"),
      PEEFIT_SMOKE_URL: `${config.supabaseUrl}/functions/v1/${name}`
    }
  });
  if (result.status !== 0 || !result.stdout.trim()) return null;
  const [statusLine, ...bodyLines] = result.stdout.trim().split(/\r?\n/);
  const status = Number(statusLine);
  const data = JSON.parse(bodyLines.join("\n"));
  return { ok: status >= 200 && status < 300, status, data };
}

async function smokeAiCoach(config) {
  try {
    const result = await invokeFunction(config, "ai-coach", {
      prompt: "Give me one short healthy action for today.",
      context: {
        profile: { goal: "Stay Healthy", activityLevel: "moderate" },
        today: { steps: 1200, stepGoal: 8000, waterCurrentL: 0.8, waterGoalL: 3 }
      }
    });
    const mode = result.data?.mode;
    if (!result.ok || !result.data?.reply) {
      record("AI Coach function", "fail", `ai-coach did not return a usable reply. HTTP ${result.status}.`, result.data);
      return;
    }
    if (strict && mode !== "ai") {
      record("AI Coach function", "fail", `ai-coach is reachable but not using OpenAI yet. mode=${mode ?? "unknown"}.`, result.data);
      return;
    }
    record("AI Coach function", mode === "ai" ? "pass" : "warn", mode === "ai" ? "AI Coach is using OpenAI." : "AI Coach is reachable but using fallback mode until OPENAI_API_KEY is configured.", { mode });
  } catch (error) {
    record("AI Coach function", "fail", error.message);
  }
}

async function smokeFoodPhoto(config) {
  try {
    const validPng = fs.readFileSync(path.join(root, "assets", "brand-mark.png")).toString("base64");
    const result = await invokeFunction(config, "food-photo-recognition", {
      imageBase64: validPng,
      imageMimeType: "image/png"
    });
    const source = result.data?.source;
    if (!result.ok || !result.data?.foodName) {
      record("Food photo recognition function", "fail", `food-photo-recognition did not return a usable estimate. HTTP ${result.status}.`, result.data);
      return;
    }
    if (strict && source !== "openai") {
      record("Food photo recognition function", "fail", `food photo recognition is reachable but not using GPT-6 Luna Vision yet. source=${source ?? "unknown"}.`, result.data);
      return;
    }
    record("Food photo recognition function", source === "openai" ? "pass" : "warn", source === "openai" ? "Food photo recognition is using GPT-6 Luna Vision." : "Food photo recognition is reachable but using manual-review fallback mode until OPENAI_API_KEY is configured.", { source });
  } catch (error) {
    record("Food photo recognition function", "fail", error.message);
  }
}

async function smokeGymFinder(config) {
  try {
    const origin = { latitude: 37.7858, longitude: -122.4064 };
    const suggestions = await invokeFunction(config, "gym-finder-search", { action: "suggest", query: "London" });
    if (!suggestions.ok || !(suggestions.data?.suggestions ?? []).length) {
      record("Gym Finder autocomplete", "fail", "Geoapify autocomplete did not return a location suggestion.", suggestions.data);
    } else {
      record("Gym Finder autocomplete", "pass", `Geoapify autocomplete returned ${suggestions.data.suggestions.length} suggestions.`);
    }

    const search = await invokeFunction(config, "gym-finder-search", { action: "places", query: "San Francisco", category: "Gym", origin });
    const mode = search.data?.mode;
    if (!search.ok) {
      record("Gym Finder search function", "fail", `gym-finder-search returned HTTP ${search.status}.`, search.data);
    } else if (strict && mode !== "geoapify") {
      record("Gym Finder search function", "fail", `gym-finder-search is reachable but not using Geoapify yet. mode=${mode ?? "unknown"}.`, search.data);
    } else {
      record("Gym Finder search function", mode === "geoapify" ? "pass" : "warn", mode === "geoapify" ? `Geoapify search returned ${(search.data?.gyms ?? []).length} places.` : "Gym search is reachable but using fallback/empty mode until GEOAPIFY_API_KEY is configured.", { mode, count: (search.data?.gyms ?? []).length });
    }

    const route = await invokeFunction(config, "gym-finder-route", {
      origin,
      destination: { latitude: 37.7893, longitude: -122.4018 },
      travelMode: "TRANSIT"
    });
    const routeMode = route.data?.mode;
    if (!route.ok) {
      record("Gym Finder route function", "fail", `gym-finder-route returned HTTP ${route.status}.`, route.data);
    } else if (strict && routeMode !== "geoapify") {
      record("Gym Finder route function", "fail", `gym-finder-route is reachable but not using Geoapify yet. mode=${routeMode ?? "unknown"}.`, route.data);
    } else {
      const hasMetadata = Number.isFinite(route.data?.distanceMeters) && Number.isFinite(route.data?.durationSeconds);
      const passed = routeMode === "geoapify" && hasMetadata;
      record("Gym Finder route function", passed ? "pass" : "warn", passed ? `Geoapify transit route returned ${(route.data?.coordinates ?? []).length} coordinates with distance and duration.` : "Gym route is reachable but route metadata or live Geoapify mode is unavailable.", { mode: routeMode, count: (route.data?.coordinates ?? []).length });
    }
  } catch (error) {
    record("Gym Finder functions", "fail", error.message);
  }
}

async function smokeOpenFoodFacts() {
  try {
    const barcode = "3017620422003";
    const fields = "product_name,brands,nutriments,serving_size,image_front_url";
    const response = await axios.get(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`, {
      params: { fields }, timeout: 30000, headers: { "User-Agent": "Peefit/1.0 (support@peefit.com)" }, validateStatus: () => true
    });
    const data = response.data;
    if (response.status < 200 || response.status >= 300 || data.status !== 1) {
      record("Open Food Facts barcode lookup", "fail", `Open Food Facts did not return the sample product. HTTP ${response.status}.`, data);
      return;
    }
    record("Open Food Facts barcode lookup", "pass", `Sample global barcode lookup returned ${data.product?.product_name ?? "a product"}.`);
  } catch (error) {
    record("Open Food Facts barcode lookup", "fail", error.message);
  }
}

function checkStaticProductionConfig() {
  for (const [name, file] of [
    ["AI Coach Edge Function", "supabase/functions/ai-coach/index.ts"],
    ["Food photo Edge Function", "supabase/functions/food-photo-recognition/index.ts"],
    ["Gym search Edge Function", "supabase/functions/gym-finder-search/index.ts"],
    ["Gym route Edge Function", "supabase/functions/gym-finder-route/index.ts"],
    ["Push notifications Edge Function", "supabase/functions/send-push-notifications/index.ts"],
    ["Delete account Edge Function", "supabase/functions/delete-account/index.ts"],
    ["LiveKit session Edge Function", "supabase/functions/livekit-session/index.ts"],
    ["RevenueCat webhook Edge Function", "supabase/functions/revenuecat-webhook/index.ts"],
    ["RevenueCat premium migration", "supabase/migrations/20260928000000_revenuecat_premium.sql"]
  ]) {
    fs.existsSync(path.join(root, file)) ? record(name, "pass", `${file} exists.`) : record(name, "fail", `${file} is missing.`);
  }

  for (const [key, message] of [
    ["EXPO_PUBLIC_SENTRY_DSN", "Crash reporting DSN is configured for mobile builds."],
    ["EXPO_PUBLIC_UNSPLASH_ACCESS_KEY", "Unsplash access key is configured for fallback imagery."]
  ]) {
    if (env(key)) record(key, "pass", message);
    else record(key, strict ? "fail" : "warn", `${key} is not set; related production feature will use fallback behavior.`);
  }
}

async function main() {
  console.log(`\nPeefit technical integration smoke test${strict ? " (strict)" : ""}\n`);
  checkStaticProductionConfig();
  const config = requireClientConfig();
  await smokeOpenFoodFacts();
  if (config) {
    await smokeAiCoach(config);
    await smokeFoodPhoto(config);
    await smokeGymFinder(config);
  }

  const order = { pass: 0, warn: 1, fail: 2 };
  results.sort((left, right) => order[left.status] - order[right.status] || left.name.localeCompare(right.name));
  for (const result of results) {
    console.log(`${result.status.toUpperCase().padEnd(5)} ${result.name}: ${result.message}`);
    if (process.env.PEEFIT_SMOKE_VERBOSE === "true" && result.details) {
      console.log(JSON.stringify(result.details, null, 2));
    }
  }
  const counts = results.reduce((acc, result) => ({ ...acc, [result.status]: (acc[result.status] ?? 0) + 1 }), {});
  console.log(`\nSummary: ${counts.pass ?? 0} passed, ${counts.warn ?? 0} warning(s), ${counts.fail ?? 0} failure(s).`);
  if ((counts.fail ?? 0) > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
