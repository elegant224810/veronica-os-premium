import assert from "node:assert/strict";
import test from "node:test";
import { enforceRateLimit, validateSameOrigin } from "../src/lib/api-guard";
import {
  VERONICA_PERSONALITY_PRESETS,
  VERONICA_THEMES,
} from "../src/lib/contracts";
import { DEFAULT_SETTINGS } from "../src/lib/default-data";
import { evaluateMathExpression, extractMathCandidate } from "../src/lib/math-eval";
import { classifyActionRisk } from "../src/lib/risk-engine";
import {
  containsSensitiveSecret,
  redactSecretsFromSettings,
  sanitizeSettings,
  sanitizeVaultImport,
  scrubSecretsFromError,
} from "../src/lib/security";
import {
  buildCodingSnippet,
  buildWowMapBlueprint,
  computeBgmiSensitivity,
} from "../src/lib/skills-tools";
import { runVeronicaBrain } from "../src/lib/veronica-engine";

test("safe math evaluator handles arithmetic and rejects code injection", () => {
  assert.equal(evaluateMathExpression("(1250 * 0.18) + sqrt(144)"), 237);
  assert.equal(evaluateMathExpression("2^10"), 1024);
  assert.equal(evaluateMathExpression("10 / 0"), null);
  assert.equal(evaluateMathExpression("process.exit(1)"), null);
  assert.ok(extractMathCandidate("Solve 45 * 3 + 10?"));
});

test("security helpers block secrets, redact backup keys, and scrub error strings", () => {
  assert.equal(containsSensitiveSecret("AIzaSyFakeKey1234567890ABCDEFG").sensitive, true);
  assert.equal(containsSensitiveSecret("AQ.Ab8FakeGeminiKey1234567890ABCDE").sensitive, true);
  assert.equal(containsSensitiveSecret("gsk_fakegroqkey1234567890").sensitive, true);
  assert.equal(containsSensitiveSecret("sk-or-v1-fakeopenrouterkey123456").sensitive, true);
  assert.equal(containsSensitiveSecret("Remember purple theme").sensitive, false);

  const scrubbed = scrubSecretsFromError(
    "Failed https://example.com?key=AIzaSySecret1234567890ABC with AQ.Ab8SecretGeminiKey123456 and gsk_1234567890abcdef"
  );
  assert.equal(scrubbed.includes("AIzaSySecret"), false);
  assert.equal(scrubbed.includes("AQ.Ab8Secret"), false);
  assert.equal(scrubbed.includes("gsk_123456"), false);

  const redacted = redactSecretsFromSettings({
    ...DEFAULT_SETTINGS,
    geminiKey: "secret-gem",
    openaiKey: "secret-oai",
    groqKey: "secret-groq",
  });
  assert.equal(redacted.geminiKey, "");
  assert.equal(redacted.openaiKey, "");
  assert.equal(redacted.groqKey, "");

  const sanitized = sanitizeSettings({
    userName: "JOY",
    theme: "bad-theme",
    provider: "invalid-provider",
    voicePitch: 99,
  });
  assert.equal(sanitized.theme, DEFAULT_SETTINGS.theme);
  assert.equal(sanitized.provider, DEFAULT_SETTINGS.provider);
  assert.equal(sanitized.voicePitch, 2);
  assert.equal(sanitizeSettings({ voiceLanguage: "hi-IN" }).voiceLanguage, "hi-IN");
  assert.equal(sanitizeSettings({ voiceLanguage: "unsupported" }).voiceLanguage, "en-US");
  assert.equal(sanitizeSettings({ emotionalMemoryEnabled: true, emotionalComfortStyle: "solutions", emotionalTone: "balanced" }).emotionalMemoryEnabled, true);
  assert.equal(sanitizeSettings({ emotionalMemoryEnabled: true, emotionalComfortStyle: "invalid", emotionalTone: "invalid" }).emotionalComfortStyle, "listen");
  assert.equal(sanitizeSettings({ emotionalMemoryEnabled: true, emotionalComfortStyle: "invalid", emotionalTone: "invalid" }).emotionalTone, "gentle");
  assert.equal(DEFAULT_SETTINGS.emotionalMemoryEnabled, false);

  const vault = sanitizeVaultImport({
    memory: [
      { id: "1", bucket: "notes", title: "Safe", content: "Note", tags: [] },
      { id: "2", bucket: "notes", title: "Leak", content: "gsk_1234567890abcdef12", tags: [] },
      null,
    ],
  });
  assert.equal(vault.memory?.length, 1);
  assert.equal(vault.memory?.[0]?.title, "Safe");
  assert.throws(() => sanitizeVaultImport({ bogus: true }));
});

