# Veronica OS Ultimate Edition — Technical Implementation Roadmap

**Status:** Planning document  
**Target branch:** `planning/veronica-ultimate-blueprint-v1`  
**Scope:** Staged implementation plan for the web application and Android companion  
**Implementation status:** No application code, production deployment, secrets, or release artifacts are changed by this document.

## 1. Purpose and governing principles

This roadmap translates the Central Brain and Mission Engine design into an incremental delivery sequence. It is intended to preserve the current Veronica experience while introducing stronger policy enforcement, reliable task execution, explicit approvals, and progressively more capable tools.

The governing rule is:

> The model may interpret, plan, and propose. Deterministic application policy decides what is permitted. Side effects require explicit, scoped authorization.

Principles:

- Preserve the current web UI, visual identity, and working functionality.
- Introduce new capabilities behind feature flags; retain compatibility paths until replacements pass acceptance tests.
- Keep model output untrusted. Validate every tool name, argument, identity, permission, and state transition in application code.
- Prefer least privilege, read-only capabilities first, bounded execution, auditable decisions, and reversible rollout.
- Never place provider secrets in client-side storage or expose them to model-generated code.
- Do not treat a successful CI run as proof of physical-device, privacy, or production readiness.
- Work in small, reviewable pull requests. Do not commit directly to the production branch.
- Discover and verify exact source paths before implementation; this roadmap does not authorize assumptions about uninspected files.

## 2. Phase overview

| Phase | Focus | Exit outcome |
|---|---|---|
| 0 | Audit closeout and baseline | Reproducible baseline, prioritized defects, agreed product decisions |
| 1 | Contracts, policy, identity, observability | One validated request and authorization model |
| 2 | Read-only tool foundation | Typed registry and safe read-only execution |
| 3 | Durable mission engine | Recoverable, bounded, observable multi-step work |
| 4 | Approval center and side effects | Exact-payload approvals across web and Android |
| 5 | Android reliability, privacy, offline boundaries | Safe, lifecycle-resilient companion |
| 6 | Specialist agents and workflows | Controlled multi-agent planning over approved tools |
| 7 | Advanced automation and ecosystem | Extensible capabilities built on proven foundations |

The sequence is dependency-driven, not a promise of calendar dates. Phases may overlap only where their dependencies and safety gates are satisfied.

## 3. Phase 0 — Audit closeout and baseline

### Objectives
Turn the preliminary source review into a reproducible engineering baseline. Distinguish source-inspection findings from defects reproduced by tests or on devices.

### Deliverables
- Confirm current default branch, active pull requests, and branch protection expectations.
- Re-run web install, typecheck, unit tests, and production build from a clean checkout.
- Re-run Android unit tests and build; record SDK/JDK/toolchain versions.
- Inspect current CI results and identify whether they refer to the current source revisions.
- Reproduce and document the Android affirmative-prefix confirmation defect before changing it.
- Establish a test-device matrix, including the user's target Android device and at least one supported fallback device if available.
- Record current routes, API contracts, storage behavior, permissions, and release procedure.
- Create a risk register with owner, severity, evidence, mitigation, and verification status.

### Acceptance criteria
- Every audit finding is labeled as confirmed by source inspection, reproduced by test, reproduced on device, or not yet verified.
- Clean baseline build and test commands are documented with actual results.
- No claim of device validation or release readiness is made without corresponding evidence.
- Existing open pull requests are reviewed for overlap before any implementation begins.

### Gate
Do not start broad architecture migration until baseline status and the critical Android confirmation issue are understood.

## 4. Phase 1 — Contracts, identity, policy, and observability

### Objectives
Create the shared contracts that web, backend, mission engine, and Android can rely on.

