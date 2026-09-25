import { supabase } from "../lib/supabase";
import { exercises as localExercises } from "./WorkoutService";
import { classifyExerciseDifficulty } from "../utils/difficultyClassifier";

const DATASET_MEDIA_BASE_URL = "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/";
const EXERCISEDB_CDN_MEDIA_BASE_URL = "https://static.exercisedb.dev/media/";
const FULL_CATALOG_LIMIT = 1324;
const CATALOG_TTL_MS = 10 * 60 * 1000;
export const EXERCISE_CATALOG_FALLBACK_COUNT = localExercises.length;

export type DatasetWorkoutType = "home" | "gym" | "studio";
export type DatasetDifficulty = "beginner" | "intermediate" | "advanced";

export type DatasetExercise = {
  id: string;
  name: string;
  category?: string | null;
  bodyPart?: string | null;
  equipment?: string | null;
  target?: string | null;
  muscleGroup?: string | null;
  secondaryMuscles: string[];
  instructions: Record<string, string>;
  instructionSteps: Record<string, string[]>;
  gifUrl?: string | null;
  imageUrl?: string | null;
  mediaId?: string | null;
  attribution?: string | null;
  difficulty: DatasetDifficulty;
  workoutType: DatasetWorkoutType;
};

type ExerciseRow = {
  id: string;
  name: string;
  category: string | null;
  body_part: string | null;
  equipment: string | null;
  target: string | null;
  muscle_group: string | null;
  secondary_muscles: string[] | null;
  instructions: Record<string, string> | null;
  instruction_steps: Record<string, string[]> | null;
  gif_url: string | null;
  image: string | null;
  media_id: string | null;
  attribution: string | null;
  difficulty: DatasetDifficulty | null;
  workout_type: DatasetWorkoutType | null;
};

export type ExerciseFilters = {
  workoutType?: DatasetWorkoutType | "all";
  difficulty?: DatasetDifficulty | "all";
  category?: string;
  bodyPart?: string;
  equipment?: string;
  search?: string;
  limit?: number;
};

export type ExerciseMarkState = {
  favorited: boolean;
  starred: boolean;
};

export class ExerciseService {
  private readonly loadedExercises = new Map<string, DatasetExercise>();
  private catalogCache?: { limit: number; loadedAt: number; exercises: DatasetExercise[] };
  private catalogRequest?: Promise<DatasetExercise[]>;

  getLoadedExercise(id: string) {
    return this.loadedExercises.get(id);
  }

  getCachedCatalog(limit = FULL_CATALOG_LIMIT) {
    if (!this.catalogCache || this.catalogCache.limit < limit) {
      return undefined;
    }

    return this.catalogCache.exercises.slice(0, limit);
  }
  /**
   * Returns the number of exercises available in the catalog without loading
   * the full dataset. Offline counts describe the available local library.
   */
  async getExerciseCount() {
    if (!supabase) {
      return EXERCISE_CATALOG_FALLBACK_COUNT;
    }

    try {
      const { count, error } = await supabase
        .from("exercises")
        .select("id", { count: "exact", head: true });

      return error || typeof count !== "number" ? EXERCISE_CATALOG_FALLBACK_COUNT : count;
    } catch {
      return EXERCISE_CATALOG_FALLBACK_COUNT;
    }
  }

  async getAllExercises(limit = FULL_CATALOG_LIMIT) {
    const requestedLimit = Math.min(limit, FULL_CATALOG_LIMIT);
    const cached = this.getFreshCachedCatalog(requestedLimit);
    if (cached) {
      return cached;
    }

    if (this.catalogRequest) {
      const exercises = await this.catalogRequest;
      return exercises.slice(0, requestedLimit);
    }

    this.catalogRequest = (supabase ? this.getExercisesWithFilters({ limit: FULL_CATALOG_LIMIT }) : Promise.resolve(getLocalFallbackExercises(FULL_CATALOG_LIMIT)))
      .then((exercises) => {
        this.cacheExercises(exercises, FULL_CATALOG_LIMIT);
        return exercises;
      })
      .finally(() => {
        this.catalogRequest = undefined;
      });

    const exercises = await this.catalogRequest;
    return exercises.slice(0, requestedLimit);
  }

  prefetchAllExercises(limit = FULL_CATALOG_LIMIT) {
    void this.getAllExercises(limit).catch(() => undefined);
  }

  private getFreshCachedCatalog(limit: number) {
    if (!this.catalogCache || this.catalogCache.limit < limit) {
      return undefined;
    }

    if (Date.now() - this.catalogCache.loadedAt > CATALOG_TTL_MS) {
      return undefined;
    }

    return this.catalogCache.exercises.slice(0, limit);
  }