test("BGMI WOW Map Lab and Coding Assist generators produce structured artifacts", () => {
  const map = buildWowMapBlueprint({ theme: "Amethyst Sky Temple" });
  assert.equal(map.kind, "wow_map");
  assert.match(map.body, /ARENA LAYOUT/);

  const code = buildCodingSnippet("Discord helper", "bot");
  assert.equal(code.kind, "code");
  assert.equal(code.language, "python");
  assert.match(code.title, /Bot/i);

  const sens = computeBgmiSensitivity("flagship", true);
  assert.ok(sens.tppNoScope > 0 && sens.gyroRedDot > 0);
});

test("Veronica built-in core enforces secret guards and intent precedence", async () => {
  const saved = await runVeronicaBrain({
    message: "Veronica, remember I love purple anime themes",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.equal(saved.stateMutations.memoryAdds?.length, 1);

  const blocked = await runVeronicaBrain({
    message: "Set reminder: password=supersecret",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.equal(blocked.stateMutations.memoryAdds, undefined);
  assert.match(blocked.reply, /blocked/i);

  // Coding request mentioning BGMI must route to coding, not WOW map
  const bgmiCode = await runVeronicaBrain({
    message: "Write a python script to track BGMI stats",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.equal(bgmiCode.artifacts[0]?.kind, "code");

  const wow = await runVeronicaBrain({
    message: "Create a BGMI WOW map idea.",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.equal(wow.artifacts[0]?.kind, "wow_map");

  const missingNotice = await runVeronicaBrain({
    message: "Hello",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "groq", webSearchEnabled: false },
  });
  assert.match(missingNotice.notice || "", /No API key found for GROQ/i);

  const plan = await runVeronicaBrain({
    message: "Plan my day",
    history: [],
    memory: [
      {
        id: "m1",
        bucket: "reminders",
        title: "Playtest map",
        content: "4v4 check",
        tags: [],
        createdAt: "2026-12-04T00:00:00Z",
        updatedAt: "2026-12-04T00:00:00Z",
      },
    ],
    quests: [
      {
        id: "q1",
        title: "Ship Veronica v2",
        category: "coding",
        xp: 100,
        completed: false,
        createdAt: "2026-12-04T00:00:00Z",
      },
    ],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.match(plan.reply, /Daily Battle Plan for JOY/);
  assert.match(plan.reply, /Ship Veronica v2/);

  const tsCode = await runVeronicaBrain({
    message: "Write a TypeScript helper function",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.equal(tsCode.artifacts[0]?.language, "typescript");
});

test("Emotional Memory preferences are sanitized and opt-in", async () => {
  const disabled = sanitizeSettings({ emotionalMemoryEnabled: false, emotionalComfortStyle: "solutions" });
  assert.equal(disabled.emotionalMemoryEnabled, false);
  assert.equal(DEFAULT_SETTINGS.emotionalMemoryEnabled, false);
  const enabled = sanitizeSettings({ emotionalMemoryEnabled: true, emotionalComfortStyle: "solutions", emotionalTone: "balanced" });
  assert.equal(enabled.emotionalMemoryEnabled, true);
  assert.equal(enabled.emotionalComfortStyle, "solutions");
  assert.equal(enabled.emotionalTone, "balanced");
});

test("Veronica Core responds empathetically to difficult moods and celebrates wins", async () => {
  const sad = await runVeronicaBrain({
    message: "I'm feeling lonely today",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.match(sad.reply, /sorry/i);
  assert.match(sad.reply, /listen/i);
  assert.match(sad.reply, /my lord/i);

  const happy = await runVeronicaBrain({
    message: "I did it! I succeeded!",
    history: [],
    memory: [],
    quests: [],
    settings: { userName: "JOY", provider: "core", webSearchEnabled: false },
  });
  assert.match(happy.reply, /wonderful news/i);
  assert.match(happy.reply, /my lord/i);
});

test("Veronica Gemini call passes API key via header rather than URL query", async () => {
  const origFetch = globalThis.fetch;
  let capturedUrl = "";
  let capturedHeader = "";

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    const hdrs = (init?.headers ?? {}) as Record<string, string>;
    capturedHeader = hdrs["x-goog-api-key"] || "";
    return new Response(
      JSON.stringify({
        candidates: [
          { content: { parts: [{ text: "Hey JOY! Gemini brain is secure and online!" }] } },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await runVeronicaBrain({
      message: "Say hi!",
      history: [],
      memory: [],
      quests: [],
      settings: {
        userName: "JOY",
        provider: "gemini",
        geminiKey: "test-secret-key",
        geminiModel: "gemini-3.5-flash-lite",
        webSearchEnabled: false,
      },
    });
    assert.equal(capturedUrl.includes("key="), false);
    assert.equal(capturedUrl.includes("gemini-3.5-flash-lite"), true);
    assert.equal(capturedHeader, "test-secret-key");
    assert.match(res.reply, /secure and online/i);

    const prevEnvModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_MODEL = "gemini-custom-env-test";
    try {
      await runVeronicaBrain({
        message: "Say hi!",
        history: [],
        memory: [],
        quests: [],
        settings: {
          userName: "JOY",
          provider: "gemini",
          geminiKey: "test-secret-key",
          geminiModel: "gemini-2.5-flash",
          webSearchEnabled: false,
        },
      });
      assert.equal(capturedUrl.includes("gemini-custom-env-test"), true);
    } finally {
      if (prevEnvModel === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = prevEnvModel;
    }
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Veronica Gemini call fails over to backup Flash model on 503", async () => {
  const origFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calledUrls.push(url);
    if (calledUrls.length === 1) {
      return new Response(JSON.stringify({ error: { message: "High demand" } }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: "Recovered on fallback Flash model!" }] } }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await runVeronicaBrain({
      message: "Tell me a fun cosmic fact.",
      history: [],
      memory: [],
      quests: [],
      settings: {
        userName: "JOY",
        provider: "gemini",
        geminiKey: "test-secret-key",
        geminiModel: "gemini-3.5-flash-lite",
        webSearchEnabled: false,
      },
    });
    assert.equal(calledUrls.length, 2);
    assert.equal(calledUrls[1]?.includes("gemini-flash-lite-latest"), true);
    assert.equal(res.providerUsed, "Gemini (gemini-flash-lite-latest)");
    assert.match(res.reply, /Recovered on fallback/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("validateSameOrigin handles Host/forwarded headers and blocks cross-origin requests", () => {
  const directSameOrigin = new Request("http://localhost:3222/api/chat", {
    headers: {
      origin: "http://127.0.0.1:3222",
      host: "127.0.0.1:3222",
    },
  });
  assert.equal(validateSameOrigin(directSameOrigin), null);

  const proxySameOrigin = new Request("http://localhost:3000/api/chat", {
    headers: {
      origin: "https://veronica.example.com",
      "x-forwarded-host": "veronica.example.com",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(validateSameOrigin(proxySameOrigin), null);

  const crossOrigin = new Request("http://localhost:3000/api/chat", {
    headers: {
      origin: "https://evil.example",
      host: "veronica.example.com",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(validateSameOrigin(crossOrigin)?.status, 403);
});

test("local API rate limiter blocks requests after the configured limit", async () => {
  const first = new Request("https://veronica.example/api/chat", {
    headers: { "x-real-ip": "198.51.100.42" },
  });
  assert.equal(await enforceRateLimit(first, "unit-test-local", 1, 60_000), null);
  const second = new Request("https://veronica.example/api/chat", {
    headers: { "x-real-ip": "198.51.100.42" },
  });
  const limited = await enforceRateLimit(second, "unit-test-local", 1, 60_000);
  assert.equal(limited?.status, 429);
  assert.ok(limited?.headers.get("Retry-After"));
});

test("shared Upstash limiter is used when configured and fails closed on errors", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const previousFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  let called = false;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    called = true;
    assert.equal(init?.method, "POST");
    assert.equal(init?.cache, "no-store");
    return new Response(JSON.stringify({ result: [2, 30_000] }), { status: 200 });
  }) as typeof fetch;
  try {
    const req = new Request("https://veronica.example/api/chat", {
      headers: { "x-real-ip": "198.51.100.43" },
    });
    const limited = await enforceRateLimit(req, "unit-test-shared", 1, 60_000);
    assert.equal(called, true);
    assert.equal(limited?.status, 429);

    globalThis.fetch = (async () => new Response("unavailable", { status: 503 })) as typeof fetch;
    const failed = await enforceRateLimit(req, "unit-test-shared-failure", 1, 60_000);
    assert.equal(failed?.status, 503);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
  }
});

test("personality presets, language sanitization, and action risk classifier work accurately", async () => {
  assert.equal(VERONICA_PERSONALITY_PRESETS.length, 15);
  assert.equal(VERONICA_THEMES.length, 10);

  const valid = sanitizeSettings({
    theme: "emerald-elven",
    appearanceStyle: "deep-oled",
    compactMode: true,
    personality: "cyber-veronica",
    responseLanguage: "hi",
  });
  assert.equal(valid.theme, "emerald-elven");
  assert.equal(valid.appearanceStyle, "deep-oled");
  assert.equal(valid.compactMode, true);
  assert.equal(valid.personality, "cyber-veronica");
  assert.equal(valid.responseLanguage, "hi");

  const invalid = sanitizeSettings({
    theme: "bad-theme",
    appearanceStyle: "bad-style",
    personality: "unknown-persona",
    responseLanguage: "xx",
  });
  assert.equal(invalid.theme, "royal-amethyst");
  assert.equal(invalid.appearanceStyle, "crystal-glass");
  assert.equal(invalid.compactMode, false);
  assert.equal(invalid.personality, "royal-princess");
  assert.equal(invalid.responseLanguage, "auto");

  assert.equal(classifyActionRisk("Calculate 2 + 2").level, "low");
  assert.equal(classifyActionRisk("Remember my workout goal").level, "medium");
  const high = classifyActionRisk("Send WhatsApp reply to everyone");
  assert.equal(high.level, "high");
  assert.equal(high.requiresConfirmation, true);

  const origFetch = globalThis.fetch;
  let capturedPrompt = "";
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedPrompt = String(init?.body ?? "");
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: "Namaste JOY!" }] } }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const out = await runVeronicaBrain({
      message: "Help me plan my coding sprint",
      history: [],
      memory: [],
      quests: [],
      settings: {
        userName: "JOY",
        provider: "gemini",
        geminiKey: "test-secret-key",
        personality: "genius-veronica",
        responseLanguage: "hi",
        webSearchEnabled: false,
      },
    });
    assert.equal(capturedPrompt.includes("Genius Veronica"), true);
    assert.equal(capturedPrompt.includes("Hindi"), true);
    assert.equal(out.riskLevel, "low");
  } finally {
    globalThis.fetch = origFetch;
  }
});
