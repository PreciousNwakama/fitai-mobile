import { createChatMessage, deleteChatHistory, loadChatHistory, type ChatMessage, type ChatRole } from "../data/chatRepository";
import type { UserProfile } from "../data/profile";
import { captureApiError } from "./CrashReportingService";
import { trackAppEvent } from "./EventTrackingService";
import { getAdvice, type CoachUserData } from "./RuleBasedCoach";
import { getBodyReportHistory, type SavedBodyReport } from "./BodyReportService";
import { loadTodayData, type TodayData } from "./TodayService";
import { askAICoach } from "../data/aiCoach";

export type CoachContextSnapshot = {
  profile: {
    goal?: string;
    fitnessGoal?: string;
    age?: number;
    heightCm?: number;
    weightKg?: number;
    dailyCalorieGoal?: number;
    dailyProteinGoal?: number;
    dailyCarbsGoal?: number;
    dailyFatGoal?: number;
    dailyStepGoal?: number;
    experienceLevel?: string;
    motivationStyle?: string;
    biggestBarrier?: string;
    preferredWorkoutType?: string;
    nutritionStyle?: string;
    reminderPreference?: string;
    coachTone?: string;
    dashboardFocus?: string;
  };
  today: {
    steps: number;
    stepGoal: number;
    caloriesConsumed: number;
    caloriesBurned: number;
    activeMinutes: number;
    workoutsLogged: number;
    mealsLogged: number;
    proteinCurrent: number;
    proteinGoal: number;
    carbsCurrent: number;
    carbsGoal: number;
    fatCurrent: number;
    fatGoal: number;
    waterCurrentL: number;
    waterGoalL: number;
    netEnergy: number;
    netEnergyStatus: string;
  };
  bodyReport?: {
    bmi: number;
    bmiCategory: string;
    bmr: number;
    tdee: number;
    healthScore: number;
    cardiovascularRisk: string;
    metabolicRisk: string;
    visceralFatRisk: string;
    targetCalories: number;
    proteinTargetG: number;
    carbsTargetG: number;
    fatTargetG: number;
    createdAt: string;
  };
  coachMode?: string;
};

export type ChatUserDataInput = {
  profile: UserProfile;
  email?: string;
  today?: TodayData;
};

type IntelligentCoachData = CoachUserData & {
  bodyReport?: SavedBodyReport;
  email?: string;
};

type ChatServiceResponse = {
  response: string;
  userMessage: ChatMessage | null;
  assistantMessage: ChatMessage | null;
  contextSnapshot: CoachContextSnapshot;
};

export class ChatService {
  async sendMessage(userId: string, message: string, userData: ChatUserDataInput): Promise<ChatServiceResponse> {
    const cleanedMessage = message.trim();
    if (!cleanedMessage) {
      throw new Error("Please enter a message.");
    }

    try {
      const context = await buildCoachUserData(userId, userData);
      const contextSnapshot = createContextSnapshot(context);
      const recentMessages = await loadChatHistory(userId, 8).catch(() => []);
      const userMessage = await saveMessage(userId, "user", cleanedMessage, contextSnapshot);
      const { response, mode } = await this.getProductionResponse(cleanedMessage, context, contextSnapshot, recentMessages);
      const assistantMessage = await saveMessage(userId, "assistant", response, { ...contextSnapshot, coachMode: mode });

      void trackAppEvent(userId, "ai_chat", {
        messageLength: cleanedMessage.length,
        responseLength: response.length,
        coachMode: mode,
        mealsLogged: context.today.foodLogs.length,
        workoutsLogged: context.today.workouts.length,
        hasBodyReport: Boolean(context.bodyReport)
      });

      return {
        response,
        userMessage,
        assistantMessage,
        contextSnapshot
      };
    } catch (error) {
      captureApiError(error, {
        service: "ChatService",
        operation: "sendMessage",
        table: "chat_history"
      });
      throw error;
    }
  }

