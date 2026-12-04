# Veronica OS Ultimate — Phase 0 Audit Checklist

This checklist is the first engineering gate. It is intentionally read-only until findings are reviewed.

## Repositories in scope
- Web application: `elegant224810/veronica-os-premium`
- Native Android companion: `elegant224810/veronica-android-companion`

## Guardrails
- [ ] Keep both `main` branches unchanged during the audit.
- [ ] Preserve the existing dashboard, voice behavior, Memory Vault, settings, integrations and native companion controls.
- [ ] Review open pull requests and feature branches before duplicating or conflicting with their work.
- [ ] Do not commit credentials, tokens, keystores, user data or production secrets.
- [ ] Do not claim production readiness based only on TypeScript checks or a successful debug build.

## Web application audit
- [ ] Inventory routes, layouts, components, server actions and API routes.
- [ ] Map authentication and authorization boundaries.
- [ ] Map each provider adapter, model request path, timeout, retry and error behavior.
- [ ] Verify rate limiting in serverless/multi-instance deployment.
- [ ] Inspect prompt construction, tool execution and untrusted input handling.
- [ ] Document current Memory Vault schema, browser storage limits, backup/import behavior and data-loss risks.
- [ ] Document Skills, Tool Nexus, Quests, Files, Creation Studio and Activity Logs capabilities as implemented, not merely described.
- [ ] Verify all external API calls, CORS/CSP behavior and security headers.
- [ ] Review dependency health, lockfile consistency and known vulnerabilities.
- [ ] Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test` and `pnpm build` in a clean CI environment.
- [ ] Record deployment environment variables by name only; never record secret values.
- [ ] Verify production deployment and smoke-test protected and unauthenticated paths.

## Android companion audit
- [ ] Inventory Activities, Compose screens, ViewModels, repositories, services, receivers and native bridge interfaces.
- [ ] Review WebView origin allowlists, navigation, file chooser, downloads, JavaScript bridge and microphone grants.
- [ ] Review credential encryption, backup behavior and logout/revocation.
- [ ] Review microphone foreground-service lifecycle, notification disclosure and Android version behavior.
- [ ] Review NotificationListenerService data minimization and retention.
- [ ] Review AccessibilityService scope, user disclosure, action allowlist and stop controls.
- [ ] Review all manifest permissions and justify each one.
- [ ] Test battery restrictions, process death, reboot, network loss and permission revocation.
- [ ] Run unit tests, lint, debug build and release build; document signing and key custody separately.
- [ ] Test on physical devices and supported Android versions before claiming device compatibility.

## Cross-platform contracts
- [ ] Document API authentication, session lifecycle and error schema.
- [ ] Define versioned contracts for voice, tasks, files, tools, permissions and notifications.
- [ ] Define idempotency, cancellation, timeout and retry semantics.
- [ ] Define local-first versus cloud data ownership and synchronization conflict handling.
- [ ] Define offline capability matrix: fully local, cached, cloud-required and unavailable.
- [ ] Define audit event schema and sensitive-action approval policy.

## Deliverables
1. Repository and module inventory.
2. Data-flow and trust-boundary diagrams.
3. Feature status matrix: working, partial, placeholder, broken, not implemented.
4. Security and reliability findings ranked by severity.
5. Test/build baseline with exact commands and results.
6. Migration plan that preserves existing data and UI.
7. Prioritized Phase 1 implementation tickets with acceptance criteria.

## Exit criteria
Phase 0 is complete only when both repositories have a reproducible baseline, critical trust boundaries are understood, existing features are classified from code evidence, and proposed changes can be made without overwriting unreviewed work.
