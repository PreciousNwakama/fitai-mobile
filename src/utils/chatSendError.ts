export function chatSendFailure(error: unknown): "connection" | "session" | "unavailable" | "unknown" {
  const failure = error as { message?: string; code?: string; status?: number } | null;
  if (failure?.status === 401 || /jwt expired|invalid refresh token/i.test(failure?.message ?? "")) return "session";
  if (failure?.status === 403 || failure?.code === "42501" || /conversation unavailable|blocked/i.test(failure?.message ?? "")) return "unavailable";
  if (/network request failed|failed to fetch|timeout|timed out|offline/i.test(failure?.message ?? "") || failure?.code === "NETWORK" || (failure?.status ?? 0) >= 500) return "connection";
  return "unknown";
}
