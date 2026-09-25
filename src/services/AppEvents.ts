import { DeviceEventEmitter } from "react-native";

export const PeefitEvents = {
  foodLogsChanged: "fitai:food-logs-changed"
} as const;

export type FoodLogsChangedPayload = {
  date?: string;
};

export function emitFoodLogsChanged(payload?: FoodLogsChangedPayload) {
  DeviceEventEmitter.emit(PeefitEvents.foodLogsChanged, payload);
}

export function addFoodLogsChangedListener(listener: (payload?: FoodLogsChangedPayload) => void) {
  return DeviceEventEmitter.addListener(PeefitEvents.foodLogsChanged, listener);
}
