import { NextRequest, NextResponse } from "next/server";

async function constantTimeEqual(left: string, right: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(left)),
    crypto.subtle.digest("SHA-256", encoder.encode(right)),
  ]);
  const a = new Uint8Array(leftHash);
  const b = new Uint8Array(rightHash);
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/privacy" || pathname === "/terms") {
    return NextResponse.next();
  }

  const expectedPassword = process.env.VERONICA_ACCESS_PASSWORD;
  const expectedUsername = process.env.VERONICA_ACCESS_USERNAME || "veronica";

  // Fail closed on deployed production builds until an access password is set.
  if (
    process.env.NODE_ENV === "production" &&
    (!expectedPassword || expectedPassword.length < 16)
  ) {
    return new NextResponse(
      "Veronica is not configured for secure access. Set VERONICA_ACCESS_PASSWORD to a unique value of at least 16 characters in your deployment environment, then redeploy.",
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Local development remains convenient when no password is configured.
  if (!expectedPassword) return NextResponse.next();

  const authorization = request.headers.get("authorization") || "";
  if (authorization.startsWith("Basic ")) {
    try {
      const decoded = atob(authorization.slice(6));
      const separator = decoded.indexOf(":");
      if (separator >= 0) {
        const username = decoded.slice(0, separator);
        const password = decoded.slice(separator + 1);
        const validUsername = await constantTimeEqual(username, expectedUsername);
        const validPassword = await constantTimeEqual(password, expectedPassword);
        if (validUsername && validPassword) {
          const response = NextResponse.next();
          response.headers.set("Cache-Control", "no-store");
          response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
          return response;
        }
      }
    } catch {
      // Invalid Basic auth header; challenge again below.
    }
  }

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Veronica OS", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}

export const config = {
  // The PWA manifest is public install metadata; keep the app pages and APIs behind Basic Auth.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|manifest.webmanifest).*)"],
};
