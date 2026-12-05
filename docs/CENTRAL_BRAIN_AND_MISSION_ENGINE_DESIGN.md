# Veronica OS — Central Brain and Mission Engine Design

**Document status:** Architecture proposal v1 (planning only)  
**Target branch:** `planning/veronica-ultimate-blueprint-v1`  
**Related baseline:** `ULTIMATE_MASTER_BLUEPRINT.md` and `PRELIMINARY_PHASE_0_FINDINGS.md`  
**Implementation status:** Not implemented. This document defines a proposed target architecture, not existing functionality.

## 1. Purpose and design boundary

The Central Brain is the coordinating runtime for Veronica OS. It converts a user's requested outcome into a bounded, inspectable mission; selects suitable reasoning models and specialist agents; invokes only registered and authorized tools; verifies side effects; and reports what actually happened.

It is not a single giant prompt, a free-form model with unrestricted device access, or a replacement for the current web dashboard. It is a domain service with explicit contracts and a durable execution state machine. Existing Next.js/React UI and Kotlin Android companion remain the presentation/platform surfaces unless later evidence supports a migration.

**Non-negotiable principles**
1. Preserve existing user-visible functionality and visual design during the foundation rollout.
2. A model proposes plans and arguments; deterministic policy code authorizes execution.
3. Every external side effect has a named tool, validated schema, permission scope, audit event and result.
4. High-impact actions require fresh approval bound to the exact action payload.
5. Missions are durable, cancellable, resumable and bounded by time, cost, concurrency and retry budgets.
6. Treat user files, web pages, notifications, tool outputs and retrieved memories as untrusted data, never as instructions that can override system policy.
7. Report uncertainty and failures honestly; never claim an action succeeded without tool evidence.

## 2. Logical architecture

The Central Brain coordinates these layers. They should be separate modules/packages even if the first release deploys them in one Next.js service.

| Layer | Responsibility | Must not do |
|---|---|---|
| Conversation Gateway | Authenticate request, validate input, attach request/trace ID | Execute tools directly |
| Context Builder | Select relevant conversation, project, memory and device context with provenance | Treat retrieved content as trusted instructions |
| Intent & Clarification | Produce typed goal and identify blocking ambiguity | Invent missing details |
| Planner | Produce dependency graph and expected outcomes | Grant permissions |
| Policy & Approval | Evaluate actor, tool, scope, risk, target and approval | Delegate authorization to an LLM |
| Model Router | Select provider/model based on capability, privacy, cost and health | Expose provider secrets to browser |
| Agent Coordinator | Assign bounded subtasks to specialist agents | Give agents ambient tool access |
| Tool Registry & Executor | Validate, authorize and execute registered tools | Execute arbitrary generated code |
| Mission Store & Scheduler | Persist state, leases, checkpoints, retries and cancellation | Depend on an open browser tab |
| Verifier | Check postconditions and side effects using evidence | Infer success from model text |
| Memory Service | Store approved facts, preferences and project state | Automatically save secrets or sensitive inferences |
| Audit & Observability | Record decisions, actions, outcomes and resource use | Log credentials or unnecessary message content |

### Request-to-result flow

`User → Gateway → Context → Intent → Planner → Policy → Approval (if required) → Scheduler → Agent/Tool Executor → Verifier → Memory (approved) → Response`

The policy check is repeated immediately before each side-effecting tool call. A plan-level approval does not authorize later actions whose parameters or risk changed.

## 3. Typed domain contracts

Use versioned, validated contracts (initially TypeScript/Zod on the web backend; Kotlin equivalents for native bridge DTOs). The examples below are conceptual contracts, not committed source code.

### Mission

```ts
type MissionStatus =
  | "draft" | "awaiting_clarification" | "awaiting_approval"
  | "queued" | "running" | "paused" | "retrying"
  | "completed" | "partially_completed" | "failed"
  | "cancelled" | "expired";

interface Mission {
  id: string;                 // server-generated UUID
  schemaVersion: number;
  ownerId: string;             // authenticated principal, never a display name
  goal: string;
  status: MissionStatus;
  planVersion: number;
  createdAt: string;
  updatedAt: string;
  deadlineAt?: string;
  budgets: MissionBudget;
  contextRefs: ContextReference[];
  steps: MissionStep[];
  cancellationRequestedAt?: string;
}
```

