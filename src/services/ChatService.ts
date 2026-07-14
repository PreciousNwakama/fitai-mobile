import { createChatMessage, deleteChatHistory, loadChatHistory, type ChatMessage, type ChatRole } from "../data/chatRepository";
import type { UserProfile } from "../data/profile";
import { captureApiError } from "./CrashReportingService";
import { trackAppEvent } from "./EventTrackingService";
import { getAdvice, type CoachUserData } from "./RuleBasedCoach";
import { loadTodayData, type TodayData } from "./TodayService";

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
  };
};

export type ChatUserDataInput = {
  profile: UserProfile;
  email?: string;
  today?: TodayData;
};

export async function sendMessage(userId: string, message: string, userData: ChatUserDataInput) {
  const cleanedMessage = message.trim();
  if (!cleanedMessage) {
    throw new Error("Please enter a message.");
  }

  try {
    const context = await buildCoachUserData(userId, userData);
    const contextSnapshot = createContextSnapshot(context);
    const userMessage = await saveMessage(userId, "user", cleanedMessage, contextSnapshot);
    const response = getAdvice(context, cleanedMessage);
    const assistantMessage = await saveMessage(userId, "assistant", response, contextSnapshot);

    void trackAppEvent(userId, "ai_chat", {
      messageLength: cleanedMessage.length,
      responseLength: response.length,
      mealsLogged: context.today.foodLogs.length,
      workoutsLogged: context.today.workouts.length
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

export async function getChatHistory(userId: string) {
  return loadChatHistory(userId);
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

async function buildCoachUserData(userId: string, userData: ChatUserDataInput): Promise<CoachUserData> {
  const today =
    userData.today ??
    (await loadTodayData({
      userId,
      email: userData.email,
      profile: userData.profile
    }));

  return {
    profile: userData.profile,
    today
  };
}

function createContextSnapshot({ profile, today }: CoachUserData): CoachContextSnapshot {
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
      dailyStepGoal: profile.dailyStepGoal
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
      fatGoal: today.macros.fat.goal
    }
  };
}

export type { ChatMessage };
