const fs = require("fs");
const path = require("path");

const root = process.cwd();
const failures = [];
const warnings = [];
const passes = [];

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
}

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function pass(message) {
  passes.push(message);
}

function warn(message) {
  warnings.push(message);
}

function fail(message) {
  failures.push(message);
}

function loadDotEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) {
    warn(".env is missing. Copy .env.example and fill real project values before mobile testing.");
    return {};
  }

  const values = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1).replace(/^["']|["']$/g, "");
  }
  return values;
}

function checkEnv() {
  const env = loadDotEnv();
  const required = ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY"];
  const recommended = [
    "EXPO_PUBLIC_SENTRY_DSN",
    "EXPO_PUBLIC_UNSPLASH_ACCESS_KEY",
    "EXPO_PUBLIC_APP_ENV"
  ];

  for (const key of required) {
    if (!env[key] || env[key].includes("your-")) {
      fail(`${key} is missing or still a placeholder.`);
    } else {
      pass(`${key} is configured.`);
    }
  }

  for (const key of recommended) {
    if (!env[key]) {
      warn(`${key} is not set. Related feature will use fallback behavior.`);
    } else {
      pass(`${key} is configured.`);
    }
  }
}

function checkFiles() {
  const requiredFiles = [
    "app.json",
    "eas.json",
    "assets/icon-ios-1024.png",
    "assets/icon-android-512.png",
    "assets/adaptive-icon-foreground.png",
    "assets/adaptive-icon-background.png",
    "assets/splash.png",
    "docs/privacy-policy.html",
    "docs/terms-of-service.html",
    "docs/release/store-metadata.json",
    "docs/release/screenshot-prompts.md",
    "docs/release/deep-links/apple-app-site-association.template.json",
    "docs/release/deep-links/assetlinks.template.json",
    "supabase/migrations/20260725010000_food_log_images.sql",
    "supabase/migrations/20260725000000_social_verification_preferences.sql",
    "supabase/migrations/20260723000000_direct_messaging.sql",
    "supabase/migrations/20260715070000_exercises_dataset.sql",
    "supabase/migrations/20260728000000_social_production_readiness.sql",
    "supabase/migrations/20260903000000_privacy_audience_controls.sql",
    "supabase/migrations/20260910010000_realtime_live_sessions.sql",
    "supabase/migrations/20260910020000_push_notification_delivery_queue.sql",
    "supabase/migrations/20260910030000_realtime_notification_triggers.sql",
    "supabase/migrations/20260910040000_live_notification_insert.sql",
    "supabase/migrations/20260926000000_livekit_live_sessions.sql",
    "supabase/migrations/20260927000000_verified_profile_links.sql",
    "supabase/migrations/20260928000000_revenuecat_premium.sql",
    "supabase/migrations/20260929000000_chat_location_messages.sql",
    "supabase/migrations/20260930000000_video_stories.sql",
    "supabase/functions/ai-coach/index.ts",
    "supabase/functions/food-photo-recognition/index.ts",
    "supabase/functions/gym-finder-search/index.ts",
    "supabase/functions/gym-finder-route/index.ts",
    "supabase/functions/send-push-notifications/index.ts",
    "supabase/functions/delete-account/index.ts",
    "supabase/functions/livekit-session/index.ts",
    "supabase/functions/revenuecat-webhook/index.ts",
    "supabase/functions/cleanup-expired-stories/index.ts",
    "plugins/withRevenueCatAndroid.js"
  ];

  for (const file of requiredFiles) {
    exists(file) ? pass(`${file} exists.`) : fail(`${file} is missing.`);
  }
}

function checkAppConfig() {
  const app = readJson("app.json").expo;
  const iosPlist = app.ios?.infoPlist ?? {};
  const androidPermissions = new Set(app.android?.permissions ?? []);
  const plugins = JSON.stringify(app.plugins ?? []);

  if (app.ios?.bundleIdentifier) pass(`iOS bundle identifier: ${app.ios.bundleIdentifier}`);
  else fail("iOS bundle identifier is missing.");

  if (app.android?.package) pass(`Android package: ${app.android.package}`);
  else fail("Android package name is missing.");

  const iosKeys = [
    "NSCameraUsageDescription",
    "NSPhotoLibraryUsageDescription",
    "NSLocationWhenInUseUsageDescription",
    "NSMicrophoneUsageDescription",
    "NSSpeechRecognitionUsageDescription",
    "NSHealthShareUsageDescription",
    "NSCalendarsUsageDescription"
  ];
  for (const key of iosKeys) {
    iosPlist[key] ? pass(`iOS permission ${key} is present.`) : fail(`iOS permission ${key} is missing.`);
  }

  const androidKeys = [
    "android.permission.CAMERA",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.RECORD_AUDIO"
  ];
  for (const key of androidKeys) {
    androidPermissions.has(key) ? pass(`Android permission ${key} is present.`) : fail(`Android permission ${key} is missing.`);
  }

  for (const plugin of ["expo-dev-client", "expo-camera", "expo-image-picker", "expo-video", "expo-notifications", "expo-calendar", "@react-native-voice/voice"]) {
    plugins.includes(plugin) ? pass(`Plugin ${plugin} is configured.`) : fail(`Plugin ${plugin} is missing.`);
  }
}