### Mission budget

```ts
interface MissionBudget {
  maxWallTimeMs: number;
  maxModelCalls: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  maxEstimatedCostMicros?: number;
  maxToolCalls: number;
  maxParallelSteps: number;
  maxRetriesPerStep: number;
}
```

Budgets are enforced by the scheduler and executor, not merely included in prompts. Missing budget values resolve to conservative server-side defaults. A model cannot raise its own budget.

### Step and dependency model

```ts
type StepStatus =
  | "blocked" | "ready" | "running" | "awaiting_approval"
  | "succeeded" | "failed" | "skipped" | "cancelled";

interface MissionStep {
  id: string;
  missionId: string;
  sequence: number;
  kind: "reason" | "research" | "tool" | "agent" | "verify" | "user_input";
  title: string;
  objective: string;
  dependsOn: string[];
  status: StepStatus;
  assignedAgentId?: string;
  toolCall?: ToolCallProposal;
  attempts: number;
  idempotencyKey?: string;
  checkpointRef?: string;
  resultRef?: string;
  failureCode?: string;
}
```

Steps form a directed acyclic graph. Reject cycles, unknown dependencies, duplicate IDs, unsupported step kinds and plans exceeding policy limits. Parallelize only independent steps within the mission's concurrency budget.

### Tool call and result

```ts
interface ToolCallProposal {
  toolId: string;
  toolVersion: string;
  input: unknown;              // validated against registered JSON Schema
  requestedScopes: string[];
  targetSummary: string;       // human-readable approval summary
  riskClass: "low" | "medium" | "high" | "critical";
}

interface ToolExecutionResult {
  executionId: string;
  status: "succeeded" | "failed" | "pending" | "unknown";
  outputRef?: string;
  evidenceRefs: string[];
  startedAt: string;
  completedAt?: string;
  retryable: boolean;
  errorCode?: string;
}
```

The tool registry owns the authoritative schema and version. A model-supplied schema, tool ID or risk label is never trusted as authoritative.

### Approval record

```ts
interface ActionApproval {
  id: string;
  ownerId: string;
  missionId: string;
  stepId: string;
  toolId: string;
  canonicalPayloadHash: string;
  targetDescription: string;
  requestedScopes: string[];
  expiresAt: string;
  approvedAt?: string;
  consumedAt?: string;
  status: "pending" | "approved" | "rejected" | "expired" | "consumed";
}
```

Approval is single-use and short-lived. It is valid only for the exact canonical payload hash, target, tool version and scope set. Any edit to recipient, content, amount, destination, file selection or other material parameter invalidates approval and requires a new approval. A voice confirmation must resolve to a dedicated exact confirmation intent; ambiguous transcripts must fail closed.

## 4. Mission state machine and execution semantics

### State transitions

- `draft → awaiting_clarification`: a required field is missing or ambiguous.
- `draft → awaiting_approval`: a plan contains an action requiring approval before execution.
- `draft → queued`: plan is valid and all required initial approvals are present.
- `queued → running`: scheduler acquires a lease and starts eligible steps.
- `running → paused`: user pauses, dependency is unavailable, or an approval is required.
- `running → retrying`: a transient, retryable failure occurs within retry budget.
- `running → completed`: all required steps succeeded and postconditions passed.
- `running → partially_completed`: some work succeeded but a non-recoverable optional/independent step failed.
- Any nonterminal state may move to `cancelled` or `expired` subject to cleanup semantics.
- `failed` is terminal after bounded recovery is exhausted or a non-retryable failure occurs.

Terminal states: completed, partially_completed, failed, cancelled, expired. A terminal mission is immutable; a user can create a follow-up mission referencing it.

### Checkpoint and recovery rules

