const fs = require("fs");
const path = require("path");

const appJson = require("./app.json");

function readDotEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) {
    return {};
  }

  return fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .reduce((values, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        return values;
      }

      const separatorIndex = trimmed.indexOf("=");
      if (separatorIndex === -1) {
        return values;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      const rawValue = trimmed.slice(separatorIndex + 1).trim();
      values[key] = rawValue.replace(/^['"]|['"]$/g, "");
      return values;
    }, {});
}

const dotEnv = readDotEnv();

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL || dotEnv.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || dotEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const appEnv = process.env.EXPO_PUBLIC_APP_ENV || dotEnv.EXPO_PUBLIC_APP_ENV || "development";
const bypassAuth =
  process.env.EXPO_PUBLIC_BYPASS_AUTH ||
  dotEnv.EXPO_PUBLIC_BYPASS_AUTH ||
  "false";
const previewOnboarding = process.env.EXPO_PUBLIC_PREVIEW_ONBOARDING || dotEnv.EXPO_PUBLIC_PREVIEW_ONBOARDING || "false";

module.exports = ({ config }) => (
  {
    ...config,
    ...appJson.expo,
    extra: {
      ...appJson.expo.extra,
      appEnv,
      supabaseUrl,
      supabaseAnonKey,
      bypassAuth,
      previewOnboarding
    }
  }
);
