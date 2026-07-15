type ClassifiableExercise = {
  name?: string | null;
  equipment?: string | null;
  category?: string | null;
  bodyPart?: string | null;
  target?: string | null;
  muscleGroup?: string | null;
};

export type ClassifiedDifficulty = "beginner" | "intermediate" | "advanced";

const advancedMovementKeywords = [
  "snatch",
  "clean",
  "jerk",
  "deadlift",
  "turkish",
  "get-up",
  "get up",
  "muscle up",
  "handstand",
  "pistol",
  "power",
  "olympic",
  "plyometric",
  "barbell",
  "sled",
  "tire",
  "trap bar"
];

const intermediateEquipmentKeywords = [
  "dumbbell",
  "kettlebell",
  "cable",
  "band",
  "medicine ball",
  "stability ball",
  "weighted",
  "ez barbell",
  "leverage",
  "smith"
];

const beginnerMovementKeywords = [
  "sit-up",
  "sit up",
  "push-up",
  "push up",
  "lunge",
  "squat",
  "crunch",
  "plank",
  "raise",
  "stretch",
  "bridge",
  "step-up",
  "step up",
  "walk",
  "body weight",
  "bodyweight"
];

export function classifyExerciseDifficulty(exercise: ClassifiableExercise): ClassifiedDifficulty {
  const searchable = [
    exercise.name,
    exercise.equipment,
    exercise.category,
    exercise.bodyPart,
    exercise.target,
    exercise.muscleGroup
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (advancedMovementKeywords.some((keyword) => searchable.includes(keyword))) {
    return "advanced";
  }

  if (intermediateEquipmentKeywords.some((keyword) => searchable.includes(keyword))) {
    return "intermediate";
  }

  if (beginnerMovementKeywords.some((keyword) => searchable.includes(keyword))) {
    return "beginner";
  }

  const equipment = String(exercise.equipment ?? "").toLowerCase();
  if (!equipment || equipment === "none" || equipment.includes("body")) {
    return "beginner";
  }

  return "intermediate";
}
