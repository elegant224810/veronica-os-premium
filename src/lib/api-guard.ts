/** Best-effort API abuse controls for a single-instance Next.js deployment.
 * For horizontally scaled production deployments, pair this with a durable
 * rate limiter (Redis/Upstash) and platform-level WAF protection.
 */
import { NextResponse } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();

function normalizeProtocol(raw: string | null, fallback: string): string {
  const value = raw?.split(",")[0]?.trim().toLowerCase();
  if (value === "http" || value === "https") return `${value}:`;
  return fallback;
}

export function validateSameOrigin(req: Request): NextResponse | null {
  const origin = req.headers.get("origin");
  if (!origin) return null; // Non-browser clients may omit Origin.
  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const reqUrl = new URL(req.url);
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const headerHost = req.headers.get("host")?.split(",")[0]?.trim();
    // Prefer proxy/Host headers because Next.js internal req.url may normalize to localhost or http.
    const expectedHost = (forwardedHost || headerHost || reqUrl.host).toLowerCase();
    const expectedProto = normalizeProtocol(
      req.headers.get("x-forwarded-proto"),
      reqUrl.protocol
    );
    if (
      originUrl.protocol !== expectedProto ||
      originUrl.host.toLowerCase() !== expectedHost
    ) {
      return NextResponse.json(
        { error: "Cross-origin request blocked." },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  return null;
}

export function enforceRateLimit(
  req: Request,
  route: string,
  limit: number,
  windowMs = 60_000
): NextResponse | null {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("x-real-ip") || forwarded || "unknown";
  const key = `${route}:${ip}`;
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    // Bound memory usage and discard expired buckets periodically.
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
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((current.resetAt - now) / 1000))
          ),
        },
      }
    );
  }
  current.count += 1;
  return null;
}

export async function readJsonBody<T>(req: Request, maxBytes: number): Promise<T> {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new Error("REQUEST_TOO_LARGE");
  }
  return JSON.parse(raw) as T;
}