### Deliverables
- Define versioned schemas for user/session identity, conversation context, missions, mission steps, tool requests, tool results, policy decisions, approvals, and audit events.
- Define the initial identity model. The current deployment's shared Basic Auth gate must not be mistaken for per-user identity or role-based authorization.
- Define a server-side policy decision interface with explicit allow, deny, and require-approval outcomes.
- Normalize provider adapters into a common response/error/usage format. Preserve provider-specific diagnostics internally without leaking secrets.
- Add correlation IDs and structured audit events for policy decisions, provider calls, tool calls, approvals, cancellations, and failures.
- Add feature flags for the new brain, tool registry, mission engine, and approval center.
- Define configuration validation and safe startup behavior for missing or invalid settings.
- Establish common error codes and backward-compatible API versioning.

### Acceptance criteria
- All external inputs are schema-validated at the server boundary.
- A policy decision is required before any registered tool can execute.
- Provider adapters return normalized success, timeout, rate-limit, authentication, malformed-response, and upstream-error outcomes.
- Logs contain correlation and decision metadata but redact credentials, tokens, message contents where not required, and sensitive notification text.
- Existing chat behavior remains available behind a compatibility facade and can be restored by disabling the feature flag.

### Tests and security gates
- Contract/schema tests, malformed-input tests, provider adapter matrix, timeout tests, and secret-redaction tests.
- Prompt-injection tests proving that untrusted conversation, retrieved content, and tool output cannot grant permissions.
- Authorization tests for missing identity, invalid session, expired session, and unsupported role.
- No tool execution path may bypass the policy interface.

## 5. Phase 2 — Read-only tool foundation

### Objectives
Introduce a small, typed tool system without enabling external side effects.

### Deliverables
- Build a server-owned tool registry with stable tool IDs, versions, JSON schemas, permission requirements, risk classes, timeout limits, and output limits.
- Start with read-only tools such as bounded notes/search retrieval, approved public information lookup, and read-only app status queries.
- Validate arguments against the registered schema and reject unknown fields where appropriate.
- Execute tools in a constrained server environment with network destination allowlists, request timeouts, response-size limits, concurrency limits, and cancellation.
- Return typed results with provenance and timestamps. Treat all returned text as untrusted data.
- Add per-tool feature flags and a kill switch.
- Keep model-generated code non-executable. No arbitrary shell, JavaScript, Python, filesystem, or unrestricted browser execution.

### Acceptance criteria
- The model can only request tools present in the registry.
- Unknown tools, invalid arguments, excessive output, disallowed destinations, and over-budget calls are rejected deterministically.
- Tool results include provenance and cannot modify policy, identity, or approval state.
- Disabling a tool prevents new calls without breaking unrelated chat functions.

### Tests and security gates
- Schema fuzzing, SSRF and redirect tests, timeout and cancellation tests, output-size tests, concurrency tests, and malicious tool-output tests.
- Verify that tool results cannot inject new instructions into the system policy or silently trigger another tool.

## 6. Phase 3 — Durable mission engine

### Objectives
Move beyond one-shot chat responses to recoverable, bounded multi-step work.

### Deliverables
- Select and document durable storage and queue technologies after evaluating deployment constraints, operational cost, backup, retention, and recovery.
- Implement persistent mission records and step records with explicit state transitions.
- Implement worker leases, checkpoints, idempotency keys, bounded retries, backoff, deadlines, cancellation, and recovery after process restart.
- Enforce mission-level and step-level limits for time, tokens, provider spend, tool calls, concurrency, and output size.
- Persist plan revisions and execution outcomes with a clear distinction between proposed, authorized, running, completed, failed, and cancelled work.
- Add a mission status API and a minimal UI surface that fits the existing design.
- Ensure retrying a step cannot duplicate an external side effect; side-effecting steps remain gated until Phase 4.

### Acceptance criteria
- A mission survives backend restart and resumes from a valid checkpoint.
- Duplicate worker delivery does not duplicate a step's committed result.
- Cancellation prevents not-yet-started work and propagates to active work where supported.
- Exhausted budgets and deadlines stop execution predictably.
- Users can inspect mission state and understand why it is waiting, failed, or complete.

