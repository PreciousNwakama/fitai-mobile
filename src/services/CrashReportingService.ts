import * as Sentry from "@sentry/react-native";
import type { User } from "@supabase/supabase-js";
import Constants from "expo-constants";
import type { ComponentType } from "react";

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() ?? "";
const appEnvironment = process.env.EXPO_PUBLIC_APP_ENV?.trim() || (__DEV__ ? "development" : "production");
const isSentryEnabled = Boolean(sentryDsn);

const navigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: true,
  ignoreEmptyBackNavigationTransactions: true
});

let initialized = false;

export function initializeCrashReporting() {
  if (initialized) {
    return;
  }

  initialized = true;

  Sentry.init({
    dsn: sentryDsn || undefined,
    enabled: isSentryEnabled,
    environment: appEnvironment,
    release: `fitai-mobile@${Constants.expoConfig?.version ?? "0.1.0"}`,
    dist: Constants.expoConfig?.android?.versionCode?.toString(),
    sendDefaultPii: false,
    tracesSampleRate: appEnvironment === "production" ? 0.2 : 1,
    profilesSampleRate: appEnvironment === "production" ? 0.1 : 0,
    enableCaptureFailedRequests: true,
    integrations: [
      Sentry.reactNativeTracingIntegration({
        traceFetch: true,
        traceXHR: true
      }),
      navigationIntegration
    ]
  });

  addActionBreadcrumb("app_started", {
    environment: appEnvironment,
    sentryEnabled: isSentryEnabled
  });
}

export function wrapWithCrashReporting<P extends Record<string, unknown>>(RootComponent: ComponentType<P>) {
  return Sentry.wrap(RootComponent);
}

export function registerNavigationContainer(navigationContainerRef: unknown) {
  try {
    navigationIntegration.registerNavigationContainer(navigationContainerRef);
  } catch (error) {
    captureException(error, {
      service: "CrashReportingService",
      operation: "registerNavigationContainer"
    });
  }
}

export function addNavigationBreadcrumb(routeName?: string, previousRouteName?: string) {
  if (!routeName) {
    return;
  }

  Sentry.addBreadcrumb({
    category: "navigation",
    message: previousRouteName ? `${previousRouteName} -> ${routeName}` : routeName,
    level: "info",
    data: {
      previousRouteName,
      routeName
    }
  });
}

export function setCrashReportingUser(user: User | null) {
  if (!user) {
    Sentry.setUser(null);
    return;
  }

  Sentry.setUser({
    id: user.id,
    email: user.email,
    username: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined
  });
}

export function addActionBreadcrumb(action: string, data?: Record<string, unknown>) {
  Sentry.addBreadcrumb({
    category: "user.action",
    message: action,
    level: "info",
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
  const normalizedError = normalizeError(error);

  Sentry.addBreadcrumb({
    category: "api",
    message: `${context.service}.${context.operation}`,
    level: "error",
    data: {
      table: context.table,
      endpoint: context.endpoint,
      errorMessage: normalizedError.message,
      ...context.extra
    }
  });

  captureException(normalizedError, context);
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  const normalizedError = normalizeError(error);

  Sentry.captureException(normalizedError, {
    extra: context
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
