export function chatSendFailure(error: unknown): "connection" | "session" | "unavailable" | "unknown" {
  const failure = error as { message?: string; code?: string; status?: number } | null;
  if (failure?.status === 401 || ["PGRST301", "PGRST302", "PGRST303"].includes(failure?.code ?? "") || /jwt expired|invalid refresh token/i.test(failure?.message ?? "")) return "session";
  if (failure?.status === 403 || ["42501", "PGRST116"].includes(failure?.code ?? "") || /conversation unavailable|blocked/i.test(failure?.message ?? "")) return "unavailable";
  if (/network request failed|failed to fetch|timeout|timed out|offline/i.test(failure?.message ?? "") || failure?.code === "NETWORK" || (failure?.status ?? 0) >= 500) return "connection";
  return "unknown";
}