### Tests and security gates
- Crash/restart tests at each state transition, duplicate-delivery tests, lease-expiry tests, idempotency tests, retry exhaustion, cancellation races, and budget-boundary tests.
- Verify that a model cannot edit persisted authorization or mission ownership fields.

## 7. Phase 4 — Approval center and side-effect tools

### Objectives
Introduce controlled actions only after the policy, registry, and durable mission foundations are proven.

### Priority 0: Android confirmation defect
Before enabling message sending or similar actions, fix the current affirmative-prefix parsing weakness. A phrase such as “yes, but change it” must never be interpreted as approval to send the existing draft. Confirmation must be an explicit, unambiguous action and must bind to the exact draft being approved.

### Deliverables
- Define an approval record containing actor/session, action ID, tool ID and version, canonical argument payload, payload hash, scope, creation time, expiry, and single-use status.
- Require a fresh approval for the exact immutable payload. Any edit, recipient change, content change, or material parameter change invalidates the prior approval.
- Use server-side one-time approval tokens or equivalent records; do not trust a client-provided boolean such as `approved: true`.
- Build a centralized approval center showing the action, target, exact content or parameters, consequences, and expiry.
- Unify web UI, Android UI, and voice approval semantics so they all approve the same canonical action payload.
- Add a clear cancel/revoke path and an auditable result.
- Introduce side-effect tools in a narrow order: user-confirmed message send, user-confirmed calendar/task changes, then other integrations only after separate risk review.
- Require re-authentication or stronger confirmation for high-impact actions where appropriate.

### Acceptance criteria
- No side effect executes without a valid, unexpired, single-use approval bound to the exact canonical payload.
- Replays, expired approvals, changed payloads, changed recipients, and approvals from a different actor/session are rejected.
- Voice confirmation cannot approve a modified or ambiguous draft.
- The system reads back the exact action and target before voice confirmation when privacy settings allow.
- Every attempted and completed side effect has an auditable outcome.

### Tests and security gates
- Negative tests for “yes, but…”, “yes change it”, partial matches, stale drafts, edited drafts, duplicate confirmation, expired approval, replay, and cross-session approval.
- Race tests for two workers attempting to consume one approval.
- End-to-end tests across Android voice, Android UI, and web approval center.
- Manual security review before enabling each new side-effect integration.

## 8. Phase 5 — Android reliability, privacy, and offline boundaries

### Objectives
Make the Android companion predictable under lifecycle changes and transparent about what runs locally versus remotely.

### Deliverables
- Fix and regression-test the confirmation parsing defect before enabling send workflows.
- Define a versioned, typed native command contract between WebView and Android. Validate origin, schema, arguments, permissions, and policy for every bridge call.
- Add expiry and stale-notification validation to pending reply state; define safe behavior after process death and service restart.
- Add per-app notification controls, lock-screen privacy options, pause/clear controls, and clear disclosure of notification access.
- Review every requested Android permission. Justify, narrow, or remove broad package visibility and battery-optimization exemption requests where not essential.
- Review foreground-service behavior, lifecycle cleanup, recognizer callbacks, TTS shutdown, and resource ownership.
- Test WebView navigation, bridge origin restrictions, deep links, network failure, API authentication, and server URL changes.
- Define offline capability honestly: local wake/listening, on-device speech recognition, local inference, and offline command execution are separate capabilities and must be tested independently.
- Add an explicit local-only mode and clear status indicators only if the relevant functionality is genuinely available offline.
- Establish signed private APK build, versioning, backup, and rollback procedures.

### Acceptance criteria
- No notification or reply is sent without exact-payload approval.
- Pending replies expire and cannot be sent after their source notification becomes stale or invalid.
- Process death and service restart do not silently replay a pending action.
- Users can disable notification access and per-app reading behavior without losing unrelated app functionality.
- Every offline claim is supported by airplane-mode tests on the target device.
- APK signing and update/rollback procedures are documented and reproducible.

