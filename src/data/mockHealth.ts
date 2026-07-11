import type { FitnessGoal } from "./profile";

export const todaySummary = {
  dateLabel: "Tuesday, Oct 24",
  steps: 8432,
  stepGoal: 10000,
  caloriesBurned: 450,
  caloriesConsumed: 1680,
  activeMinutes: 72,
  hydrationCups: 6,
  hydrationGoal: 8,
  sleep: "7h 12m",
  heartRate: 68,
  currentWeight: "168.4 lb",
  weightDelta: "-1.2 lb",
  aiInsight:
    "You are ahead of your usual pace. A protein-forward lunch will keep your energy balance steady."
};

export const macroSummary = {
  protein: { current: 82, goal: 150 },
  carbs: { current: 120, goal: 200 },
  fat: { current: 45, goal: 65 }
};

export const meals = [
  {
    name: "Breakfast",
    icon: "egg",
    summary: "Oatmeal & protein shake",
    calories: 420,
    logged: true
  },
  {
    name: "Lunch",
    icon: "salad",
    summary: "Not logged yet",
    calories: 0,
    logged: false
  },
  {
    name: "Dinner",
    icon: "bowl",
    summary: "Not logged yet",
    calories: 0,
    logged: false
  },
  {
    name: "Snack",
    icon: "apple",
    summary: "Greek yogurt",
    calories: 180,
    logged: true
  }
];

export const foodItems = [
  { name: "Protein Oats", meal: "Breakfast", serving: "1 bowl", calories: 320, protein: 28 },
  { name: "Whey Shake", meal: "Breakfast", serving: "350 ml", calories: 100, protein: 24 },
  { name: "Greek Yogurt", meal: "Snack", serving: "170 g", calories: 180, protein: 17 }
];

export const workoutRoutines: Array<{
  goal: FitnessGoal;
  title: string;
  duration: string;
  intensity: string;
  exercises: Array<{ name: string; prescription: string; rest: string }>;
}> = [
  {
    goal: "Lose Fat",
    title: "Metabolic Strength",
    duration: "38 min",
    intensity: "Medium",
    exercises: [
      { name: "Goblet Squat", prescription: "3 sets x 12 reps", rest: "60 sec" },
      { name: "Incline Push-up", prescription: "3 sets x 10 reps", rest: "45 sec" },
      { name: "Mountain Climber", prescription: "4 rounds x 30 sec", rest: "30 sec" }
    ]
  },
  {
    goal: "Build Muscle",
    title: "Upper Body Builder",
    duration: "45 min",
    intensity: "Hard",
    exercises: [
      { name: "Dumbbell Press", prescription: "4 sets x 8 reps", rest: "90 sec" },
      { name: "One-arm Row", prescription: "4 sets x 10 reps", rest: "75 sec" },
      { name: "Lateral Raise", prescription: "3 sets x 12 reps", rest: "45 sec" }
    ]
  },
  {
    goal: "Improve Endurance",
    title: "Zone 2 Run Prep",
    duration: "32 min",
    intensity: "Light",
    exercises: [
      { name: "Dynamic Warmup", prescription: "6 minutes", rest: "None" },
      { name: "Easy Jog", prescription: "20 minutes", rest: "None" },
      { name: "Cooldown Walk", prescription: "6 minutes", rest: "None" }
    ]
  }
];

export const progressSeries = {
  steps: [6200, 7100, 8432, 7600, 9100, 6800, 9900],
  caloriesIn: [1900, 2100, 1680, 2050, 1980, 2200, 1870],
  caloriesOut: [430, 510, 450, 480, 620, 390, 650],
  workouts: [1, 0, 1, 1, 2, 0, 1],
  labels: ["M", "T", "W", "T", "F", "S", "S"]
};
