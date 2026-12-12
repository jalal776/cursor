const buckets = new Map<string, number[]>();

/** Record a hit. Returns true when the key is over the limit for this window. */
export function hitRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (buckets.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return true;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 2000) {
    const oldest = buckets.keys().next().value;
    if (oldest) {
      buckets.delete(oldest);
    }
  }
  return false;
}

/** Drop counters so tests do not share state. */
export function resetRateLimits(): void {
  buckets.clear();
}
