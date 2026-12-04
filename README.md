# VERONICA OS — Your Personal AI Assistant

Royal-amethyst cosmic anime AI assistant dashboard built with **Next.js + TypeScript**. Veronica Core provides deterministic, zero-key built-in tools; connected conversational AI is available through Gemini, OpenAI, Groq, or OpenRouter. ElevenLabs is optional for generated speech. The Memory Vault is browser-local storage with JSON backup/restore, not cloud synchronization. Image Creation Studio prepares prompts; it does not itself render images.

---

## Dashboard Screens Included

1. **Home Dashboard**: Custom anime Veronica companion hero card, live speech bubble, animated audio waveform & voice microphone orb, quick prompt + file scanner bar, 8 glowing crystal action tiles (`AI Chat`, `Memory`, `Skills`, `Tools`, `Quests`, `Files`, `Creation`, `Assist`), and **System Overview** triple crystal gauges (`AI Core Online`, `Memory Local`, `System Stable`).
2. **AI Chat**: Rich chat bubbles, quick starter chips, copyable code/map/quiz/prompt artifact cards, and voice readout.
3. **Memory Vault**: Spellbook banner + categorized persistence across `Saved Conversations`, `Personal Notes`, `Ideas & Plans`, `Important Files`, and `Reminders`.
4. **Veronica Skills**:
   - **AI Creation** *(Images • Text • Ideas)*
   - **WOW Map Lab** *(BGMI Map Creation blueprints)*
   - **Coding Assist** *(HTML • Python • Bots)*
   - **Study & Learning** *(Summaries & Active Recall Quizzes)*
5. **Tool Nexus**: Crystal Chest workspace with JSON formatter, safe math solver, 18-char password forge, BGMI sensitivity & gyro calculator, and CSS crystal gradient studio.
6. **Activity Logs**: Timeline filtered by `All`, `Tasks`, and `System`.
7. **Royal Settings**: `Appearance & Theme`, `AI Model & Integration` (BYOK keys), `Voice & Language`, `Data & Privacy`, `Backup & Restore` (`.json` export/import), and `About Veronica`.

---

## Run Locally or Deploy to Vercel

```bash
pnpm install
pnpm dev
```

Or deploy to **Vercel** by importing the repository. Before the first production deployment, set `VERONICA_ACCESS_PASSWORD` in Vercel → Project → Settings → Environment Variables. Use a long, unique password; the default username is `veronica` and can be changed with `VERONICA_ACCESS_USERNAME`. Production requests are blocked until the password is configured. Your browser will show a Basic Authentication prompt when opening Veronica.

Provider credentials should preferably be configured as server-side environment variables. BYOK credentials entered in Royal Settings are sent to your own deployment over HTTPS and retained only in the current browser tab's session storage; they are excluded from the normal local vault backup. Do not use a shared/public deployment without access protection.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```
