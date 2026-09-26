import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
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
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? (__DEV__ ? "development" : "production"),
    release: `peefit-mobile@${Constants.expoConfig?.version ?? "unknown"}`,
    dist: platformBuildNumber(),
    tracesSampleRate: __DEV__ ? 0.05 : 0.2,
    attachStacktrace: true,
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        delete event.request.headers;
      }
      return event;
    }
  });
}

function platformBuildNumber() {
  return Constants.expoConfig?.android?.versionCode?.toString()
    ?? Constants.expoConfig?.ios?.buildNumber
    ?? "development";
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
