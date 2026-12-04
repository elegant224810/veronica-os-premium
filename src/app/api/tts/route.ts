import { NextResponse } from "next/server";
import { enforceRateLimit, readJsonBody, validateSameOrigin } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

function sanitizeForSpeech(input: string): string {
  return input
    .replace(/[*_`#>~♡✨]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export async function POST(req: Request) {
  const originError = validateSameOrigin(req);
  if (originError) return originError;
  const rateError = await enforceRateLimit(req, "tts", 30);
  if (rateError) return rateError;

  if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  let body: { text?: unknown; apiKey?: unknown; voiceId?: unknown };
  try {
    body = await readJsonBody<typeof body>(req, 8 * 1024);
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

  const text = sanitizeForSpeech(typeof body.text === "string" ? body.text : "");
  if (!text) {
    return NextResponse.json({ error: "Text is required." }, { status: 400 });
  }

  const key = (
    (typeof body.apiKey === "string" ? body.apiKey : "") ||
    process.env.ELEVENLABS_KEY ||
    ""
  ).trim();
  const voiceId = (
    (typeof body.voiceId === "string" ? body.voiceId : "") ||
    process.env.ELEVENLABS_VOICE_ID ||
    ""
  ).trim();

  if (!key || !voiceId) {
    return NextResponse.json(
      { fallback: true, reason: "Using browser voice (ElevenLabs is not configured)." },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  if (key.length > 200) {
    return NextResponse.json({ error: "Invalid ElevenLabs key length." }, { status: 400 });
  }

  if (!/^[A-Za-z0-9_-]{8,64}$/.test(voiceId)) {
    return NextResponse.json(
      { fallback: true, reason: "Invalid ElevenLabs Voice ID — switched to browser voice." },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
        voiceId
      )}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": key,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const restricted = res.status === 401 || res.status === 402 || res.status === 403;
      return NextResponse.json(
        {
          fallback: true,
          reason: restricted
            ? "ElevenLabs rejected this key or Voice ID on the current plan — switched to browser voice."
            : "ElevenLabs could not generate audio — switched to browser voice.",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        fallback: true,
        reason: timedOut
          ? "ElevenLabs timed out — switched to browser voice."
          : "ElevenLabs unreachable — switched to browser voice.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