### Tests and security gates
- Instrumentation tests and physical-device tests for supported Android versions.
- Process-kill, reboot, permission-revocation, notification-expiry, network-loss, duplicate-event, and foreground-service lifecycle tests.
- Privacy review of notification content handling and local retention.
- Verify release APK signature and checksum before private distribution.

## 9. Phase 6 — Specialist agents and productivity workflows

### Objectives
Add specialist reasoning roles without creating independent, uncontrolled execution paths.

### Deliverables
- Define specialist roles (for example, research, coding assistance, planning, personal organization, and creative production) as constrained planners over shared contracts.
- Keep one mission owner and one policy/approval boundary. Specialists may propose plans and structured outputs but cannot independently authorize tools.
- Add task decomposition, dependency graphs, bounded parallelism, conflict resolution, and synthesis.
- Establish model routing by task type, privacy tier, quality needs, latency, and cost budget.
- Add evaluation datasets for factuality, instruction hierarchy, tool selection, task completion, privacy leakage, and refusal behavior.
- Build initial workflows as explicit, inspectable templates rather than unconstrained autonomous agents.

### Acceptance criteria
- Every specialist action is attributable to a mission and traceable to the same policy and audit system.
- Parallel tasks respect shared budgets and cancellation.
- Conflicting outputs are surfaced or resolved through documented deterministic rules.
- Specialist agents cannot grant themselves additional tools or permissions.

### Tests and security gates
- Cross-agent prompt-injection tests, shared-budget tests, cancellation propagation, parallel race tests, and evaluation-set regression thresholds.
- Human review of new workflow templates before release.

## 10. Phase 7 — Advanced automation and ecosystem

### Objectives
Expand the platform only after the core execution and approval model is reliable.

### Candidate capabilities
- User-configured recurring and condition-based automations.
- Connector integrations with explicit scopes, revocation, and per-action approval rules.
- A capability/skill marketplace with publisher identity, versioning, permission manifests, review, and revocation.
- World Forge and creator workflows, including structured project assets and controlled generation pipelines.
- Character/persona systems that affect presentation and interaction style but never override policy, privacy, or authorization.
- Optional local model integrations and advanced offline workflows where device resources and model licenses permit.

### Acceptance criteria
- Every extension declares permissions, data access, network access, resource limits, and side effects.
- Users can inspect, disable, revoke, and remove an integration or automation.
- Marketplace content is treated as untrusted until reviewed and installed.
- New capabilities cannot bypass the central policy engine or approval center.

### Tests and security gates
- Extension isolation, permission escalation, malicious package, revocation, data export/deletion, and upgrade/downgrade tests.
- Separate threat model and release approval for each high-risk integration category.

## 11. Critical path and dependencies

1. **Phase 0 baseline** is required before implementation scope is finalized.
2. **Phase 1 contracts and policy** precede every new tool and mission execution path.
3. **Phase 2 read-only registry** validates the tool boundary before durable orchestration.
4. **Phase 3 durable missions** provide recovery, budgets, and cancellation before complex workflows.
5. **Phase 4 approval center** is mandatory before any new side-effecting integration.
6. **Phase 5 Android safety work** runs in parallel with Phases 1–4 where independent, but message-sending functionality remains blocked until the exact-payload approval contract is implemented and tested.
7. **Phase 6 specialist agents** depend on the shared mission, tool, policy, and audit foundations.
8. **Phase 7 ecosystem features** depend on extension isolation, permission manifests, revocation, and mature release operations.

## 12. Cross-cutting engineering requirements

