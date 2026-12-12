import { flagsFor, type Flag } from "./analysis.js";
import { profile, type Listing } from "./data.js";

// Quick verdict on a raw broker/owner message, in code with no model call, so it is instant and
// free of token limits. It applies the same rules as the `check_message` tool (tools/check_message.ts)
// and is what the webhook (channels/verdict.ts) answers with.

export type VerdictLevel = "stop" | "careful" | "ask" | "clear";

const HEADLINES: Record<VerdictLevel, string> = {
  stop: "Don't pay anything. A token demanded before you've seen the flat is the classic pressure tactic.",
  careful: "Be careful. Sort these out before you spend a visit slot on it.",
  ask: "Worth asking about before you go.",
  clear: "No red flags in this message. That isn't proof the flat or the poster is genuine, so still verify the owner before paying.",
};

const TOKEN_REPLY = `"I'll visit first. If it's right, I'll pay the owner by bank transfer against a receipt."`;

export function quickVerdict(text: string, opts: { fromBroker?: boolean; postedDaysAgo?: number } = {}) {
  const l: Listing = {
    id: "msg", title: "pasted message", bhk: profile.bhkNeeded, rent: 0, maintenance: 0,
    depositMonths: null, brokerageMonths: null, source: "pasted", posterType: opts.fromBroker === false ? "owner" : "broker",
    postedDaysAgo: opts.postedDaysAgo ?? 0, distanceKm: null, claimedCommuteMins: null, photoSet: null, lockInMonths: null,
    paintingMonths: null, rentHikePct: null, rentHikeAfterMonths: null, tokenAsked: null, text,
  };
  const flags: Flag[] = flagsFor(l, profile).filter((f) => f.code !== "maintenance-unknown" || /maintenance/i.test(text));
  const has = (code: string) => flags.some((f) => f.code === code);
  const level: VerdictLevel = has("token-pressure") ? "stop" : flags.some((f) => f.severity === "high") ? "careful" : flags.some((f) => f.severity === "medium") ? "ask" : "clear";

  const shown = flags.filter((f) => f.severity !== "info").slice(0, 4);
  const asks = [...new Set(shown.map((f) => f.ask).filter((a): a is string => !!a))];
  const lines = [`Verdict: ${HEADLINES[level]}`];
  if (shown.length) lines.push("", "Why:", ...shown.map((f) => `- ${f.message}`));
  if (asks.length) lines.push("", "Ask:", ...asks.map((a) => `- ${a}`));
  if (level === "stop") lines.push("", `You could reply: ${TOKEN_REPLY}`);
  lines.push("", "Nothing was sent or paid. For a reply drafted for you, ask the agent.");

  return {
    level,
    verdict: HEADLINES[level],
    safeToPay: false as const,
    flags: shown.map((f) => ({ severity: f.severity, code: f.code, message: f.message, ask: f.ask ?? null })),
    text: lines.join("\n"),
  };
}