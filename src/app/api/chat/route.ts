import { NextResponse } from "next/server";
import { enforceRateLimit, readJsonBody, validateSameOrigin } from "@/lib/api-guard";
import { sanitizeSettings } from "@/lib/security";
import { runVeronicaBrain } from "@/lib/veronica-engine";
import type { ChatMessage, MemoryItem, QuestItem } from "@/lib/types";

export const dynamic = "force-dynamic";

interface ChatBody {
  message?: unknown;
  history?: unknown;
  memory?: unknown;
  quests?: unknown;
  settings?: unknown;
  skillHint?: unknown;
}

export async function POST(req: Request) {
  const originError = validateSameOrigin(req);
  if (originError) return originError;
  const rateError = await enforceRateLimit(req, "chat", 20);
  if (rateError) return rateError;

  if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  let body: ChatBody;
  try {
    body = await readJsonBody<ChatBody>(req, 96 * 1024);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message === "REQUEST_TOO_LARGE"
            ? "Request is too large."
            : "Invalid JSON body.",
      },
      {
        status:
          error instanceof Error && error.message === "REQUEST_TOO_LARGE"
            ? 413
            : 400,
      }
    );
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }
  if (message.length > 4000) {
    return NextResponse.json(
      { error: "Message exceeds 4000 characters." },
      { status: 400 }
    );
  }

  const history: Array<Pick<ChatMessage, "role" | "text">> = Array.isArray(
    body.history
  )
    ? body.history
        .filter(
          (item): item is { role: "user" | "assistant"; text: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { text?: unknown }).text === "string"
        )
        .slice(-12)
        .map((item) => ({
          role: item.role,
          text: item.text.slice(0, 2000),
        }))
    : [];

  const memory = Array.isArray(body.memory)
    ? (body.memory as MemoryItem[])
        .filter(
          (m) =>
            Boolean(m) &&
            typeof m === "object" &&
            typeof m.title === "string" &&
            typeof m.content === "string"
        )
        .slice(0, 40)
    : [];

  const quests = Array.isArray(body.quests)
    ? (body.quests as QuestItem[])
        .filter(
          (q) => Boolean(q) && typeof q === "object" && typeof q.title === "string"
        )
        .slice(0, 30)
    : [];

  const settings = sanitizeSettings(body.settings);
  const skillHint =
    typeof body.skillHint === "string" ? body.skillHint.slice(0, 30) : undefined;

  try {
    const result = await runVeronicaBrain({
      message,
      history,
      memory,
      quests,
      settings,
      skillHint,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Veronica could not complete that request. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
