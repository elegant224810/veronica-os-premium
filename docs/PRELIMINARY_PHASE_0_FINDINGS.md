# Veronica OS Ultimate — Preliminary Phase 0 Findings

**Date:** 2026-12-05  
**Scope:** Read-only source inspection of the default branches of the web and Android repositories.  
**Status:** Preliminary; not a full build, runtime, security or device audit.

## Verified architecture facts

### Web repository: `elegant224810/veronica-os-premium`
- Next.js 15 / React 19 / TypeScript application.
- Main application entry is `src/app/page.tsx`.
- Chat endpoint is `src/app/api/chat/route.ts`.
- The chat route validates same-origin requests, applies a rate limit, requires JSON, limits request size, bounds message/history/memory/quest inputs, sanitizes settings, calls `runVeronicaBrain`, and sends a no-store response.
- Browser state is persisted under `veronica_os_vault_v1` in localStorage. Messages are capped to the latest 60 and logs to 80 in the persistence payload.
- Provider credentials are separated into tab-scoped sessionStorage under `veronica_os_session_keys_v1`; the regular local vault payload redacts provider secrets.
- The app calls `/api/status` after hydration.
- The README explicitly says Memory Vault is browser-local with JSON backup/restore, not cloud synchronization.
- The README explicitly says Creation Studio currently prepares image prompts and does not itself render images.

### Android repository: `elegant224810/veronica-android-companion`
- Native Kotlin + Jetpack Compose application; the app module uses compileSdk 35, targetSdk 35 and minSdk 26 in the inspected Gradle file.
- Main screen embeds the configured HTTPS web app in a WebView.
- WebView JavaScript and DOM storage are enabled; file/content access are disabled.
- In-app navigation is restricted to the configured HTTPS origin; external HTTPS links are dispatched externally; custom schemes are blocked.
- WebView audio capture is granted only for the configured HTTPS origin and when Android microphone permission is granted.
- File chooser uses Android's system file picker.
- Voice service runs as a microphone foreground service and exposes a visible ongoing notification with a Stop action.
- Speech recognition uses Android SpeechRecognizer; actual recognition provider/offline availability is device/service dependent and is not established as offline by this source inspection.
- Notification listener filters to WhatsApp, WhatsApp Business and Instagram, reads sender/message text from supported notifications, deduplicates rapid repeats, and stores a pending reply action when available.
- Voice service can ask the configured Veronica backend to draft a reply; user confirmation behavior must be tested on-device and against the full command/reply path.
- AccessibilityService source inspected here is intentionally minimal: it exposes a connected service instance and does not itself implement broad UI automation.

## Preliminary strengths
- Existing code already has meaningful request validation and bounded chat inputs.
- Provider keys are not written into the normal local vault backup payload.
- Android WebView trust boundaries are explicitly constrained in the inspected code.
- Microphone use is tied to a foreground service and visible notification.
- Message notification handling is limited to an explicit package allowlist.

## Risks and work required before expansion
1. **Memory portability:** current web Memory Vault is browser-local. Design a versioned storage abstraction and explicit opt-in encrypted sync before multi-device continuity.
2. **Durable autonomy:** current inspected chat endpoint is a request/response operation. A durable mission queue, checkpoints, cancellation, idempotency and worker execution need separate design and implementation.
3. **Tool security:** inspect the full Veronica engine and every tool path before introducing arbitrary connectors, MCP servers or generated tools. Enforce schema validation, allowlists, sandboxing, per-tool scopes, audit logs and approval gates.
4. **Android policy and lifecycle:** test microphone foreground-service start restrictions, notification permission, battery behavior, AccessibilityService disclosures and app-store policy. Do not promise unrestricted control of third-party apps.
5. **Notification privacy:** message contents can be sensitive. Add retention limits, per-app toggles, local-only options, clear status, deletion and opt-out controls.
6. **Offline claims:** distinguish offline UI/local commands/local model execution from cloud model calls and network-backed speech recognition.
7. **Gallery access:** use Android Photo Picker or scoped media permissions; no silent full-library scan.
8. **Creative rendering:** integrate a real rendering/export pipeline; a prompt generator is not a video or image editor.
9. **Social publishing:** implement only supported authenticated platform APIs and account types; require explicit initial authorization and scoped trusted-publishing rules.
10. **Build verification:** this source inspection did not execute pnpm typecheck/tests/build, Gradle tests/build, CI, deployment smoke tests or physical-device tests.

## Immediate next audit steps
- Inspect all provider adapters, `runVeronicaBrain`, tool execution, API guard, auth middleware and security sanitizers.
- Inspect Android command routing, phone automation actions, secure config storage, pending reply store, API client, service lifecycle and accessibility XML config.
- Review all open pull requests and workflow runs before selecting the implementation base.
- Establish reproducible web and Android build/test baselines.
- Produce a severity-ranked security and reliability report before Phase 1 changes.

## Scope boundary
No source code, production deployment, secrets, APK, user data or `main` branch was modified by this preliminary inspection. The master blueprint and this audit note are planning documents only.
