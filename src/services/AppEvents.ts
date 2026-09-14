import { DeviceEventEmitter } from "react-native";

export const FitAIEvents = {
  foodLogsChanged: "fitai:food-logs-changed"
} as const;

export type FoodLogsChangedPayload = {
  date?: string;
};

export function emitFoodLogsChanged(payload?: FoodLogsChangedPayload) {
  DeviceEventEmitter.emit(FitAIEvents.foodLogsChanged, payload);
}

export function addFoodLogsChangedListener(listener: (payload?: FoodLogsChangedPayload) => void) {
  return DeviceEventEmitter.addListener(FitAIEvents.foodLogsChanged, listener);
}