  async getProductionResponse(message: string, userData: IntelligentCoachData, contextSnapshot: CoachContextSnapshot, recentMessages: ChatMessage[]) {
    try {
      const result = await askAICoach(message, {
        profile: contextSnapshot.profile,
        today: contextSnapshot.today,
        bodyReport: contextSnapshot.bodyReport,
        recentMessages: recentMessages.map(({ role, content }) => ({ role, content }))
      });

      return {
        response: result.reply,
        mode: result.mode ?? "ai"
      };
    } catch (error) {
      captureApiError(error, {
        service: "ChatService",
        operation: "askAICoach",
        table: "supabase.functions.ai-coach"
      });

      return {
        response: this.getIntelligentResponse(message, userData),
        mode: "local_fallback"
      };
    }
  }

  getIntelligentResponse(message: string, userData: IntelligentCoachData) {
    const normalized = normalize(message);

    if (isGreeting(normalized)) {
      return this.getGreeting(userData);
    }

    if (hasAny(normalized, ["healthkit", "health connect", "password", "language", "units", "metric", "imperial", "delete account", "account deletion", "settings", "notification", "notifications", "edit profile", "change email", "privacy", "terms"])) {
      return this.getSettingsResponse(normalized);
    }

    if (hasAny(normalized, ["body report", "bmi", "bmr", "tdee", "body fat", "body composition", "health score", "risk", "visceral", "metabolic", "cardiovascular", "waist", "ideal weight"])) {
      return this.getBodyReportResponse(userData);
    }

    if (hasAny(normalized, ["today", "dashboard", "home screen", "home tab"])) {
      return this.getTodayExplanation(userData);
    }

    if (hasAny(normalized, ["fuel", "food", "log food", "meal", "barcode", "open food facts", "water", "breakfast", "lunch", "dinner", "snack", "eat"])) {
      return this.getFuelExplanation(userData);
    }

    if (hasAny(normalized, ["move", "workout", "exercise", "set tracker", "rest timer", "exercise library", "training"])) {
      return this.getMoveExplanation(userData);
    }

    if (hasAny(normalized, ["progress", "analytics", "chart", "charts", "trend", "statistics", "stats"])) {
      return this.getProgressExplanation(userData);
    }

    if (hasAny(normalized, ["calendar", "schedule", "event", "sync event", "native calendar"])) {
      return this.getCalendarExplanation();
    }

    if (hasAny(normalized, ["community", "post", "feed", "comment", "like", "share photo"])) {
      return this.getCommunityExplanation();
    }

    if (hasAny(normalized, ["gym finder", "nearby gym", "gyms near", "location", "directions", "map"])) {
      return this.getGymFinderExplanation();
    }

    if (hasAny(normalized, ["profile", "avatar", "photo", "picture", "fruit avatar", "premium"])) {
      return this.getProfileExplanation(userData);
    }

    if (hasAny(normalized, ["lose weight", "weight loss", "fat loss", "calorie deficit", "deficit"])) {
      return this.getWeightLossAdvice(userData);
    }

    if (hasAny(normalized, ["build muscle", "muscle gain", "gain weight", "bulk", "strength"])) {
      return this.getMuscleGainAdvice(userData);
    }

    if (hasAny(normalized, ["cardio", "running", "run", "endurance", "stamina", "zone 2"])) {
      return this.getCardioAdvice(userData);
    }

    if (hasAny(normalized, ["nutrition", "diet", "protein", "carbs", "fat", "macros", "calories"])) {
      return this.getNutritionAdvice(userData);
    }

    if (hasAny(normalized, ["sleep", "recovery", "rest", "sore", "stress", "hydration"])) {
      return this.getRecoveryAdvice();
    }

    return this.getDefaultResponse(userData);
  }

