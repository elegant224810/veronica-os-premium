# Veronica OS V2 — Security and deployment notes

## Required before production deployment

1. In Vercel, open **Project → Settings → Environment Variables**.
2. Add `VERONICA_ACCESS_PASSWORD` with a unique password of at least 16 characters.
3. Optionally set `VERONICA_ACCESS_USERNAME` (defaults to `veronica`).
4. Apply the variables to Production (and Preview if you use preview deployments), then redeploy.
5. Open the app over HTTPS. Your browser will show a Basic Authentication prompt. Use the username and password configured above.

Production requests fail closed with HTTP 503 if the access password is missing or shorter than 16 characters. Local development remains accessible without it.

## Protections included

- Basic Authentication gate for application pages and API routes.
- Same-origin validation for JSON POST endpoints when an Origin header is present.
- Request body size limits for chat and text-to-speech endpoints.
- Per-IP request throttling for chat and text-to-speech. Configure both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to share limits across serverless instances; a configured but unavailable Redis limiter fails closed with HTTP 503.
- Generic server error messages and `Cache-Control: no-store` for sensitive API responses.
- Browser-entered provider keys are kept in tab-scoped `sessionStorage`, not the persistent local vault; regular backups redact provider keys.
- Security headers, including HSTS in production.
- Hindi (India) and English (US) voice input/browser speech selection.

## Important limitations

- Without Upstash credentials, the bounded in-memory rate limiter is per running server instance and is only a best-effort fallback. For scaled production deployments, configure both Upstash REST variables and add a platform WAF.
- Basic Authentication is a simple single-password access gate, not per-user accounts, role-based access, or an identity provider. Use Vercel Deployment Protection or a proper identity provider if multiple users need separate accounts.
- BYOK keys entered in the browser must be sent to the app server to call the provider. They are not stored in the persistent vault, but browser storage is not a secure secret manager and same-origin script compromise can access them. Prefer server-side Vercel environment variables for a private deployment.
- The Memory Vault remains local to the browser and uses JSON export/import. No cloud synchronization service is implemented.
- Veronica Core is a deterministic built-in assistant/tool engine, not a locally hosted large language model. Full open-ended AI chat requires a configured external AI provider.
- The Creation Studio prepares image prompts; image rendering requires a separate image-generation provider/service.