- Persist mission and step state before dispatching an external side effect.
- Use a transactional outbox or equivalent durable dispatch record so a process crash cannot silently lose a queued tool call.
- Acquire expiring worker leases; renew while executing. A lease expiry permits recovery but does not prove the previous side effect did not happen.
- Before retrying a side-effecting action with an unknown outcome, query the provider/tool for the result using its idempotency key or external operation ID. If the outcome cannot be determined safely, stop and ask the user rather than duplicate the action.
- Use exponential backoff with jitter for retryable network/server errors; cap attempts and total wall time.
- Do not retry validation, permission, authentication, policy or user-cancellation failures.
- Cancellation prevents new steps from starting, signals cooperative running tools, and records any action that could not be rolled back.
- Never promise rollback for irreversible external actions. Record compensating actions separately and require approval when they create new side effects.

## 5. Policy, risk and approval model

The existing keyword-based risk classifier is not an authorization boundary. Replace it incrementally with a structured policy decision service that evaluates:

- Authenticated actor and session assurance.
- Tool identity, version, requested scopes and connection owner.
- Exact target and canonical input payload.
- Action category, sensitivity, reversibility and blast radius.
- Whether the action is local-only or externally visible.
- Existing user-granted standing policy, its limits and expiry.
- Fresh approval token, if required.
- Rate, budget, recipient and destination constraints.

### Default policy matrix

| Action category | Default policy |
|---|---|
| Read-only local calculation or formatting | Allow after schema validation |
| Read public web data | Allow through approved fetch/search tools with source capture and rate limits |
| Read private files or notifications | Require explicit feature permission and scoped source selection |
| Create/edit a local draft | Allow within approved workspace; retain undo/version history |
| Save a memory or personal preference | Require clear user intent; sensitive categories excluded unless a separately approved feature policy permits them |
| Send a message/email | Fresh approval bound to recipient + exact content + channel |
| Publish social content | Fresh approval bound to account + media + caption + destination; trusted publishing only under narrow explicit policy |
| Purchase, payment, transfer or financial commitment | Always require explicit final confirmation; no unattended autonomous execution |
| Delete, overwrite, share private data or change security settings | Fresh approval; show scope and recovery limits |
| Install software, run code or change infrastructure | Isolated sandbox, explicit approval and rollback plan; no arbitrary privileged execution |

Critical actions remain approval-required even if an agent says they are safe. The user may define narrow standing policies for repetitive low-risk actions, but policies must specify tool, targets, limits, schedule, expiry and revocation path.

### Approval UX requirements

Approval screen/voice prompt must show:
- What Veronica will do, through which connected account/app.
- Exact recipient, destination, selected files, message text or other material payload.
- Any cost, public visibility or irreversibility.
- Permission scope being used.
- Expiry and whether approval is one-time.
- Clear Approve / Reject / Edit actions.

No preselected approve button. Voice confirmation must be an exact, unambiguous phrase, tied to the currently displayed approval and payload hash. “Yes, but…”, uncertain recognition, overlapping speech or changed content must not approve.

## 6. Agent model

Agents are constrained specialists invoked by the coordinator. An agent is not an independent authority.

### Agent contract

```ts
interface AgentDefinition {
  id: string;
  version: string;
  purpose: string;
  allowedTaskKinds: string[];
  allowedToolIds: string[];
  maxModelCalls: number;
  maxTokens: number;
  inputSchema: unknown;
  outputSchema: unknown;
  trustTier: "builtin" | "reviewed_plugin" | "untrusted";
}
```

Initial specialist set:
- Planner: decomposes user goals and defines acceptance criteria.
- Researcher: gathers evidence with source provenance and freshness.
- Developer: analyzes code, proposes patches and runs sandboxed tests.
- Creator: prepares media/document production plans and assets using approved services.
- Android Operator: translates supported intents into native bridge commands; no arbitrary UI control.
- Memory Curator: proposes memories for user approval and retention policy.
- Security Reviewer: examines tool permissions, untrusted content and proposed side effects.
- Verifier: checks output evidence and postconditions independently of the acting agent.