  private cacheExercises(exercises: DatasetExercise[], limit: number) {
    for (const exercise of exercises) this.loadedExercises.set(exercise.id, exercise);
    this.catalogCache = { limit, loadedAt: Date.now(), exercises };
  }

  async getExercisesByCategory(category: string): Promise<DatasetExercise[]>;
  async getExercisesByCategory(workoutType: DatasetWorkoutType | "all", difficulty: DatasetDifficulty | "all", limit?: number): Promise<DatasetExercise[]>;
  async getExercisesByCategory(categoryOrWorkoutType: string | DatasetWorkoutType | "all", difficulty?: DatasetDifficulty | "all", limit = 80) {
    if (difficulty) {
      return this.getExercisesWithFilters({
        workoutType: categoryOrWorkoutType as DatasetWorkoutType | "all",
        difficulty,
        limit
      });
    }

    return this.getExercisesWithFilters({ category: categoryOrWorkoutType });
  }

  async getExercisesByEquipment(equipment: string) {
    return this.getExercisesWithFilters({ equipment });
  }

  async getExercisesByWorkoutType(workoutType: DatasetWorkoutType) {
    return this.getExercisesWithFilters({ workoutType, limit: 1324 });
  }

  async getExercisesByDifficulty(difficulty: DatasetDifficulty) {
    return this.getExercisesWithFilters({ difficulty });
  }

  async getExercisesByBodyPart(bodyPart: string) {
    return this.getExercisesWithFilters({ bodyPart });
  }

  async getExercisesWithFilters(filters: ExerciseFilters = {}) {
    const limit = filters.limit ?? 80;
    const canFilterCachedCatalog = !filters.search && !filters.category && !filters.bodyPart && !filters.equipment && (!filters.workoutType || filters.workoutType === "all" || filters.limit === FULL_CATALOG_LIMIT) && (!filters.difficulty || filters.difficulty === "all");
    const cached = canFilterCachedCatalog ? this.getFreshCachedCatalog(FULL_CATALOG_LIMIT) : undefined;
    if (cached) {
      return cached
        .filter((exercise) => !filters.workoutType || filters.workoutType === "all" || exercise.workoutType === filters.workoutType)
        .filter((exercise) => !filters.difficulty || filters.difficulty === "all" || exercise.difficulty === filters.difficulty)
        .slice(0, limit);
    }

    if (!supabase) {
      return filterLocalFallbackExercises(filters, limit);
    }

    // Page below Supabase's row cap so the full catalog remains searchable.
    const rows: ExerciseRow[] = [];
    try {
      for (let offset = 0; offset < limit; offset += 500) {
        let query = supabase.from("exercises").select("*");
        if (filters.workoutType && filters.workoutType !== "all") query = query.eq("workout_type", filters.workoutType);
        if (filters.category) query = query.eq("category", filters.category);
        if (filters.bodyPart) query = query.eq("body_part", filters.bodyPart);
        if (filters.equipment) query = query.eq("equipment", filters.equipment);
        if (filters.difficulty && filters.difficulty !== "all") query = query.eq("difficulty", filters.difficulty);
        const search = filters.search?.trim();
        if (search) {
          const escaped = escapeSupabaseSearch(search);
          query = query.or(`name.ilike.%${escaped}%,target.ilike.%${escaped}%,equipment.ilike.%${escaped}%`);
        }
        const pageSize = Math.min(500, limit - offset);
        const { data, error } = await query.order("name").order("id").range(offset, offset + pageSize - 1).returns<ExerciseRow[]>();
        if (error) return filterLocalFallbackExercises(filters, limit);
        rows.push(...(data ?? []));
        if (!data || data.length < pageSize) break;
      }
      // A successful empty search must not turn into unrelated fallback results.
      return rows.map(mapExerciseRow);
    } catch {
      return filterLocalFallbackExercises(filters, limit);
    }
  }

  async getExerciseById(id: string) {
    const loaded = this.loadedExercises.get(id);
    if (loaded) return loaded;
    if (!supabase) {
      return getLocalFallbackExercises().find((exercise) => exercise.id === id);
    }

    const { data, error } = await supabase
      .from("exercises")
      .select("*")
      .eq("id", id)
      .maybeSingle<ExerciseRow>();

    if (error || !data) {
      return getLocalFallbackExercises().find((exercise) => exercise.id === id);
    }

    const exercise = mapExerciseRow(data);
    this.loadedExercises.set(id, exercise);
    return exercise;
  }

