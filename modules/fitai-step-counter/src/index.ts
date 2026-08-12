import { requireNativeModule } from "expo-modules-core";

export type FitAIStepCounterPermission = {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
  expires: string;
};

export type FitAIStepCounterReading = {
  steps: number;
  source: "phone_sensor";
  date: string;
  rawCounter?: number;
};

type FitAIStepCounterModule = {
  isAvailableAsync(): Promise<boolean>;
  getPermissionStatusAsync(): Promise<FitAIStepCounterPermission>;
  requestPermissionsAsync(): Promise<FitAIStepCounterPermission>;
  getTodayStepsAsync(): Promise<FitAIStepCounterReading>;
};

export default requireNativeModule<FitAIStepCounterModule>("FitAIStepCounter");