  getBodyReportResponse(userData: IntelligentCoachData) {
    const report = userData.bodyReport;

    if (!report) {
      return [
        "Body Report help",
        "",
        "I can explain BMI, BMR, TDEE, body fat estimates, health score, risk levels, ideal weight range, nutrition targets, and exercise prescriptions.",
        "",
        "I do not see a saved Body Report yet. Open Profile > Body Report, enter your height, weight, age, activity level, and optional waist/body-fat details, then tap Generate Report.",
        "",
        "Once you generate it, ask me things like:",
        "- What does my BMI mean?",
        "- Why is my TDEE important?",
        "- How should I use my calorie target?",
        "- What should I improve first?",
        "",
        "For educational purposes only. Consult a healthcare professional for medical advice."
      ].join("\n");
    }

    const bodyFat = report.bodyFatPercent ? `${report.bodyFatPercent}%` : `estimated ${report.estimatedBodyFatPercent}%`;
    const calorieDirection = report.caloricNeeds.deficit > 0
      ? `${report.caloricNeeds.deficit} kcal/day deficit`
      : report.caloricNeeds.deficit < 0
        ? `${Math.abs(report.caloricNeeds.deficit)} kcal/day surplus`
        : "maintenance target";

    return [
      "Body Report explanation",
      "",
      `BMI: ${report.bmi} (${report.bmiCategory})`,
      "BMI compares weight to height. It is useful for broad screening, but it does not directly measure muscle or fat.",
      "",
      `BMR: ${report.bmr} kcal/day`,
      "BMR is your estimated baseline burn at rest.",
      "",
      `TDEE: ${report.tdee} kcal/day`,
      "TDEE estimates your total daily burn after activity. This is the main number used for weight goals.",
      "",
      `Health Score: ${report.healthScore}/100`,
      `Risks: cardiovascular ${report.cardiovascularRisk}, metabolic ${report.metabolicRisk}, visceral fat ${report.visceralFatRisk.level}.`,
      "",
      `Body composition: body fat ${bodyFat}, lean mass ${report.leanBodyMassKg} kg, muscle estimate ${report.muscleMassPercent}%.`,
      "",
      `Nutrition target: ${report.caloricNeeds.target} kcal/day with ${report.proteinTargetG}g protein, ${report.carbsTargetG}g carbs, and ${report.fatTargetG}g fat.`,
      `Goal direction: ${calorieDirection}.`,
      "",
      "Best next steps:",
      "1. Use Fuel to track meals against the calorie and macro targets.",
      "2. Use Move to follow strength/cardio recommendations.",
      "3. Recheck the report monthly under similar conditions.",
      "4. If risk markers are high or symptoms are present, discuss them with a qualified clinician.",
      "",
      "For educational purposes only. Consult your doctor for medical advice."
    ].join("\n");
  }

  getSettingsResponse(message: string) {
    if (hasAny(message, ["password", "change password"])) {
      return [
        "How to change your password",
        "",
        "1. Open Profile.",
        "2. Tap the Settings gear in the top-right area.",
        "3. Choose Change Password.",
        "4. Follow the password reset/update flow.",
        "",
        "If the button is not active in your current build, use the sign-in email reset flow while we finish the full account-management screen."
      ].join("\n");
    }

    if (hasAny(message, ["language", "translate", "translation"])) {
      return [
        "How to change language",
        "",
        "1. Open Profile.",
        "2. Tap Settings.",
        "3. Tap Language.",
        "4. Choose English, Chinese, Spanish, French, German, or Italian.",
        "",
        "The app saves your preference and updates supported screens immediately."
      ].join("\n");
    }

    if (hasAny(message, ["units", "metric", "imperial"])) {
      return [
        "How to change units",
        "",
        "1. Open Profile > Settings.",
        "2. Find Units.",
        "3. Choose Metric or Imperial.",
        "",
        "Metric uses kg/cm. Imperial uses lb/ft where supported."
      ].join("\n");
    }

    if (hasAny(message, ["notification", "notifications", "reminder", "reminders"])) {
      return [
        "Notification settings",
        "",
        "Use Profile > Settings > Notifications to manage app-level reminders.",
        "",
        "Peefit can support step reminders, meal reminders, workout reminders, and calendar-related reminders depending on device permissions."
      ].join("\n");
    }

    if (hasAny(message, ["delete", "account deletion", "delete account"])) {
      return [
        "Delete account",
        "",
        "1. Open Profile > Settings.",
        "2. Go to Account.",
        "3. Tap Delete Account.",
        "4. Confirm only if you are sure.",
        "",
        "This removes your account data and cannot be undone."
      ].join("\n");
    }

    if (hasAny(message, ["healthkit", "health connect", "step tracking", "manual entry"])) {
      return [
        "HealthKit / Health Connect",
        "",
        "Peefit uses HealthKit on iOS and Health Connect on Android for step tracking when permissions are granted.",
        "",
        "If native sync is unavailable or permission is denied, you can use manual step entry. Health Connect preferences only work on Android, and HealthKit only works on iOS."
      ].join("\n");
    }

    return [
      "Settings help",
      "",
      "I can guide you through password changes, language, units, notifications, health sync, account deletion, privacy, and terms.",
      "",
      "Most settings live under Profile > Settings."
    ].join("\n");
  }