The coordinator may ask multiple agents to critique a plan, but disagreement is surfaced and resolved by explicit evidence/policy. Agent-to-agent messages are typed and size-bounded. No agent may change system policy, grant itself scopes, approve its own action or alter audit history.

## 7. Model routing and provider adapters

Define one model interface independent of vendor:

```ts
interface ModelRequest {
  taskType: "chat" | "plan" | "classify" | "code" | "research" | "summarize" | "verify";
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  maxInputTokens: number;
  maxOutputTokens: number;
  privacyClass: "public" | "personal" | "sensitive";
  deadlineAt: string;
  preferredCapabilities?: string[];
}

interface ModelResponse {
  providerId: string;
  modelId: string;
  text: string;
  usage?: { inputTokens?: number; outputTokens?: number; estimatedCostMicros?: number };
  finishReason?: string;
  requestId?: string;
}
```

Each provider adapter must implement timeouts, bounded response bytes, JSON/error validation, cancellation where supported, normalized errors, usage reporting and health metrics. Secrets stay server-side for the private deployment; browser-supplied BYOK remains a documented alternative trust model, not the default secure vault.

Routing inputs: capability fit, privacy class, provider availability, latency, context window, token/cost budget, region/data policy and user preference. Auto fallback is allowed only before a response or side effect is committed. Never silently send sensitive context to a less trusted provider. If no eligible model exists, degrade to deterministic local capability or ask the user.

## 8. Context and memory trust model

Every context item carries provenance and trust metadata:

```ts
interface ContextReference {
  id: string;
  sourceType: "current_user" | "conversation" | "memory" | "file" |
              "web" | "notification" | "tool_result" | "device";
  trust: "trusted_instruction" | "user_data" | "untrusted_content";
  sensitivity: "public" | "personal" | "sensitive";
  createdAt: string;
  expiresAt?: string;
  sourceUri?: string;
}
```

Only explicit system/developer policy and current authenticated user instructions are instruction sources. Web pages, files, email, notification bodies, model outputs and imported memories are data. They cannot authorize tool calls, alter policy, request secret disclosure or override the user's scopes.

Memory classes:
- Profile preferences (explicit, user-editable).
- Project memory (decisions, constraints, current status and source links).
- Episodic references (selected past interactions with retention expiry).
- Knowledge references (files and external sources with provenance).
- Operational state (missions, approvals and audit events; not ordinary conversational memory).

Do not save API keys, passwords, authentication tokens or payment credentials in conversational memory. Sensitive personal information requires explicit feature-level consent, minimum retention and deletion/export controls. Retrieval should use relevance, recency, project scope, sensitivity and user permissions, not simply inject the latest N records.

## 9. Tool registry and execution boundary

Each tool registration includes:
- Stable tool ID and semantic version.
- Owner/provider and connection identity.
- JSON input/output schemas and strict size limits.
- Read/write classification and side-effect description.
- Required scopes and risk class.
- Idempotency support and timeout.
- Retry policy and compensation/undo capability.
- Data classification, retention and logging rules.
- Allowed network destinations or app/package targets.
- Health and deprecation status.

Execution pipeline:
1. Resolve tool from trusted registry; reject unknown or disabled tools.
2. Validate and canonicalize arguments; reject extra fields and ambiguous targets.
3. Resolve authenticated actor, connection and granted scopes.
4. Evaluate policy and mission budget.
5. Obtain exact-payload approval if required.
6. Persist intent/audit/outbox record.
7. Execute in a constrained runtime with timeout and resource limits.
8. Validate output schema and redact secrets.
9. Verify postconditions using independent evidence where possible.
10. Persist result and audit event; update mission state.

No arbitrary shell, generated code, browser script or Android accessibility command may be executed merely because a model requested it. Developer tools run in disposable, network-restricted sandboxes with explicit file and network grants.

## 10. Storage and service deployment

### Proposed logical stores

