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


## Additional source inspection — 2026-12-05

### Web execution and CI
- package.json defines pnpm typecheck, pnpm test and pnpm build. The regression test suite is driven by Node's test runner after TypeScript compilation.
- .github/workflows/ci.yml runs frozen-lockfile installation, type-check, regression tests and production build for pull requests targeting main and pushes to main or hardening/**.
- GitHub Actions API reported the latest observed web CI run (#12, commit 3fa7a08e6f1194d75fe517b7feda428750506ce5) completed successfully on 2026-12-04. This is evidence of a successful CI run for that commit, not a fresh local build or a guarantee that the current planning branch passes.
- runVeronicaBrain includes deterministic intent handlers and provider-backed paths. The currently inspected core has specific handlers for notes, ideas, quests, reminders, arithmetic, WOW map prompts, coding snippets, study guides, and image prompts. It is not yet the durable multi-agent mission orchestrator described in the target architecture.
- classifyActionRisk is a keyword-pattern classifier. It currently identifies a limited set of high/medium-risk phrases; it must not be treated as a complete authorization system. Before adding autonomous tool execution, replace or wrap this with structured action intents, explicit per-tool permissions, policy checks and confirmation tokens bound to the exact action.
- SECURITY_NOTES.md documents that production Basic Auth is a single shared password gate, not per-user identity or role-based access. It also documents that browser BYOK keys are not a secure secret manager, Memory Vault has no cloud sync, and Creation Studio does not render images itself.

### Android command and trust boundary
- MainActivity embeds the configured web app and exposes a VeronicaNative JavaScript interface. The bridge methods that trigger voice, settings or phone-command behavior re-check that the current WebView URL matches the configured HTTPS host and port.
- ServerUrlPolicy requires an HTTPS origin and rejects embedded credentials, paths, query strings and fragments before the native API client sends Basic Auth credentials.
- VeronicaApiClient uses explicit connection/read/write/call timeouts and disables HTTP redirects so Basic Auth credentials are not forwarded through redirects.
- SecureConfigStore uses AndroidX EncryptedSharedPreferences with an AES-256-GCM master key for the stored server credentials and settings.
- The notification listener currently reads title/text from notifications for WhatsApp, WhatsApp Business and Instagram and captures an available free-form RemoteInput reply action. This is sensitive content and needs explicit per-app enablement, retention/deletion controls and physical-device verification of the reply approval flow before broadening use.
- The inspected AccessibilityService currently does not perform broad UI automation; its event callback is empty and it only exposes the connected service instance.
- The Android manifest declares QUERY_ALL_PACKAGES and REQUEST_IGNORE_BATTERY_OPTIMIZATIONS. Their necessity and distribution-policy eligibility must be justified; remove either if no narrowly documented feature requires it.
- Android GitHub Actions API reported the latest observed APK workflow run (#14, commit 103a8fa631921f0c5ddb98e06432b9a1c7dcfd8b) completed successfully on 2026-12-04. This confirms that workflow run succeeded, but not physical-device behavior or release-signing readiness.

### Repository coordination
- The web repository currently has open PR #2, Fix PWA manifest discovery for Android packaging, from branch fix/pwa-manifest-discovery. Do not duplicate its manifest/middleware change. Re-check its status and diff before any related work.
- No code or production changes were made during this additional inspection.

## Revised audit priority
1. Finish the full web engine/provider/tool-path review and map every external side effect.
2. Finish Android service lifecycle, native bridge, command-routing, notification reply and manifest permission review.
3. Establish current branch and pull-request coordination, then run reproducible web and Android build/test baselines.
4. Write a versioned cross-platform API contract and a threat model for missions, agents, tools, memory and approvals.
5. Only then open a Phase 1 implementation PR with narrow acceptance criteria.
