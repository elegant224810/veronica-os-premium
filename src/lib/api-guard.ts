/** API abuse controls.
 * Uses Upstash Redis when configured so limits are shared across serverless instances.
 * Without Redis, falls back to a bounded in-memory limiter (single-instance only).
 */
import { NextResponse } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();
const REDIS_SCRIPT =
  "local count = redis.call('INCR', KEYS[1]); " +
  "if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; " +
  "local ttl = redis.call('PTTL', KEYS[1]); return {count, ttl};";

function normalizeProtocol(raw: string | null, fallback: string): string {
  const value = raw?.split(",")[0]?.trim().toLowerCase();
  if (value === "http" || value === "https") return `${value}:`;
  return fallback;
}

export function validateSameOrigin(req: Request): NextResponse | null {
  const origin = req.headers.get("origin");
  if (!origin) return null; // Non-browser clients may omit Origin; production is also protected by auth.
  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const reqUrl = new URL(req.url);
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const headerHost = req.headers.get("host")?.split(",")[0]?.trim();
    const expectedHost = (forwardedHost || headerHost || reqUrl.host).toLowerCase();
    const expectedProto = normalizeProtocol(req.headers.get("x-forwarded-proto"), reqUrl.protocol);
    if (originUrl.protocol !== expectedProto || originUrl.host.toLowerCase() !== expectedHost) {
      return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  return null;
}

function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please wait before trying again." },
    { status: 429, headers: { "Retry-After": String(Math.max(1, retryAfterSeconds)), "Cache-Control": "no-store" } }
  );
}

async function enforceSharedRateLimit(
  url: string,
  token: string,
  key: string,
  limit: number,
  windowMs: number
): Promise<NextResponse | null> {
  const response = await fetch(url.replace(/\/+$/, ""), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", REDIS_SCRIPT, "1", key, String(windowMs)]),
    cache: "no-store",
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error("Rate-limit store unavailable");
  const payload = (await response.json()) as { result?: unknown };
  const result = payload.result;
  if (!Array.isArray(result) || typeof result[0] !== "number" || typeof result[1] !== "number") {
    throw new Error("Invalid rate-limit store response");
  }
  const [count, ttl] = result as [number, number];
  return count > limit ? rateLimitResponse(Math.ceil(Math.max(1, ttl) / 1000)) : null;
}

function enforceLocalRateLimit(key: string, limit: number, windowMs: number): NextResponse | null {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5_000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
      while (buckets.size > 4_000) {
        const oldestKey = buckets.keys().next().value;
        if (!oldestKey) break;
        buckets.delete(oldestKey);
      }
    }
    return null;
  }
  if (current.count >= limit) {
    return rateLimitResponse(Math.ceil((current.resetAt - now) / 1000));
  }
  current.count += 1;
  return null;
}

export async function enforceRateLimit(
  req: Request,
  route: string,
  limit: number,
  windowMs = 60_000
): Promise<NextResponse | null> {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("x-real-ip") || forwarded || "unknown";
  const key = `veronica:ratelimit:${route}:${ip}`;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (redisUrl || redisToken) {
    if (!redisUrl || !redisToken) {
      return NextResponse.json({ error: "Rate limiting is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    try {
      return await enforceSharedRateLimit(redisUrl, redisToken, key, limit, windowMs);
    } catch {
      // Fail closed: do not silently bypass a configured shared limiter during an outage.
      return NextResponse.json({ error: "Rate limiting is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }

  return enforceLocalRateLimit(key, limit, windowMs);
}

export async function readJsonBody<T>(req: Request, maxBytes: number): Promise<T> {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  return JSON.parse(raw) as T;
}