  async getExerciseDetails(id: string) {
    return this.getExerciseById(id);
  }

  async getWorkoutOfTheDay() {
    const candidates = await this.getExercisesWithFilters({
      workoutType: "home",
      difficulty: "intermediate",
      limit: 50
    });
    const fallback = candidates.length ? candidates : await this.getAllExercises(50);

    if (!fallback.length) {
      return undefined;
    }

    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return fallback[dayOfYear % fallback.length];
  }

  async getWorkoutRoutines(workoutType: DatasetWorkoutType, difficulty: DatasetDifficulty) {
    const exercises = await this.getExercisesWithFilters({ workoutType, difficulty, limit: 120 });
    return groupExercisesByCategory(exercises);
  }

  async getExerciseMarks(userId: string, exerciseId: string): Promise<ExerciseMarkState> {
    if (!supabase) {
      return { favorited: false, starred: false };
    }

    const { data, error } = await supabase
      .from("user_favorites")
      .select("is_favorite,is_starred")
      .eq("user_id", userId)
      .eq("exercise_id", exerciseId)
      .maybeSingle<{ is_favorite: boolean | null; is_starred: boolean | null }>();

    if (error) throw error;
    if (!data) return { favorited: false, starred: false };

    return {
      favorited: Boolean(data.is_favorite),
      starred: Boolean(data.is_starred)
    };
  }

  async toggleFavorite(userId: string, exerciseId: string): Promise<ExerciseMarkState> {
    return this.toggleExerciseMark(userId, exerciseId, "is_favorite");
  }

  async toggleStar(userId: string, exerciseId: string): Promise<ExerciseMarkState> {
    return this.toggleExerciseMark(userId, exerciseId, "is_starred");
  }

  async getFavorites(userId: string) {
    if (!supabase) {
      return [];
    }

    const { data, error } = await supabase
      .from("user_favorites")
      .select("exercise_id")
      .eq("user_id", userId)
      .eq("is_favorite", true);

    if (error || !data) {
      return [];
    }

    return data.map((item) => item.exercise_id);
  }

