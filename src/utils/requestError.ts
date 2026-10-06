export function requestErrorMessage(error: unknown, fallback: string): string {
  const value = error as { message?: string; code?: string; status?: number; name?: string } | null;
  if (value?.name === "AbortError") return "The server did not respond in time. Please retry.";
  if (value?.code === "42P17") return "This action is temporarily unavailable. Please try again later.";
  if (value?.code === "42P01" || value?.code === "PGRST205") return "This feature is currently unavailable. Please try again later.";
  if (value?.status === 413) return "This file is too large. Choose a smaller file.";
  if (value?.message && /network request failed|failed to fetch|networkerror/i.test(value.message)) return "The connection was interrupted. Your draft is still available. Please retry.";
  if (value?.message && /jwt expired|invalid refresh token/i.test(value.message)) return "Your sign-in session has expired. Please sign in again.";
  return value?.message || fallback;
}
