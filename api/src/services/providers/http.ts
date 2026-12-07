export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 20000, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...rest, signal: controller.signal });
    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }
    if (!response.ok) {
      const message =
        (payload && typeof payload === 'object' && 'error' in payload
          ? typeof (payload as { error: unknown }).error === 'string'
            ? (payload as { error: string }).error
            : JSON.stringify((payload as { error: unknown }).error)
          : null) ?? `Upstream request failed (${response.status})`;
      throw new UpstreamError(response.status, message);
    }
    return payload as T;
  } finally {
    clearTimeout(timer);
  }
}

export class UpstreamError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
