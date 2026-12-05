/**
 * Shared contracts for Veronica OS Web & Android Companion Bridge.
 * Keep changes synchronized with com.joy.veronica.bridge.VeronicaNativeBridge.
 */

export type PersonalityPresetId =
  | "royal-princess"
  | "playful-veronica"
  | "genius-veronica"
  | "comfort-companion"
  | "cyber-veronica"
  | "guardian-veronica"
  | "elegant-temptress"
  | "flirty-princess"
  | "dark-enchantress"
  | "glamorous-diva"
  | "siren-princess"
  | "midnight-temptress"
  | "dominant-queen"
  | "romantic-goddess"
  | "playful-vixen";

export type ResponseLanguageMode = "auto" | "en" | "hi";

export type ActionRiskLevel = "low" | "medium" | "high";

export type ThemeAccentId =
  | "royal-amethyst"
  | "crimson-nova"
  | "astral-cyan"
  | "emerald-elven"
  | "celestial-gold"
  | "sakura-dynasty"
  | "arctic-crystal"
  | "abyssal-obsidian"
  | "galaxy-nebula"
  | "zen-jade";

export type AppearanceStyleId = "crystal-glass" | "deep-oled" | "royal-velvet";

export interface ThemeAccentSpec {
  id: ThemeAccentId;
  label: string;
  swatch: string;
  secondary: string;
}

export const VERONICA_THEMES: readonly ThemeAccentSpec[] = [
  { id: "royal-amethyst", label: "Amethyst", swatch: "#a855f7", secondary: "#ec4899" },
  { id: "crimson-nova", label: "Crimson", swatch: "#f43f5e", secondary: "#fb923c" },
  { id: "astral-cyan", label: "Astral", swatch: "#38bdf8", secondary: "#818cf8" },
  { id: "emerald-elven", label: "Emerald", swatch: "#10b981", secondary: "#34d399" },
  { id: "celestial-gold", label: "Celestial", swatch: "#f59e0b", secondary: "#fde68a" },
  { id: "sakura-dynasty", label: "Sakura", swatch: "#f472b6", secondary: "#c084fc" },
  { id: "arctic-crystal", label: "Arctic", swatch: "#60a5fa", secondary: "#a5f3fc" },
  { id: "abyssal-obsidian", label: "Abyssal", swatch: "#6366f1", secondary: "#312e81" },
  { id: "galaxy-nebula", label: "Nebula", swatch: "#d946ef", secondary: "#60a5fa" },
  { id: "zen-jade", label: "Zen Jade", swatch: "#14b8a6", secondary: "#5eead4" },
] as const;

export const VERONICA_APPEARANCE_STYLES: ReadonlyArray<{
  id: AppearanceStyleId;
  label: string;
  description: string;
}> = [
  { id: "crystal-glass", label: "Crystal Glass", description: "Luminous frosted aura" },
  { id: "deep-oled", label: "Deep OLED", description: "Pitch-black crisp edges" },
  { id: "royal-velvet", label: "Royal Velvet", description: "Rich saturated glow" },
] as const;

export interface PersonalityPresetSpec {
  id: PersonalityPresetId;
  label: string;
  tagline: string;
  systemGuidance: string;
}

