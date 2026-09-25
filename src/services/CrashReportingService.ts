import * as Sentry from "@sentry/react-native";
import type { User } from "@supabase/supabase-js";
import type { ComponentType } from "react";

let crashReportingEnabled = false;

type ErrorContext = {
  service?: string;
  operation?: string;
  table?: string;
  endpoint?: string;
  extra?: Record<string, unknown>;
  [key: string]: unknown;
};

export function initializeCrashReporting() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  crashReportingEnabled = Boolean(dsn);

  if (!crashReportingEnabled) {
    return;
  }

  Sentry.init({
    dsn,
    enabled: true,
    environment: __DEV__ ? "development" : "production",
    tracesSampleRate: __DEV__ ? 0.05 : 0.2,
    attachStacktrace: true,
    sendDefaultPii: false
  });
}

export function wrapWithCrashReporting<P extends Record<string, unknown>>(RootComponent: ComponentType<P>) {
  return crashReportingEnabled ? Sentry.wrap(RootComponent) : RootComponent;
}

export function registerNavigationContainer(_navigationContainerRef: unknown) {
  // Navigation route changes are captured by addNavigationBreadcrumb.
}

export function addNavigationBreadcrumb(routeName?: string, previousRouteName?: string) {
  if (!routeName || !crashReportingEnabled) {
    return;
  }

  Sentry.addBreadcrumb({
    category: "navigation",
    type: "navigation",
    level: "info",
    message: previousRouteName ? `${previousRouteName} -> ${routeName}` : routeName,
    data: {
      from: previousRouteName,
      to: routeName
    }
  });
}

export function setCrashReportingUser(user: User | null) {
  if (!crashReportingEnabled) {
    return;
  }

  Sentry.setUser(
    user
      ? {
          id: user.id,
          email: user.email ?? undefined
        }
      : null
  );
}

export function addActionBreadcrumb(action: string, data?: Record<string, unknown>) {
  if (!crashReportingEnabled) {
    return;
  }

  Sentry.addBreadcrumb({
    category: "action",
    level: "info",
    message: action,
    data
  });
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

export function logError(error: unknown, context?: ErrorContext) {
  captureException(error, context);
}

export function captureException(error: unknown, context?: ErrorContext) {
  const normalizedError = normalizeError(error);

  if (!crashReportingEnabled) {
    if (__DEV__) {
      console.warn("[Peefit] captured error", normalizedError, context ?? {});
    }
    return;
  }

  Sentry.withScope((scope) => {
    if (context) {
      Object.entries(context).forEach(([key, value]) => {
        if (key === "extra" && value && typeof value === "object") {
          Object.entries(value as Record<string, unknown>).forEach(([extraKey, extraValue]) => {
            scope.setExtra(extraKey, extraValue);
          });
          return;
        }

        scope.setExtra(key, value);
      });
    }

    Sentry.captureException(normalizedError);
  });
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
