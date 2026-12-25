type Bucket = {
  timestamps: number[];
};

const buckets = new Map<string, Bucket>();

export const AI_RATE_LIMIT = 24;
export const AI_RATE_WINDOW_MS = 60_000;

export function checkAiRateLimit(userId: string, route: string, now = Date.now()) {
  const key = `${userId}:${route}`;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((stamp) => now - stamp < AI_RATE_WINDOW_MS);
  if (bucket.timestamps.length >= AI_RATE_LIMIT) {
    buckets.set(key, bucket);
    return {
      ok: false as const,
      retryAfterMs: AI_RATE_WINDOW_MS - (now - bucket.timestamps[0]),
    };
  }
  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { ok: true as const, remaining: AI_RATE_LIMIT - bucket.timestamps.length };
}

export function resetAiRateLimit() {
  buckets.clear();
}

export function rateLimitedResponse(retryAfterMs: number) {
  return Response.json(
    { error: "Too many requests. Try again shortly." },
    {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) },
    },
  );
}
