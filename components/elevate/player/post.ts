/** POST JSON to an Elevate route. Returns the body, or null on any failure. */
export async function post<T = Record<string, unknown>>(url: string, body: unknown, opts: { keepalive?: boolean } = {}): Promise<T | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: opts.keepalive });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
