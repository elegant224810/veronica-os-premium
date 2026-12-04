import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — VERONICA OS",
  description: "Public Privacy Policy for VERONICA OS Personal AI Assistant.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-dvh bg-[#070312] px-4 py-10 text-[#f6f0ff]">
      <div className="mx-auto max-w-2xl rounded-3xl border border-purple-500/35 bg-[#110826]/90 p-6 shadow-2xl shadow-purple-950/60 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-purple-500/25 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
              Veronica OS
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">Privacy Policy</h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-purple-400/40 bg-purple-600/20 px-3 py-1.5 text-xs font-semibold text-purple-100 transition hover:bg-purple-600/35"
          >
            Open Veronica
          </Link>
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-purple-100/90">
          <p className="text-xs text-purple-300/80">Last updated: December 4, 2026</p>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">1. Overview</h2>
            <p>
              VERONICA OS is a personal AI assistant web application. We respect your
              privacy and minimize data collection. There are no third-party ad
              trackers, behavioral analytics, or data-broker integrations in this app.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">
              2. Data Stored in Your Browser
            </h2>
            <p>
              Your Memory Vault notes, conversation history, quests, and appearance
              preferences are stored locally in your browser. Optional API keys
              entered in Royal Settings are kept only in tab-scoped{" "}
              <code className="rounded bg-purple-950/80 px-1 py-0.5 text-purple-200">
                sessionStorage
              </code>{" "}
              and are excluded from regular vault backups.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">
              3. AI &amp; Voice Processing
            </h2>
            <p>
              When you send a chat or voice request, the prompt and relevant context
              are processed by the deployment server and, if an external AI or speech
              provider is configured (such as Google Gemini, OpenAI, Groq,
              OpenRouter, or ElevenLabs), forwarded over HTTPS to that provider to
              generate your response. Built-in Veronica Core tools run without
              external AI calls.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">
              4. Access Protection &amp; Retention
            </h2>
            <p>
              Application routes and API endpoints are gated by HTTP Basic
              Authentication and protected with{" "}
              <code className="rounded bg-purple-950/80 px-1 py-0.5 text-purple-200">
                no-store
              </code>{" "}
              cache headers. We do not sell, rent, or share user data with third
              parties.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-white">5. Your Controls</h2>
            <p>
              You can export, clear, or reset your local Memory Vault and settings at
              any time inside <strong>Royal Settings → Backup &amp; Restore</strong>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