  getTodayExplanation(userData: IntelligentCoachData) {
    const today = userData.today;
    const stepPercent = Math.round((today.steps / Math.max(today.stepGoal, 1)) * 100);

    return [
      "Today dashboard",
      "",
      "Today is your daily command center. It shows steps, distance, active minutes, calories, net energy, quick actions, and a daily AI insight.",
      "",
      `Right now you are at ${today.steps.toLocaleString()} / ${today.stepGoal.toLocaleString()} steps (${stepPercent}%).`,
      `Net energy is ${today.netEnergy} kcal (${today.netEnergyStatus}).`,
      "",
      "Use Log Food to jump into Fuel, and Start Workout to jump into Move."
    ].join("\n");
  }

  getFuelExplanation(userData: IntelligentCoachData) {
    const today = userData.today;

    return [
      "Fuel screen",
      "",
      "Fuel is for food logging, barcode scanning, meal sections, nutrition totals, macro tracking, and water tracking.",
      "",
      `Today you have logged ${today.foodLogs.length} meal item(s) and ${today.caloriesConsumed} calories.`,
      `Protein: ${today.macros.protein.current}g / ${today.macros.protein.goal}g.`,
      "",
      "You can use barcode scan, search, manual calories, breakfast/lunch/dinner/snack tabs, and water controls."
    ].join("\n");
  }

  getMoveExplanation(userData: IntelligentCoachData) {
    const goal = userData.profile.fitnessGoal ?? userData.profile.goal ?? "your current goal";

    return [
      "Move screen",
      "",
      "Move is for workouts and exercise guidance. It includes workout cards, filters, exercise details, rest timers, set tracking, and completion states.",
      "",
      `Your current goal is ${formatGoal(goal)}. Use the filters to find sessions that match that goal.`,
      "",
      "If you are unsure what to do, start with a short full-body workout or a walk. Consistency beats complexity."
    ].join("\n");
  }

  getProgressExplanation(userData: IntelligentCoachData) {
    return [
      "Progress screen",
      "",
      "Progress shows your trends over time: steps, calorie balance, workouts, goal rings, and insights.",
      "",
      `Today's baseline: ${userData.today.steps.toLocaleString()} steps, ${userData.today.caloriesConsumed} calories consumed, ${userData.today.workouts.length} workout(s).`,
      "",
      "Use Week, Month, or Quarter to see whether your habits are improving."
    ].join("\n");
  }

  getCalendarExplanation() {
    return [
      "Calendar",
      "",
      "Calendar helps you plan workouts, meals, reminders, and wellness events.",
      "",
      "You can add events, select times, review monthly activity, and sync supported events to your native phone calendar when device permissions allow it."
    ].join("\n");
  }

  getCommunityExplanation() {
    return [
      "Community",
      "",
      "Community is the Peefit feed for recipes, workouts, nutrition, and motivation.",
      "",
      "You can browse posts, create posts, attach images where supported, and interact with other users through community activity."
    ].join("\n");
  }

  getGymFinderExplanation() {
    return [
      "Gym Finder",
      "",
      "Gym Finder helps you discover nearby gyms, studios, outdoor options, and recovery spots.",
      "",
      "Use filters like gym, studio, outdoor, or recovery, then open directions when you find a place you like."
    ].join("\n");
  }

  getProfileExplanation(userData: IntelligentCoachData) {
    const name = userData.profile.fullName ?? userData.email?.split("@")[0] ?? "your profile";

    return [
      "Profile screen",
      "",
      `Profile is where ${name} can review personal stats, goal, tools, connected health status, and premium options.`,
      "",
      "Tools include Edit Profile, Body Report, Calendar, Gym Finder, and Community. Settings and Notifications are accessed from the top-right icons."
    ].join("\n");
  }

