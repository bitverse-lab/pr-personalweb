/**
 * Fixed-window counter kept in this server instance's memory. Returns how many seconds the caller
 * must wait, or 0 when the hit is allowed.
 * shortcut: per instance, so N warm serverless instances allow N times the limit; move it to the
 * database or a KV store if a public endpoint ever needs a hard limit.
 * shortcut: past 5000 live keys the whole map is dropped (counters restart), instead of scanning it
 * on every new key; fine while addresses cannot be forged cheaply, see clientIp.
 */
export function createRateLimit(limit: number, windowMs: number) {
  const windows = new Map<string, { start: number; count: number }>();
  return (key: string, now = Date.now()): number => {
    const w = windows.get(key);
    if (!w || now - w.start >= windowMs) {
      // Bound memory in O(1): a scan here would cost every request once the map is full of live keys.
      if (windows.size > 5000) windows.clear();
      windows.set(key, { start: now, count: 1 });
      return 0;
    }
    if (w.count >= limit) return Math.ceil((w.start + windowMs - now) / 1000);
    w.count++;
    return 0;
  };
}

/**
 * The caller's address as the proxy reports it ("" when there is none, e.g. local requests).
 * Takes the LAST forwarded entry: a proxy appends the address it saw, while everything before it can be
 * written by the sender. On Vercel the header holds one address, so this changes nothing there.
 * shortcut: assumes one trusted proxy in front; with a chain the last entry is the inner proxy, so
 * visitors would share one key. Add a hop count if that ever happens. With no proxy, nothing is trustworthy.
 */
export const clientIp = (h: Headers) => (h.get("x-forwarded-for")?.split(",").pop() ?? h.get("x-real-ip") ?? "").trim();
