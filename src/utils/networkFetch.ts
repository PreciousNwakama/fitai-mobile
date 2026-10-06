// Retry only reads: repeating a write after a lost response can duplicate content.
export async function networkFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  const attempts = method === "GET" || method === "HEAD" ? 2 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (init?.signal?.aborted) controller.abort();
    init?.signal?.addEventListener("abort", abort);
    const timer = setTimeout(abort, 30_000);
    try {
      const response = await fetch(input, { ...init, signal: controller.signal });
      if (attempt + 1 === attempts || ![502, 503, 504].includes(response.status)) return response;
    } catch (error) {
      if (init?.signal?.aborted || attempt + 1 === attempts) throw error;
    } finally {
      clearTimeout(timer);
      init?.signal?.removeEventListener("abort", abort);
    }
  }
  throw new Error("The request did not complete. Please retry.");
}