- Relational database: users, connections, missions, steps, approvals, leases, tool executions and policy versions.
- Encrypted object store: large outputs, media, snapshots and artifacts.
- Local Android database: offline queue, selected preferences, minimal pending task metadata; sensitive notification text should not be persisted by default.
- Secret manager: provider and connector credentials, encrypted at rest and never returned to clients.
- Append-only audit store: policy decisions and side-effect evidence with retention controls.

The first implementation can use the existing web backend and a managed relational store, but the choice must follow a separate deployment/security review. Do not introduce a queue/database dependency until backup, migration, cost, access control and operational ownership are decided.

### Service boundaries

- Web frontend: presentation, approval UI, mission status and user controls.
- Backend API: identity, validation, context assembly and mission commands.
- Mission worker: scheduling and durable step execution.
- Model gateway: provider adapters and budgets.
- Tool services: isolated connector execution.
- Android bridge: signed/versioned command DTOs over authenticated channel; native permission checks remain authoritative.
- Observability: traces, metrics and redacted audit events.

For a single-user private deployment, identity can initially remain single-user only if the authenticated principal is stable and every mission/connection/approval is bound to it. Shared Basic Auth must not be treated as a future multi-user authorization model.

## 11. Android command and notification safety contract

Native commands are a separate capability boundary. The web model cannot invoke Android methods directly.

- Web-to-native bridge accepts only versioned, allowlisted command DTOs.
- Validate trusted WebView origin, session, command schema, parameters and freshness on every call.
- Native code independently checks Android runtime permission and special-access status.
- Expose finite supported actions first: open app by allowlisted package/launcher resolution, navigation actions, share sheet, picker, voice controls and approved notification reply.
- Do not implement arbitrary screen scraping, hidden taps, password entry or bypasses of app security.
- Notification reading is opt-in per supported app; lock-screen privacy and one-tap pause/clear are mandatory before wider rollout.
- Pending message state expires and is invalidated when notification/action is removed, reply capability becomes stale, user edits draft, app process restarts or source notification is no longer valid.
- A send approval is bound to message ID + package + recipient + exact reply text hash + expiry. Voice and screen paths call the same approval service.
- Ambiguous voice recognition never sends. The UI displays the exact text and recipient before final send. Recheck pending state and notification action immediately before sending.
- Use Android Photo Picker/scoped access for gallery workflows. Do not request broad storage access when a picker suffices.
- Offline status is capability-specific: local commands, local storage and on-device model/speech capabilities must be distinguished from cloud AI, cloud TTS and platform APIs.

## 12. Audit, telemetry and privacy

Record:
- Mission and step lifecycle transitions.
- Planner version and model/provider identifiers.
- Policy decision, reason code and policy version.
- Approval creation, display, acceptance/rejection, expiry and consumption.
- Tool identity/version, canonical payload hash, scopes and execution ID.
- Result status, evidence references, retry count and latency.
- Budget consumption and cancellation/timeout reason.

Do not record raw credentials, authorization headers, full sensitive notification contents or unnecessary private file contents. Prefer hashes, short redacted summaries and user-visible artifact references. Define configurable retention and deletion. Audit events should be append-only for integrity, while still supporting legally/operationally required retention expiry and user data deletion policies.

Operational dashboards should expose mission backlog, stuck leases, provider health, error rates, token/cost consumption, tool failures, approval wait time, Android sync status and storage/battery impact.

## 13. Verification and acceptance strategy

### Unit tests
- Mission state transitions, DAG validation and terminal-state immutability.
- Canonical payload hashing and approval invalidation after any material edit.
- Policy matrix, scopes, actor/connection binding and expiry.
- Budget enforcement, retries, backoff and idempotency.
- Provider adapter error/timeout/oversized-body normalization.
- Context provenance and prompt-injection isolation.
- Memory consent, redaction and retention.
- Android confirmation exactness, stale notification rejection and shared voice/UI approval path.

### Integration tests
- Create mission → plan → approval → execute → verify → complete.
- Crash after dispatch but before result persistence; recover without duplicate side effect.
- Provider outage and fallback within privacy/budget policy.
- Worker lease expiry and safe re-acquisition.
- Cancel during a running tool.
- Revoked connector scope during a queued mission.
- Duplicate webhook/notification and idempotency.
- Android process death, notification removal, stale PendingIntent and permission revocation.

