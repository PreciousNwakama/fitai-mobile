import type { User } from "@supabase/supabase-js";
import type { ComponentType } from "react";

export function initializeCrashReporting() {
  console.log("[FitAI] Crash reporting disabled until Sentry DSN/project config is provided.");
}

export function wrapWithCrashReporting<P extends Record<string, unknown>>(RootComponent: ComponentType<P>) {
  return RootComponent;
}

export function registerNavigationContainer(_navigationContainerRef: unknown) {
  // No-op while crash reporting is disabled.
}

export function addNavigationBreadcrumb(routeName?: string, previousRouteName?: string) {
  if (__DEV__ && routeName) {
    console.log("[FitAI] navigation", previousRouteName ? `${previousRouteName} -> ${routeName}` : routeName);
  }
}

export function setCrashReportingUser(_user: User | null) {
  // No-op while crash reporting is disabled.
}

export function addActionBreadcrumb(action: string, data?: Record<string, unknown>) {
  if (__DEV__) {
    console.log("[FitAI] action", action, data ?? {});
  }
}

export function captureApiError(
  error: unknown,
  context: {
    service: string;
    operation: string;
    table?: string;
    endpoint?: string;
    extra?: Record<string, unknown>;
  }
) {
  captureException(error, context);
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  if (__DEV__) {
    console.warn("[FitAI] captured error", normalizeError(error), context ?? {});
  }
}

function normalizeError(error: unknown) {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === "string") {
    return new Error(error);
  }

  return new Error(JSON.stringify(error));
}