  private async toggleExerciseMark(userId: string, exerciseId: string, field: "is_favorite" | "is_starred"): Promise<ExerciseMarkState> {
    if (!supabase) {
      throw new Error("Exercise saving is unavailable offline.");
    }

    const current = await this.getExerciseMarks(userId, exerciseId);
    const next: ExerciseMarkState = {
      favorited: field === "is_favorite" ? !current.favorited : current.favorited,
      starred: field === "is_starred" ? !current.starred : current.starred
    };

    if (!next.favorited && !next.starred) {
      const { error } = await supabase
        .from("user_favorites")
        .delete()
        .eq("user_id", userId)
        .eq("exercise_id", exerciseId);

      if (error) {
        throw error;
      }

      return next;
    }

    const { error } = await supabase
      .from("user_favorites")
      .upsert({
        user_id: userId,
        exercise_id: exerciseId,
        is_favorite: next.favorited,
        is_starred: next.starred,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id,exercise_id" });

    if (error) {
      throw error;
    }

    return next;
  }
}

export const exerciseService = new ExerciseService();

export function groupExercisesByCategory(exercises: DatasetExercise[]) {
  return exercises.reduce<Record<string, DatasetExercise[]>>((groups, exercise) => {
    const category = exercise.category || exercise.bodyPart || "other";
    groups[category] = groups[category] ? [...groups[category], exercise] : [exercise];
    return groups;
  }, {});
}

function mapExerciseRow(row: ExerciseRow): DatasetExercise {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    bodyPart: row.body_part,
    equipment: row.equipment,
    target: row.target,
    muscleGroup: row.muscle_group,
    secondaryMuscles: row.secondary_muscles ?? [],
    instructions: row.instructions ?? {},
    instructionSteps: row.instruction_steps ?? {},
    gifUrl: normalizeExerciseGifUrl(row.gif_url, row.media_id),
    imageUrl: normalizeMediaUrl(row.image),
    mediaId: row.media_id,
    attribution: row.attribution,
    difficulty: row.difficulty ?? classifyExerciseDifficulty({
      name: row.name,
      equipment: row.equipment,
      category: row.category,
      bodyPart: row.body_part,
      target: row.target,
      muscleGroup: row.muscle_group
    }),
    workoutType: row.workout_type ?? "home"
  };
}

function getLocalFallbackExercises(limit = 80): DatasetExercise[] {
  return (Array.isArray(localExercises) ? localExercises : []).slice(0, limit).map((exercise, index) => ({
    id: exercise.id,
    name: exercise.name,
    category: getLocalCategory(exercise.muscle_group),
    bodyPart: getLocalCategory(exercise.muscle_group),
    equipment: exercise.equipment,
    target: getMuscles(exercise.muscle_group)[0] ?? "full body",
    muscleGroup: getMuscles(exercise.muscle_group)[0] ?? "full body",
    secondaryMuscles: getMuscles(exercise.muscle_group),
    instructions: { en: exercise.instructions },
    instructionSteps: { en: [exercise.instructions] },
    gifUrl: normalizeMediaUrl(exercise.gif_url),
    imageUrl: normalizeMediaUrl(exercise.gif_url),
    mediaId: `local-${index}`,
    attribution: "Peefit local workout library",
    difficulty: getDifficultyForWorkoutType(getLocalWorkoutType(exercise.equipment)) ?? classifyExerciseDifficulty({
      name: exercise.name,
      equipment: exercise.equipment,
      category: getLocalCategory(exercise.muscle_group),
      bodyPart: getLocalCategory(exercise.muscle_group),
      target: getMuscles(exercise.muscle_group)[0] ?? "full body",
      muscleGroup: getMuscles(exercise.muscle_group)[0] ?? "full body"
    }) ?? getLocalDifficulty(index),
    workoutType: getLocalWorkoutType(exercise.equipment)
  }));
}

function filterLocalFallbackExercises(filters: ExerciseFilters, limit: number) {
  const query = filters.search?.trim().toLowerCase();
  return getLocalFallbackExercises(120)
    .filter((exercise) => !filters.workoutType || filters.workoutType === "all" || exercise.workoutType === filters.workoutType)
    .filter((exercise) => !filters.difficulty || filters.difficulty === "all" || exercise.difficulty === filters.difficulty)
    .filter((exercise) => !filters.category || exercise.category === filters.category)
    .filter((exercise) => !filters.bodyPart || exercise.bodyPart === filters.bodyPart)
    .filter((exercise) => !filters.equipment || exercise.equipment === filters.equipment)
    .filter((exercise) => {
      if (!query) {
        return true;
      }

      return [
        exercise.name,
        exercise.category,
        exercise.bodyPart,
        exercise.equipment,
        exercise.target,
        exercise.muscleGroup,
        ...exercise.secondaryMuscles
      ].filter(Boolean).join(" ").toLowerCase().includes(query);
    })
    .slice(0, limit);
}

function normalizeMediaUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `${DATASET_MEDIA_BASE_URL}${value.replace(/^\/+/, "")}`;
}

function normalizeExerciseGifUrl(value?: string | null, mediaId?: string | null) {
  const cleanMediaId = mediaId?.trim();
  if (cleanMediaId) {
    return `${EXERCISEDB_CDN_MEDIA_BASE_URL}${cleanMediaId}.gif`;
  }

  return normalizeMediaUrl(value);
}

function getLocalCategory(muscles: string[]) {
  const muscle = getMuscles(muscles)[0]?.toLowerCase() ?? "full body";
  if (["quads", "glutes", "hamstrings", "calves", "legs"].some((item) => muscle.includes(item))) return "upper legs";
  if (["chest", "triceps"].some((item) => muscle.includes(item))) return "chest";
  if (["back", "biceps"].some((item) => muscle.includes(item))) return "back";
  if (muscle.includes("shoulder")) return "shoulders";
  if (muscle.includes("cardio")) return "cardio";
  return "waist";
}

function getLocalDifficulty(index: number): DatasetDifficulty {
  if (index % 5 === 0) return "advanced";
  if (index % 2 === 0) return "intermediate";
  return "beginner";
}

function getLocalWorkoutType(equipment: string): DatasetWorkoutType {
  const normalized = String(equipment ?? "").toLowerCase();
  if (normalized.includes("bodyweight") || normalized.includes("body weight") || normalized === "none") return "home";
  if (normalized.includes("band") || normalized.includes("ball") || normalized.includes("mat")) return "studio";
  return "gym";
}

function getDifficultyForWorkoutType(workoutType?: DatasetWorkoutType | null): DatasetDifficulty | undefined {
  if (workoutType === "home") return "beginner";
  if (workoutType === "gym") return "intermediate";
  if (workoutType === "studio") return "advanced";
  return undefined;
}

function escapeSupabaseSearch(value: string) {
  return value.replace(/[%,]/g, " ").trim();
}

function getMuscles(muscles: string[] | undefined | null) {
  return Array.isArray(muscles) ? muscles.filter(Boolean) : [];
}