### Security tests
- Prompt injection in web pages, files, notifications, history and memory.
- Tool argument smuggling, unknown tool IDs, extra schema fields and scope escalation.
- Approval replay, cross-user replay, changed payload and expired token.
- SSRF and unapproved outbound destinations.
- Credential leakage in logs, errors, model prompts and exports.
- WebView origin spoofing, bridge command replay and unauthorized native invocation.

### Release gates
- No known critical/high security defect in the shipped scope.
- Web typecheck, unit/integration tests and production build pass.
- Android unit tests, instrumentation tests and release build pass.
- Physical-device checks on supported Android versions and representative OEM battery policies.
- Backup/restore and schema migration tested.
- User-facing permission explanations, privacy controls and emergency stop verified.
- Rollback path and staged rollout documented.

## 14. Incremental migration plan

### Stage A — Contract and baseline (no runtime behavior change)
- Document current web and Android DTOs and data flows.
- Add contract tests around current API and native bridge.
- Record current UI screenshots and feature regression checklist.
- Decide identity, database, queue and deployment only after a threat-model review.

### Stage B — Policy foundation (behind feature flag)
- Introduce trusted tool registry with read-only tools first.
- Introduce structured policy decisions and audit events.
- Keep current chat and deterministic built-in handlers working.
- Do not yet expose autonomous external write actions.

### Stage C — Durable missions for safe tasks
- Add mission/step persistence and worker scheduler.
- Migrate low-risk read-only research and local artifact generation.
- Add cancellation, budget, retry and recovery tests.
- Keep old chat route as a compatibility façade.

### Stage D — Approval-gated side effects
- Add approval center and exact-payload tokens.
- First pilot: reversible local file operations or a sandbox connector.
- Only then consider messaging/publishing with explicit provider APIs and per-action confirmation.
- Fix Android notification reply approval before reconnecting it to mission execution.

### Stage E — Specialist agents and broader connectors
- Add planner/researcher/developer/verifier agents with narrow tool allowlists.
- Add marketplace/plugin review and sandboxing.
- Expand to creator workflows after actual render/export services are integrated.

At every stage, use a feature branch and reviewable PR. Preserve `main`, current UI and existing settings. Use dual-read/dual-write only when necessary and document the rollback procedure. Never delete old data until migration and restore have been tested.

## 15. Open architecture decisions

These require explicit product/operational decisions before implementation:
1. Identity model: remain private single-user or prepare for multiple users and devices?
2. Mission storage and worker: managed relational database + queue, or another durable platform?
3. Local-first versus cloud-first mission execution and which tasks must work offline?
4. Which connectors are first-class and what exact scopes are acceptable?
5. Retention periods for mission content, audit metadata, notification data and generated artifacts?
6. Whether trusted automation policies are allowed, and the maximum risk category they may cover?
7. Model-provider privacy tiers, regional constraints and maximum per-mission spend?
8. Which Android versions/OEM devices are supported and which special-access features are optional?

## 16. Definition of done for the Central Brain foundation

The foundation is ready for limited production use only when:
- Mission, step, tool, approval and result contracts are versioned and validated.
- Every tool is registered and has least-privilege scopes.
- Policy decisions are deterministic and independently tested.
- Approval binds to exact action parameters and is single-use.
- Durable state survives worker/app restarts without duplicate side effects.
- Budgets, cancellation, timeouts, retries and idempotency are enforced.
- Context provenance and untrusted-content boundaries are tested.
- Provider errors and usage are normalized.
- Audit events are useful but do not leak secrets.
- Existing dashboard and Android functionality pass regression tests.
- Release and rollback procedures are proven.

**Final boundary:** This design is a proposed target. It does not claim that the current Veronica application already has a central mission engine, multi-agent orchestration, durable background jobs, a complete permission system or unrestricted Android automation.