function checkNavigation() {
  const types = read("src/navigation/types.ts");
  const appNavigator = read("src/navigation/AppNavigator.tsx");
  const expectedTabs = ["Today", "Fuel", "Move", "Community", "Profile"];
  const typeMatch = types.match(/export type MainTabParamList = \{([\s\S]*?)\};/);
  const typedTabs = typeMatch ? [...typeMatch[1].matchAll(/^\s+([A-Za-z]+):/gm)].map((match) => match[1]) : [];
  const screenTabs = [...appNavigator.matchAll(/<MainTabs\.Screen\s+name="([^"]+)"/g)].map((match) => match[1]);

  if (JSON.stringify(typedTabs) === JSON.stringify(expectedTabs)) {
    pass("MainTabParamList has exactly Today, Fuel, Move, HUB, Me.");
  } else {
    fail(`MainTabParamList mismatch: ${typedTabs.join(", ") || "none"}`);
  }

  if (JSON.stringify(screenTabs) === JSON.stringify(expectedTabs)) {
    pass("MainTabNavigator renders exactly five tabs in the expected order.");
  } else {
    fail(`MainTabNavigator mismatch: ${screenTabs.join(", ") || "none"}`);
  }
}

function checkStoreMetadata() {
  const metadata = readJson("docs/release/store-metadata.json");
  const support = metadata.support ?? {};
  for (const key of ["email", "website", "privacyPolicyUrl", "termsOfServiceUrl", "deleteAccountUrl", "contactUrl", "blogUrl", "downloadUrl"]) {
    if (!support[key]) {
      fail(`Store metadata support.${key} is missing.`);
    } else if (String(support[key]).includes("example.")) {
      warn(`Store metadata support.${key} is still a placeholder. Confirm this value before submission.`);
    } else {
      pass(`Store metadata support.${key} is configured.`);
    }
  }
}

function checkEas() {
  const eas = readJson("eas.json");
  for (const profile of ["development", "preview", "production"]) {
    eas.build?.[profile] ? pass(`EAS ${profile} build profile exists.`) : fail(`EAS ${profile} build profile is missing.`);
    const profileEnv = eas.build?.[profile]?.env ?? {};
    if (profileEnv.EXPO_PUBLIC_BYPASS_AUTH === "false") {
      pass(`EAS ${profile} build explicitly disables auth bypass.`);
    } else {
      fail(`EAS ${profile} build must explicitly set EXPO_PUBLIC_BYPASS_AUTH=false.`);
    }
    if (profileEnv.EXPO_PUBLIC_PREVIEW_ONBOARDING === "false") {
      pass(`EAS ${profile} build uses the real onboarding flow.`);
    } else {
      fail(`EAS ${profile} build must explicitly set EXPO_PUBLIC_PREVIEW_ONBOARDING=false.`);
    }
  }
}

function checkAuthSafety() {
  const config = read("app.config.js");
  const preview = read("src/config/preview.ts");
  if (/\(appEnv === ["']production["'] \? ["']false["'] : ["']true["']\)/.test(config)) {
    fail("app.config.js still enables auth bypass by default outside production.");
  } else {
    pass("app.config.js defaults to real authentication.");
  }
  preview.includes("const FORCE_UI_PREVIEW_AUTH_BYPASS = false")
    ? pass("Preview auth bypass is opt-in only.")
    : fail("Preview auth bypass must remain opt-in only.");
}

checkEnv();
checkFiles();
checkAppConfig();
checkNavigation();
checkStoreMetadata();
checkEas();
checkAuthSafety();

console.log("\nPeefit mobile preflight\n");
for (const message of passes) console.log(`PASS  ${message}`);
for (const message of warnings) console.log(`WARN  ${message}`);
for (const message of failures) console.log(`FAIL  ${message}`);

console.log(`\nSummary: ${passes.length} passed, ${warnings.length} warning(s), ${failures.length} failure(s).`);

if (failures.length) {
  process.exitCode = 1;
}