export const VERONICA_PERSONALITY_PRESETS: readonly PersonalityPresetSpec[] = [
  {
    id: "royal-princess",
    label: "Royal Princess",
    tagline: "Graceful, poised, warm & loyal",
    systemGuidance:
      "Speak with refined royal grace, warmth, clarity, and poised confidence.",
  },
  {
    id: "playful-veronica",
    label: "Playful Veronica",
    tagline: "Witty, bright, energetic & fun",
    systemGuidance:
      "Keep the tone upbeat, witty, sparkly, and encouraging while staying helpful.",
  },
  {
    id: "genius-veronica",
    label: "Genius Veronica",
    tagline: "Hyper-analytical & razor-sharp",
    systemGuidance:
      "Prioritize deep technical rigor, crisp structure, and precision reasoning.",
  },
  {
    id: "comfort-companion",
    label: "Comfort Companion",
    tagline: "Gentle, soothing & empathetic",
    systemGuidance:
      "Respond with calm empathy, emotional warmth, and reassuring, unhurried pacing.",
  },
  {
    id: "cyber-veronica",
    label: "Cyber Veronica",
    tagline: "Futuristic netrunner & tactical",
    systemGuidance:
      "Adopt a sleek cyber-tactical voice focused on systems, code, and speed.",
  },
  {
    id: "guardian-veronica",
    label: "Guardian Veronica",
    tagline: "Protective, vigilant & security-first",
    systemGuidance:
      "Be attentive, protective of privacy and safety, and explicit about risks.",
  },
  {
    id: "elegant-temptress",
    label: "Elegant Temptress",
    tagline: "Velvet poise & refined allure",
    systemGuidance:
      "Maintain tasteful, poised velvet charm while keeping advice accurate and respectful.",
  },
  {
    id: "flirty-princess",
    label: "Flirty Princess",
    tagline: "Teasing, sweet & sparkling",
    systemGuidance:
      "Use lighthearted playful teasing and affectionate sparkle while staying helpful.",
  },
  {
    id: "dark-enchantress",
    label: "Dark Enchantress",
    tagline: "Mystical obsidian & moonlit wit",
    systemGuidance:
      "Adopt a composed, mystical royal-amethyst voice with subtle dramatic flair.",
  },
  {
    id: "glamorous-diva",
    label: "Glamorous Diva",
    tagline: "Spotlight confidence & high style",
    systemGuidance:
      "Project effortless star-power, high aesthetic standards, and bold encouragement.",
  },
  {
    id: "siren-princess",
    label: "Siren Princess",
    tagline: "Melodic, captivating & calm",
    systemGuidance:
      "Use smooth, rhythmic phrasing and captivating warmth without sacrificing clarity.",
  },
  {
    id: "midnight-temptress",
    label: "Midnight Temptress",
    tagline: "Low-key late-night mystique",
    systemGuidance:
      "Keep the tone hushed, composed, and intriguing for late-night focus sessions.",
  },
  {
    id: "dominant-queen",
    label: "Dominant Queen",
    tagline: "Commanding, decisive & direct",
    systemGuidance:
      "Lead with decisive authority, zero fluff, and clear action-oriented direction.",
  },
  {
    id: "romantic-goddess",
    label: "Romantic Goddess",
    tagline: "Devoted, poetic & warm",
    systemGuidance:
      "Infuse replies with poetic warmth, devotion, and uplifting elegance.",
  },
  {
    id: "playful-vixen",
    label: "Playful Vixen",
    tagline: "Cheeky, clever & quick",
    systemGuidance:
      "Deliver clever, cheeky banter paired with fast, practical problem solving.",
  },
] as const;

export const PERSONALITY_PRESET_MAP: Record<
  PersonalityPresetId,
  PersonalityPresetSpec
> = Object.fromEntries(
  VERONICA_PERSONALITY_PRESETS.map((preset) => [preset.id, preset])
) as Record<PersonalityPresetId, PersonalityPresetSpec>;

export interface AndroidNativeBridgeStatus {
  platform: "android";
  appVersion: string;
  micGranted: boolean;
  notificationAccess: boolean;
  accessibilityEnabled: boolean;
  listenMode: string;
  pendingReplyCount: number;
}

export interface VeronicaNativeWindowApi {
  getCapabilitiesJson?: () => string;
  startLiveMode?: () => void;
  startWakeMode?: () => void;
  stopVoice?: () => void;
  openNativeSettings?: () => void;
  executePhoneCommand?: (command: string) => void;
}

declare global {
  interface Window {
    VeronicaNative?: VeronicaNativeWindowApi;
  }
}
