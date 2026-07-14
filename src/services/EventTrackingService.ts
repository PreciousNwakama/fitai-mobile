import { supabase } from "../lib/supabase";
import { addActionBreadcrumb, captureApiError } from "./CrashReportingService";

export const appEventNames = [
  "sign_up",
  "log_food",
  "complete_workout",
  "ai_chat",
  "generate_report"
] as const;

export type AppEventName = (typeof appEventNames)[number];
export type AppEventProperties = Record<string, string | number | boolean | null | undefined>;

export async function trackAppEvent(userId: string | undefined, eventName: AppEventName, properties: AppEventProperties = {}) {
  addActionBreadcrumb(eventName, compactProperties(properties));

  if (!supabase || !userId) {
    return;
  }

  const { error } = await supabase.from("app_event_logs").insert({
    user_id: userId,
    event_name: eventName,
    properties: compactProperties(properties)
  });

  if (error) {
    captureApiError(error, {
      service: "EventTrackingService",
      operation: "trackAppEvent",
      table: "app_event_logs",
      extra: {
        eventName
      }
    });
  }
}

function compactProperties(properties: AppEventProperties) {
  return Object.fromEntries(Object.entries(properties).filter(([, value]) => value !== undefined));
}