### Security
- Threat-model each new capability before implementation.
- Apply least privilege and deny by default.
- Treat prompts, retrieved pages, files, notifications, provider responses, and tool outputs as untrusted.
- Keep credentials server-side or in platform-protected storage; never log secrets.
- Validate outbound network destinations and defend against SSRF, redirects, oversized responses, and timeouts.
- Separate identity, authorization, and user consent; one does not imply the others.

### Privacy and data lifecycle
- Define what is collected, where it is stored, who can access it, and how long it is retained.
- Minimize notification and conversation retention.
- Provide clear controls for pause, clear, export, and deletion where supported.
- Avoid sending personal content to external providers unless the selected privacy mode permits it and the user is informed.

### Reliability and operations
- Use structured logs, metrics, correlation IDs, and redaction.
- Define health checks, alert thresholds, backup/restore, and incident response.
- Bound every external call and background task.
- Maintain feature flags and a kill switch for new execution paths.

### Quality
- Require unit, integration, contract, security, and relevant end-to-end tests.
- Use small pull requests with reviewable changes and explicit acceptance criteria.
- Test migration and rollback, not only the forward path.
- Maintain compatibility until the replacement path has demonstrated stability.

## 13. Rollout and rollback strategy

For each phase:
1. Implement behind a disabled-by-default feature flag.
2. Add tests and documentation in the same pull request.
3. Run CI and targeted security checks.
4. Test in a non-production environment with synthetic or minimized data.
5. Enable for a narrow private test cohort.
6. Monitor errors, latency, resource usage, and policy denials.
7. Expand only after acceptance criteria are met.

Rollback must disable the feature flag, stop new mission/tool work, safely cancel or drain active work, and preserve audit records. Database migrations must be backward-compatible or have a documented restore procedure. Never roll back by silently replaying side effects.

## 14. Release gates

A capability is not release-ready until all applicable gates pass:

- Functional acceptance criteria are met.
- Security and privacy review is complete.
- Unit and integration tests pass.
- End-to-end tests cover the real user path.
- Android capabilities are validated on physical devices where applicable.
- Observability and kill switches are operational.
- Backup, recovery, and rollback are documented.
- User-facing permissions and consent are understandable.
- No unresolved critical or high-severity defect affects the capability.

## 15. Decisions required before implementation

These decisions affect architecture and should be recorded explicitly rather than guessed:

