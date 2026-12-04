import type { ActionRiskLevel } from "./contracts";

export interface RiskAssessment {
  level: ActionRiskLevel;
  requiresConfirmation: boolean;
  reason: string;
}

const HIGH_RISK_PATTERNS = [
  /\b(delete|erase|wipe|reset|clear all|drop)\b/i,
  /\b(send|reply|message|email|dm|post|publish|call)\b.*\b(whatsapp|insta|instagram|gmail|everyone|all contacts)\b/i,
  /\b(transfer|pay|purchase|buy|subscribe|deploy|rotate key)\b/i,
];

const MEDIUM_RISK_PATTERNS = [
  /\b(remember|save note|add quest|remind me|open|launch|lock screen)\b/i,
  /\b(who is|what is|search|lookup|stock|price)\b/i,
];

export function classifyActionRisk(message: string): RiskAssessment {
  const clean = message.trim();
  if (HIGH_RISK_PATTERNS.some((pattern) => pattern.test(clean))) {
    return {
      level: "high",
      requiresConfirmation: true,
      reason: "External messaging, destructive changes, or account actions require explicit confirmation.",
    };
  }
  if (MEDIUM_RISK_PATTERNS.some((pattern) => pattern.test(clean))) {
    return {
      level: "medium",
      requiresConfirmation: false,
      reason: "Modifies local vault/quests or performs a read-only external lookup.",
    };
  }
  return {
    level: "low",
    requiresConfirmation: false,
    reason: "Read-only conversation, reasoning, or local utility calculation.",
  };
}
