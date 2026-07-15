const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const MEDIA_BASE_URL = "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/";
const BATCH_SIZE = 100;

loadEnvFile(path.join(__dirname, "..", ".env"));

const supabaseUrl = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing Supabase credentials.");
  console.error("Set SUPABASE_URL or EXPO_PUBLIC_SUPABASE_URL, plus SUPABASE_SERVICE_ROLE_KEY in .env.");
  process.exit(1);
}

const exercisesPath = path.join(__dirname, "exercises.json");
const rawExercises = JSON.parse(fs.readFileSync(exercisesPath, "utf8"));

if (!Array.isArray(rawExercises)) {
  console.error("scripts/exercises.json must be an array of exercise records.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

const exercises = rawExercises.map(mapExerciseForSupabase);

importExercises().catch((error) => {
  console.error("Import failed:", error.message);
  process.exit(1);
});

async function importExercises() {
  console.log(`Starting import of ${exercises.length} exercises...`);
  let imported = 0;

  for (let index = 0; index < exercises.length; index += BATCH_SIZE) {
    const batch = exercises.slice(index, index + BATCH_SIZE);
    const { error } = await supabase
      .from("exercises")
      .upsert(batch, { onConflict: "id" });

    if (error) {
      throw new Error(`Batch ${Math.floor(index / BATCH_SIZE) + 1} failed: ${error.message}`);
    }

    imported += batch.length;
    console.log(`Imported ${imported}/${exercises.length}`);
  }

  console.log(`Import complete. ${imported} exercises are available in Supabase.`);
}

function mapExerciseForSupabase(exercise) {
  return {
    id: String(exercise.id),
    name: normalizeText(exercise.name),
    category: normalizeText(exercise.category),
    body_part: normalizeText(exercise.body_part),
    equipment: normalizeText(exercise.equipment),
    target: normalizeText(exercise.target),
    muscle_group: normalizeText(exercise.muscle_group),
    secondary_muscles: normalizeStringArray(exercise.secondary_muscles),
    instructions: exercise.instructions || {},
    instruction_steps: exercise.instruction_steps || {},
    gif_url: normalizeMediaUrl(exercise.gif_url),
    image: normalizeMediaUrl(exercise.image),
    media_id: normalizeText(exercise.media_id),
    attribution: normalizeText(exercise.attribution),
    difficulty: getDifficulty(exercise),
    workout_type: getWorkoutType(exercise)
  };
}

function getDifficulty(exercise) {
  const category = `${exercise.category || ""} ${exercise.body_part || ""}`.toLowerCase();
  const equipment = String(exercise.equipment || "").toLowerCase();

  if (
    category.includes("cardio") ||
    category.includes("waist") ||
    equipment === "body weight" ||
    equipment === "assisted"
  ) {
    return "beginner";
  }

  if (
    equipment.includes("barbell") ||
    equipment.includes("smith") ||
    equipment.includes("sled") ||
    equipment.includes("olympic") ||
    equipment.includes("trap bar") ||
    equipment.includes("tire")
  ) {
    return "advanced";
  }

  return "intermediate";
}

function getWorkoutType(exercise) {
  const equipment = String(exercise.equipment || "").toLowerCase();

  if (!equipment || equipment === "body weight" || equipment === "assisted") {
    return "home";
  }

  if (
    equipment.includes("band") ||
    equipment.includes("ball") ||
    equipment.includes("roller") ||
    equipment.includes("bosu") ||
    equipment.includes("medicine")
  ) {
    return "studio";
  }

  return "gym";
}

function normalizeText(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized.length ? normalized : null;
}

function normalizeStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
}

function normalizeMediaUrl(value) {
  const mediaPath = normalizeText(value);
  if (!mediaPath) {
    return null;
  }

  if (/^https?:\/\//i.test(mediaPath)) {
    return mediaPath;
  }

  return `${MEDIA_BASE_URL}${mediaPath.replace(/^\/+/, "")}`;
}

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, equalsIndex).trim();
    const value = trimmed.slice(equalsIndex + 1).trim().replace(/^['"]|['"]$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}
