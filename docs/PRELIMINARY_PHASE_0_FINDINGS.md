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


## Deep AI brain, tool execution and Android command audit — 2026-12-05

### Web AI orchestration findings
- runVeronicaBrain currently performs deterministic intent detection, optional direct lookups, then selects one provider in a sequential fallback order (Gemini, OpenAI, Groq, OpenRouter for Auto). This is a single-response provider router, not multi-agent collaboration or a durable mission scheduler.
- Current built-in handlers create local state mutations/artifacts for notes, ideas, quests, reminders, arithmetic, WOW map blueprints, coding snippets, study guides and image prompts. The inspected engine does not expose a general external tool registry, tool schemas, tool permission grants, durable mission records, checkpoints, retries, cancellation or worker queue.
- Risk classification is advisory in the current engine: it adds a warning instruction to the model prompt. It does not authorize, deny or gate a tool invocation. There is currently no general-purpose tool execution layer in this path.
- The Gemini provider path returns riskLevel; the inspected OpenAI, Groq and OpenRouter return objects do not include riskLevel. Normalize provider-independent response metadata before adding action policy.
- Auto provider selection is sequential and falls through on provider errors. Provider calls have timeouts, but the engine does not implement a shared per-mission budget, token/cost ceiling, circuit breaker, concurrency policy or durable retry state.
- Wikipedia and Yahoo Finance lookups are hard-coded outbound fetches. The Wikipedia result is returned as a web_fact artifact; the inspected path does not include source URL/citation metadata in that artifact. The stock quote path uses Yahoo Finance chart data and is informational, not a full financial data integration.
- Provider response bodies are parsed as JSON after fetch; the inspected code does not apply an explicit streamed response-byte cap. Add response-size limits and normalized provider error handling as part of the provider adapter contract.

### Web security and access findings
- Middleware protects app routes with one shared Basic Auth username/password. It fails closed in production if the configured password is missing or shorter than 16 characters. This is suitable only as a private single-user gate, not multi-user identity, roles or per-agent authorization.
- Chat and TTS API routes are behind that middleware in the current matcher. The chat route also validates same-origin when Origin exists, applies a per-IP limit, enforces JSON/body/message limits and bounds history/memory/quest inputs.
- The rate limiter is shared only when both Upstash REST variables are configured; otherwise its in-memory map is instance-local. The source comments and SECURITY_NOTES explicitly describe this as best-effort in serverless scaling.
- TTS accepts an apiKey and voiceId in its JSON body as overrides to server environment values. The endpoint is authenticated, HTTPS deployment is expected, input and rate limits exist, but the key is still transmitted to the app server for the provider call. Prefer server-side credentials for this private deployment, or document the BYOK trust boundary clearly.
- Browser BYOK settings can be included in the chat request and must reach the app server to call providers. Persistent vault backups redact secrets and the keys are tab-scoped, but this is not equivalent to a secure client secret vault.
- Security settings sanitization bounds strings and validates enumerated settings. Vault import sanitization filters memory secrets and bounds record counts. These controls are useful input hygiene, not a substitute for server-side identity, tenant isolation or authorization.

### Android command and confirmation findings
- CommandRouter exposes a finite local command set: open supported apps, Home/Back/Recents/Notifications/Quick Settings, lock screen, stop listening, AI prompt, and pending-message draft/edit/confirm/cancel.
- PhoneAutomation resolves a limited app alias list and otherwise searches launcher labels. Global navigation and lock-screen actions require the user-enabled AccessibilityService. No general screen understanding, tapping, form filling or arbitrary app workflow engine was found in the inspected files.
- Notification listener only watches WhatsApp, WhatsApp Business and Instagram. PendingReplyStore keeps up to 15 messages in process memory and retains PendingIntent/RemoteInput for direct reply where available; it does not persist the message list to disk in the inspected implementation.
- The voice service asks the configured backend to draft a reply, announces the sender, message and suggested reply, then accepts a spoken confirmation before invoking the notification RemoteInput action. This is an existing approval step, not autonomous sending.
- Confirmation parser currently treats any utterance beginning with terms such as “yes”, “yeah”, “confirm”, “send”, “ok send” or “go ahead” as approval when a reply is pending. A phrase such as “yes, but change it” can therefore be interpreted as send approval. Tighten to explicit, unambiguous confirmation bound to the exact pending message and exact draft; require a fresh confirmation after any draft edit, expire stale pending intents, and provide an on-screen confirmation path.
- The service uses Android SpeechRecognizer without explicitly selecting an on-device recognizer. Offline recognition is therefore not established and may depend on installed speech services/network. The local TextToSpeech fallback is device-engine dependent; cloud ElevenLabs is network-backed.
- The voice service can automatically announce notification content while wake/live listening is enabled. Add clear per-app toggles, preview/consent before first use, lock-screen privacy mode, message retention expiry and a one-tap pause/clear control.

### Tests and CI coverage
- Web repository has a single Node test file at tests/veronica.test.ts, plus a CI workflow that runs typecheck, tests and production build. Test breadth and branch coverage still need review; successful CI does not prove end-to-end provider, authentication or deployment behavior.
- Android repository contains unit tests for CommandRouter and ServerUrlPolicy. The inspected recursive tree did not show instrumentation tests. Its APK workflow succeeds on GitHub Actions, but device lifecycle, notification access, speech recognition, AccessibilityService behavior and reply confirmation need real-device tests.

## Severity-ranked preliminary findings (source-review only)

