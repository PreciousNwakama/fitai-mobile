const fs = require("fs");
const path = require("path");

const root = process.cwd();
const translationsDir = path.join(root, "src/data/translations");
const baseLanguage = "en.json";
const baseTranslations = readTranslation(baseLanguage);
const baseFlat = flatten(baseTranslations);
const failures = [];
const warnings = [];

function readTranslation(fileName) {
  return JSON.parse(fs.readFileSync(path.join(translationsDir, fileName), "utf8"));
}

function flatten(value, prefix = "", output = {}) {
  for (const [key, child] of Object.entries(value)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      flatten(child, fullKey, output);
    } else {
      output[fullKey] = child;
    }
  }
  return output;
}

for (const fileName of fs.readdirSync(translationsDir).filter((file) => file.endsWith(".json") && file !== baseLanguage)) {
  const translation = readTranslation(fileName);
  const flat = flatten(translation);
  const missingKeys = Object.keys(baseFlat).filter((key) => !(key in flat));
  const corruptedKeys = Object.entries(flat)
    .filter(([, value]) => typeof value === "string" && /\?{2,}/.test(value))
    .map(([key]) => key);
  const emptyKeys = Object.entries(flat)
    .filter(([, value]) => value === "")
    .map(([key]) => key);

  if (missingKeys.length) {
    failures.push(`${fileName} is missing ${missingKeys.length} key(s): ${missingKeys.slice(0, 12).join(", ")}${missingKeys.length > 12 ? ", ..." : ""}`);
  }

  if (corruptedKeys.length) {
    failures.push(`${fileName} has ${corruptedKeys.length} likely encoding-corrupted value(s): ${corruptedKeys.slice(0, 12).join(", ")}${corruptedKeys.length > 12 ? ", ..." : ""}`);
  }

  if (emptyKeys.length) {
    failures.push(`${fileName} has ${emptyKeys.length} empty value(s): ${emptyKeys.slice(0, 12).join(", ")}${emptyKeys.length > 12 ? ", ..." : ""}`);
  }

  const identicalNewFeatureValues = Object.entries(flat)
    .filter(([key, value]) => key.startsWith("newFeatures.") && typeof value === "string" && value === baseFlat[key])
    .map(([key]) => key);

  if (identicalNewFeatureValues.length) {
    warnings.push(`${fileName} has ${identicalNewFeatureValues.length} new feature value(s) still matching English. Review before production localization.`);
  }
}

for (const warning of warnings) {
  console.warn(`WARN  ${warning}`);
}

if (failures.length) {
  for (const failure of failures) {
    console.error(`FAIL  ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(`PASS  Translation audit completed with ${warnings.length} warning(s).`);
}