1. **Identity — recommended initial decision:** Build and operate Veronica as a single-user, private system for the first release. Keep identity and ownership boundaries explicit in the contracts so a future multi-user edition remains possible, but do not implement multi-tenant accounts, roles, or administration until there is a concrete need. This avoids adding unnecessary account and authorization complexity to the private build. Treat this as the working planning decision; revisit it before Phase 1 implementation if the product goal changes.
2. **Execution location — working decision: hybrid.** Use the private server/cloud path for provider-backed reasoning and long-running missions; use the Android companion for device-native functions such as notifications, speech interaction, and explicitly authorized phone actions; use on-device models only when installed, supported by the device, and explicitly selected for suitable tasks. Keep a clearly defined offline mode for capabilities that have actually been implemented and verified without network access. Do not imply that cloud reasoning, provider APIs, or server-backed missions work offline. Sensitive actions remain subject to the central policy and exact-payload approval rules regardless of where execution occurs. Keep execution location visible in capability status and user-facing disclosures.
3. **Durable infrastructure — working preference: PostgreSQL plus a background job queue.** Use PostgreSQL as the durable source of truth for users/sessions (within the single-user model), missions, mission steps, approval records, idempotency keys, and audit metadata. Use a background worker/queue for long-running mission execution, with leases, bounded retries, cancellation, and checkpointing. Select the concrete hosting and queue implementation only after validating compatibility with the chosen deployment platform, operating cost, backup/restore, operational burden, and queue delivery semantics. Do not treat an in-memory queue or process-local state as durable. Keep queue messages as dispatch signals; authoritative mission state remains in PostgreSQL. This is the preferred architecture, not a vendor or hosting commitment.
4. **Provider privacy — working decision: tiered privacy model.** (a) **Ordinary tasks:** cloud providers may be used under the configured provider policy and disclosed data handling. (b) **Sensitive tasks:** prefer on-device/local processing; send to a cloud provider only after clear, task-specific user permission. (c) **Private/local-only tasks:** do not transmit task content to external providers; if a required local capability is unavailable, explain the limitation rather than silently falling back to cloud. Provider routing must respect the selected privacy tier at every retry and fallback, not just the first provider choice. Keep provider credentials server-side or in platform-protected Android storage; never expose them to ordinary browser storage, model prompts, logs, or tool outputs. Show the active privacy tier and execution location to the user. This is the working privacy policy and must be enforced by deterministic server-side policy, not by model instructions alone.
5. **Retention — working defaults, subject to privacy/legal review:** Conversation history is user-configurable and deletable. Mission history is retained until the user deletes it, with a clear per-mission and bulk deletion path. Keep audit records to minimal security/operational metadata for 90 days by default; do not retain message bodies or secrets in audit logs. Notification-derived content is transient and expires within 24 hours by default; provide immediate clear controls and avoid durable storage unless a feature explicitly requires it. Backups and deletion propagation must be documented so deletion is not falsely presented as immediate from every backup. Review these periods against applicable law and actual operational needs before production.
6. **Integrations — working decision: minimal, opt-in, staged.** Ship the first useful release with no broad connector access enabled by default. Add only integrations required by a clearly defined user workflow, one at a time, with least-privilege scopes, visible connection status, revocation, and per-action approval rules. Do not request mailbox, drive, calendar, contacts, or messaging access merely because a connector is available.
7. **Android support — working baseline:** Retain the currently inspected app's declared minimum SDK (API 26) as a provisional compatibility floor, but do not promise support based on the manifest alone. Validate the actual target device first, then maintain a documented physical-device matrix covering Android version, OEM behavior, battery restrictions, notification access, speech recognition, and WebView version. Revisit the minimum SDK only with compatibility evidence.
8. **Offline target — working decision: capability-by-capability, no blanket offline claim.** Prioritize offline access to local settings, locally stored notes/history, basic native commands that do not require network services, and on-device speech/AI only after an appropriate model and recognizer are installed and tested. Cloud reasoning, provider APIs, remote mission workers, and cloud connectors are unavailable offline. The UI must clearly indicate offline availability and must not silently switch a private/local-only task to cloud. Publish only capabilities that pass airplane-mode tests on the supported device matrix.
9. **Private distribution — working decision: privately signed APK.** Keep distribution private. Use a dedicated release signing key stored outside the repository and CI logs, with restricted access and a secure backup/recovery procedure. Never commit keystores, passwords, or signing secrets. Document versioning, APK checksum verification, update compatibility, and rollback. Do not publish or distribute a release until signing, update, and device acceptance checks pass.

## 16. Definition of done for Veronica OS Ultimate Edition

The platform is ready to be called complete only when:

- The existing experience remains intact and the new architecture is incrementally integrated.
- Identity, policy, tool execution, mission state, and approval are separate, testable concerns.
- All side effects require explicit, exact-payload, scoped, expiring, single-use authorization.
- Missions are durable, bounded, cancellable, and recoverable.
- Specialist agents operate through the same controlled execution boundary.
- Android commands and notification workflows are lifecycle-safe and privacy-configurable.
- Offline claims are precisely defined and physically tested.
- Logs and telemetry support debugging without exposing secrets or unnecessary personal content.
- Backup, restore, private distribution, and rollback are repeatable.
- Security, privacy, functional, and device acceptance gates pass with recorded evidence.

---

**Implementation authorization boundary:** This roadmap records the user's agreement to continue planning. It does not authorize code changes, production deployment, secret changes, account actions, or APK distribution. Those require a separate explicit instruction after the relevant phase scope and acceptance criteria are reviewed.