  getWeightLossAdvice(userData: IntelligentCoachData) {
    const report = userData.bodyReport;
    const target = report?.caloricNeeds.target ?? userData.profile.dailyCalorieGoal;

    return [
      "Weight loss guidance",
      "",
      target ? `Your current calorie target is about ${target} kcal/day.` : "A common starting point is a moderate calorie deficit, not an extreme one.",
      "",
      "Key principles:",
      "1. Keep a modest deficit, often 300-500 kcal/day.",
      "2. Prioritize protein and high-fiber foods.",
      "3. Strength train to preserve muscle.",
      "4. Increase daily steps gradually.",
      "5. Sleep and recovery matter more than people think.",
      "",
      "Use Fuel for intake and Today/Progress for movement trends."
    ].join("\n");
  }

  getMuscleGainAdvice(userData: IntelligentCoachData) {
    const report = userData.bodyReport;

    return [
      "Muscle gain guidance",
      "",
      report ? `Your estimated maintenance is ${report.caloricNeeds.maintenance} kcal/day, and your current target is ${report.caloricNeeds.target} kcal/day.` : "Aim for a small calorie surplus if your goal is lean muscle gain.",
      "",
      "Key principles:",
      "1. Eat enough total calories.",
      "2. Get roughly 1.6-2.2g protein per kg body weight.",
      "3. Use progressive overload in Move workouts.",
      "4. Train each major muscle group consistently.",
      "5. Sleep 7-8 hours when possible."
    ].join("\n");
  }

  getCardioAdvice(userData: IntelligentCoachData) {
    const goal = userData.profile.fitnessGoal;

    return [
      "Cardio guidance",
      "",
      goal === "improve_endurance" ? "Since your goal is endurance, cardio should be a central habit." : "Cardio is useful for heart health, endurance, and calorie balance.",
      "",
      "A practical mix:",
      "- Zone 2: 2-3 sessions weekly at a conversational pace.",
      "- Intervals: 1 session weekly if recovery is good.",
      "- Walking: useful every day and easier to recover from.",
      "",
      "Track workouts in Move and watch trends in Progress."
    ].join("\n");
  }

  getNutritionAdvice(userData: IntelligentCoachData) {
    const report = userData.bodyReport;

    return [
      "Nutrition guidance",
      "",
      report
        ? `Your report target is ${report.caloricNeeds.target} kcal, ${report.proteinTargetG}g protein, ${report.carbsTargetG}g carbs, and ${report.fatTargetG}g fat.`
        : `Your current profile target is ${userData.profile.dailyCalorieGoal ?? "not set"} calories. Generate a Body Report for more complete targets.`,
      "",
      "Simple structure:",
      "1. Build meals around protein.",
      "2. Add vegetables or fruit for micronutrients.",
      "3. Use carbs to fuel activity.",
      "4. Include healthy fats, but measure calorie-dense portions.",
      "5. Log consistently rather than perfectly."
    ].join("\n");
  }

  getRecoveryAdvice() {
    return [
      "Recovery guidance",
      "",
      "Recovery is where adaptation happens.",
      "",
      "Focus on:",
      "1. Sleep: aim for 7-8 hours when possible.",
      "2. Hydration: use Fuel water tracking.",
      "3. Protein: helps repair muscle.",
      "4. Active recovery: light walking or mobility.",
      "5. Stress management: high stress can affect hunger, sleep, and training."
    ].join("\n");
  }

  getGreeting(userData: IntelligentCoachData) {
    const name = userData.profile.fullName?.split(" ")[0] ?? userData.email?.split("@")[0] ?? "there";
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    return [
      `${greeting}, ${name}.`,
      "",
      "I am your Peefit Coach. You can ask me about:",
      "- Body Report numbers like BMI, BMR, TDEE, health score, and risks",
      "- Settings, password, language, units, notifications, and health sync",
      "- Today, Fuel, Move, Progress, Calendar, Community, Gym Finder, and Profile",
      "- Weight loss, muscle gain, cardio, nutrition, sleep, and recovery",
      "",
      "What would you like help with?"
    ].join("\n");
  }

  getDefaultResponse(userData: IntelligentCoachData) {
    const ruleBasedFallback = getAdvice(userData, "progress");

    return [
      "I can help with any part of Peefit.",
      "",
      "Try asking:",
      "- Explain my Body Report",
      "- How do I change language?",
      "- What does the Fuel screen do?",
      "- How should I lose fat?",
      "- What workout should I do today?",
      "- How do I use Calendar or Gym Finder?",
      "",
      `Quick context: ${ruleBasedFallback}`
    ].join("\n");
  }
}

