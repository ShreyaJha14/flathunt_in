// Checks for the instant verdict behind the webhook. Run: npx tsx scripts/channels-smoke.ts
import { quickVerdict } from "../agent/lib/verdict.js";

const ok = (c: unknown, m: string) => { if (!c) throw new Error("FAILED: " + m); };
const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`FAILED: ${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); };

const tok = quickVerdict("Available from 1st sir, pay ₹10,000 token today to block it");
eq(tok.level, "stop", "token demand is stop"); eq(tok.safeToPay, false, "never safe to pay");
ok(/Don't pay anything/.test(tok.text) && /bank transfer/.test(tok.text), "says don't pay and offers a reply");
ok(/Nothing was sent or paid/.test(tok.text), "states nothing was sent or paid");
const bach = quickVerdict("Lovely 2BHK. Family preferred. Veg only. No bachelors.");
eq(bach.level, "careful", "restriction is 'careful'"); ok(bach.flags.some((f) => f.code === "tenant-restriction"), "restriction flagged");
ok(quickVerdict("Hi, the 2BHK on 4th Cross is available. Happy to show it this Saturday at 11. Rent 26000, maintenance 2000 included.", { fromBroker: false }).level !== "stop", "a calm owner message is not a false alarm");
ok(quickVerdict("Sir one owner flat, brokerage only 1 month, photos below.").flags.some((f) => f.code === "broker-as-owner"), "broker posing as owner");
eq(quickVerdict("no token needed, just come and see").level === "stop", false, "'no token needed' is not a token demand");
eq(quickVerdict("Token de do abhi, aaj hi book karna hai").level, "stop", "Hinglish token demand is stop");
console.log("verdict logic checks passed");
