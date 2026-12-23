/** Calls the gateway through this app and turns its errors into readable ones. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/weddings/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30000),
  });
  const result = (await response.json()) as T & {
    error?: string;
    details?: string[];
  };
  if (!response.ok)
    throw new Error(result.details?.[0] ?? result.error ?? "Please try again.");
  return result;
}
