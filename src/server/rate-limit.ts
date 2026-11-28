import "server-only";

/**
 * A small fixed-window limiter, keyed by caller. It lives in this server instance's memory, so
 * it slows abuse (OTP flooding, scraping) but is not a global guarantee: behind several
 * instances, put a shared limiter (an edge rule or Redis) in front.
 */
const windows = new Map<string, { start: number; count: number }>();
const MAX_KEYS = 10_000;

export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    if (windows.size >= MAX_KEYS) windows.clear(); // bounded memory beats perfect accounting
    windows.set(key, { start: now, count: 1 });
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}

/** Best-effort caller address from the proxy headers. */
export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "unknown";
}