export const chatService = new ChatService();

export async function sendMessage(userId: string, message: string, userData: ChatUserDataInput) {
  return chatService.sendMessage(userId, message, userData);
}

export async function getChatHistory(userId: string, limit?: number) {
  return loadChatHistory(userId, limit);
}

export async function clearChatHistory(userId: string) {
  try {
    await deleteChatHistory(userId);
  } catch (error) {
    captureApiError(error, {
      service: "ChatService",
      operation: "clearChatHistory",
      table: "chat_history"
    });
    throw error;
  }
}

export async function saveMessage(userId: string, role: ChatRole, message: string, context?: CoachContextSnapshot) {
  return createChatMessage({
    userId,
    role,
    content: message,
    contextSnapshot: context
  });
}

async function buildCoachUserData(userId: string, userData: ChatUserDataInput): Promise<IntelligentCoachData> {
  const todayPromise =
    userData.today ??
    loadTodayData({
      userId,
      email: userData.email,
      profile: userData.profile
    });
  const bodyReportPromise = getBodyReportHistory(userId, 1).catch(() => []);
  const [today, bodyReports] = await Promise.all([todayPromise, bodyReportPromise]);

  return {
    profile: userData.profile,
    today,
    bodyReport: bodyReports[0],
    email: userData.email
  };
}

function createContextSnapshot({ profile, today, bodyReport }: IntelligentCoachData): CoachContextSnapshot {
  return {
    profile: {
      goal: profile.goal,
      fitnessGoal: profile.fitnessGoal,
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      dailyCalorieGoal: profile.dailyCalorieGoal,
      dailyProteinGoal: profile.dailyProteinGoal,
      dailyCarbsGoal: profile.dailyCarbsGoal,
      dailyFatGoal: profile.dailyFatGoal,
      dailyStepGoal: profile.dailyStepGoal,
      experienceLevel: profile.personalization?.experienceLevel,
      motivationStyle: profile.personalization?.motivationStyle,
      biggestBarrier: profile.personalization?.biggestBarrier,
      preferredWorkoutType: profile.personalization?.preferredWorkoutType,
      nutritionStyle: profile.personalization?.nutritionStyle,
      reminderPreference: profile.personalization?.reminderPreference,
      coachTone: profile.personalization?.coachTone,
      dashboardFocus: profile.personalization?.dashboardFocus
    },
    today: {
      steps: today.steps,
      stepGoal: today.stepGoal,
      caloriesConsumed: today.caloriesConsumed,
      caloriesBurned: today.caloriesBurned,
      activeMinutes: today.activeMinutes,
      workoutsLogged: today.workouts.length,
      mealsLogged: today.foodLogs.length,
      proteinCurrent: today.macros.protein.current,
      proteinGoal: today.macros.protein.goal,
      carbsCurrent: today.macros.carbs.current,
      carbsGoal: today.macros.carbs.goal,
      fatCurrent: today.macros.fat.current,
      fatGoal: today.macros.fat.goal,
      waterCurrentL: 0,
      waterGoalL: profile.dailyWaterGoal ?? 0,
      netEnergy: today.netEnergy,
      netEnergyStatus: today.netEnergyStatus
    },
    bodyReport: bodyReport
      ? {
          bmi: bodyReport.bmi,
          bmiCategory: bodyReport.bmiCategory,
          bmr: bodyReport.bmr,
          tdee: bodyReport.tdee,
          healthScore: bodyReport.healthScore,
          cardiovascularRisk: bodyReport.cardiovascularRisk,
          metabolicRisk: bodyReport.metabolicRisk,
          visceralFatRisk: bodyReport.visceralFatRisk.level,
          targetCalories: bodyReport.caloricNeeds.target,
          proteinTargetG: bodyReport.proteinTargetG,
          carbsTargetG: bodyReport.carbsTargetG,
          fatTargetG: bodyReport.fatTargetG,
          createdAt: bodyReport.createdAt
        }
      : undefined
  };
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function hasAny(value: string, terms: string[]) {
  return terms.some((term) => value.includes(term));
}

function isGreeting(value: string) {
  return /^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(value);
}

function formatGoal(goal: string) {
  return goal.replace(/_/g, " ");
}

export type { ChatMessage };