### High priority before autonomous external actions
1. Replace advisory keyword risk checks with a structured authorization layer. Every action needs a typed schema, exact target/parameters, least-privilege permission, policy decision, short-lived confirmation token where required, audit record and idempotency key.
2. Fix Android spoken confirmation ambiguity before relying on it for message sending. Confirmation must refer to a specific pending message and exact current draft, and edits must invalidate previous approval.
3. Introduce authenticated user identity and scoped credentials before multi-user or marketplace features. Shared Basic Auth must not become the authorization boundary for individual agents/connectors.

### Medium priority before broader rollout
4. Define provider response limits, cost/time budgets, normalized errors and provider-independent metadata.
5. Improve notification privacy controls, expiry and lock-screen behavior.
6. Add real-device Android tests for foreground microphone service restrictions, wake/listen lifecycle, accessibility, app launch, notification reply and cancellation.
7. Review Android package visibility and battery-optimization permissions against the actual supported app-discovery/lifecycle needs and distribution policy.
8. Establish shared rate limiting for production and add monitoring for provider cost, failures and throttling.

### Scope boundary
This remains read-only source inspection. No application code, production deployment, credentials, APK or main branch was modified. The updated audit findings document is planning/audit evidence, not a claim that the listed risks have been fixed.


## Test coverage and Android lifecycle audit — 2026-12-05

### Web regression-test coverage observed
Inspected `tests/veronica.test.ts`. Existing tests exercise:
- Safe arithmetic evaluation and rejection of a code-like expression.
- Secret detection/redaction, settings sanitization, and vault-import filtering.
- Selected built-in skill outputs and intent precedence.
- Core note/quest/reminder behavior and emotional-preference opt-in defaults.
- Gemini API-key header placement and fallback after a retryable 503.
- Same-origin validation, local rate limiting, and configured Upstash limiter behavior including fail-closed handling on a mocked outage.
- Personality/language settings and representative risk-classifier labels.

Coverage gaps (not proof of a defect by themselves):
- No end-to-end tests for authenticated API route behavior, middleware Basic Auth boundaries, malformed/oversized request bodies, or serverless multi-instance rate-limit behavior.
- No provider contract matrix for OpenAI, Groq, and OpenRouter; their return paths do not currently attach the same risk metadata as Gemini in the inspected engine.
- No adversarial tests for prompt injection through user text, history, or Memory Vault entries.
- No tests demonstrate a real authorization gate preventing a high-risk external action; the inspected engine does not execute general external actions.
- No durable mission queue, checkpoint, cancellation, idempotency, or recovery behavior is present in the inspected chat-engine path to test.
- No tests for bounded provider response-body size or malformed JSON/error payload handling across every provider.

### Android confirmation and lifecycle findings
Re-inspected `CommandRouter.kt`, `PendingReplyStore.kt`, `VeronicaVoiceService.kt`, `VeronicaNotificationListener.kt`, `MainActivity.kt`, and `AndroidManifest.xml`.
- The voice confirmation parser accepts any transcript beginning with one of several affirmative tokens because its regex is prefix-matched. Consequently, a phrase such as "yes, but change it" can be interpreted as approval to send the current draft. Treat as **high severity** because a misrecognized or ambiguous transcript can trigger an external message.
- The native UI confirmation button sends the text currently held in its editable field, while the voice route sends the active stored draft. The approval contract is therefore not unified across voice and screen paths.
- The pending-reply record contains message identity and notification reply capability, but no explicit approval record binding the user's confirmation to a specific immutable draft hash/version. Editing a draft does not create a separately verified approval state.
- Pending replies are held in process-memory StateFlows (up to 15 recent messages); this avoids persisting message text to disk in this store, but the pending approval/reply state is lost when the process dies. There is no explicit expiry/TTL or stale-notification validation in the inspected store.
- The notification listener extracts title and big-text/text from notifications for three supported packages and retains a RemoteInput action when available. The inspected code does not itself persist notification text; however, it does not show per-app filtering at extraction time beyond the supported-package allowlist, nor content redaction before storing/announcing.
- Voice service starts speech recognition through the platform default recognizer without explicitly requesting on-device recognition. Offline speech recognition is therefore not established by this implementation.
- Service cleanup destroys the recognizer, releases MediaPlayer, shuts down TTS, and cancels its coroutine scope in `onDestroy`. The delayed relisten callbacks use a Handler; they check active flags before restarting, but there is no explicit removal of all queued callbacks in the inspected cleanup.
- The Android manifest declares broad package visibility (`QUERY_ALL_PACKAGES`) and battery-optimization exemption request permission. Their necessity and distribution-policy justification should be validated before public distribution.

### Android test coverage observed
The inspected `CommandRouterTest.kt` covers wake-word parsing, representative pending-reply commands, a few phone commands, and bridge-origin checks. It does not cover affirmative-prefix ambiguity, speech-recognition errors/restart loops, notification parsing/deduplication, stale or expired reply actions, process recreation, or confirmation-to-draft binding. The repository tree inspection did not show instrumentation-test source paths.

### Pull request status check
Pull request #2, "Fix PWA manifest discovery for Android packaging", was rechecked through GitHub and remains **open and unmerged** at the time of this audit. It changes the middleware matcher to exclude only the web manifest; it should be reviewed and merged independently rather than duplicated in the planning branch.

### Scope and verification boundary
This remains a source inspection and documentation-only audit. No application code, production deployment, secrets, or Android APK were changed or built as part of this audit. Historical CI success does not establish a fresh build or physical-device validation of the current source.
