// Logic checks for the core tools. No API key and no model needed. Run: npm test
import analyzeListing from "../agent/tools/analyze_listing.js";
import checkMessage from "../agent/tools/check_message.js";
import estimateCommute from "../agent/tools/estimate_commute.js";
import findDuplicates from "../agent/tools/find_duplicates.js";
import reviewAgreement from "../agent/tools/review_agreement.js";
import sendMessage from "../agent/tools/send_message.js";
import shortlistListings from "../agent/tools/shortlist_listings.js";

type Out = any; // tool outputs are plain JSON; the checks below read the fields they need
const run = (tool: unknown, input: object): Promise<Out> => (tool as { execute: (i: object, c?: unknown) => Promise<Out> }).execute(input, {});
const ok = (c: unknown, m: string) => { if (!c) throw new Error("FAILED: " + m); };
const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`FAILED: ${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); };
const codes = (r: Out) => (r.flags as { code: string }[]).map((f) => f.code);

// --- shortlist: the brief's judgement calls ---
const sl = await run(shortlistListings, {});
const verdict = (id: string) => sl.rows.find((r: Out) => r.id === id)?.verdict;
eq(JSON.stringify(sl.visitList), JSON.stringify(["H", "B", "E"]), "visit list is H, B, E");
for (const id of ["C", "G", "K"]) eq(verdict(id), "ask-first", `${id} is ask-first`);
for (const id of ["A", "J"]) eq(verdict(id), "skip", `${id} is skipped: 1BHK can't host a flatmate`);
for (const id of ["D", "I"]) ok(sl.rows.find((r: Out) => r.id === id).reasons[0].includes("Duplicate of B"), `${id} is a duplicate of B`);
ok(sl.rows.some((r: Out) => r.id === "C"), "C ('no bachelors') is shown with a warning, not hidden");

// --- true cost: B (₹28,000, 10-month deposit, maintenance not stated) ---
const b = await run(analyzeListing, { listingId: "B" });
eq(b.cost.monthlyAllIn, 30500, "B all-in monthly (₹28,000 + assumed ₹2,500)");
eq(b.cost.depositLocked, 280000, "B deposit is 10 months");
eq(b.cost.upfrontCash, 308000, "B upfront cash is rent + deposit");
eq(b.cost.withinBudget, false, "B is over the ₹30,000 budget");
eq(b.cost.effectiveMonthlyWithCommute, 32102, "B effective monthly with commute");
eq(b.cost.perPersonEffectiveMonthly, 16852, "B per person: rent shared, commute his own");
ok(b.cost.assumptions.length >= 2, "B states its assumptions (maintenance, brokerage)");
ok(codes(b).includes("big-deposit") && codes(b).includes("maintenance-unknown"), "B flags the deposit and the unknown maintenance");

// --- commute: the "10 mins" claim vs peak traffic ---
const a = await run(analyzeListing, { listingId: "A" });
eq(a.commute.morningMins, 46, "A takes ~46 min at 9:00");
ok(codes(a).includes("commute-claim"), "A's '10 mins' claim is flagged");
const peak = await run(estimateCommute, { distanceKm: 7, departHour: 9 });
const off = await run(estimateCommute, { distanceKm: 7, departHour: 14 });
ok(peak.peak && !off.peak && peak.oneWayMins > 1.8 * off.oneWayMins, "peak is about twice off-peak");

// --- duplicates ---
const dup = await run(findDuplicates, {});
const g = dup.groups.find((x: Out) => x.ids.includes("B"));
eq(JSON.stringify(g.ids), JSON.stringify(["B", "D", "I"]), "B, D and I share photos");
eq(g.likelySource, "B", "B (portal) is closest to the source");
ok(/can't prove/.test(g.reasoning), "says photos can't prove ownership");

// --- agreement F (for listing E) ---
const ag = await run(reviewAgreement, { listingId: "E" });
const text = JSON.stringify(ag);
ok(ag.findings[0].severity === "high" && /contradict/.test(ag.findings[0].plainEnglish), "lock-in vs notice contradiction comes first");
ok(/13,500/.test(text), "10% hike after 6 months is about ₹13,500");
ok(/54,000/.test(text), "painting deduction is ₹54,000");
ok(/not a lawyer|legal advice/i.test(ag.disclaimer), "carries a not-legal-advice disclaimer");

// --- broker messages ---
const tok = await run(checkMessage, { text: "Available from 1st sir, pay ₹10,000 token today to block it" });
ok(codes(tok).includes("token-pressure") && tok.safeToPay === false, "token demand is flagged and never safe to pay");
ok(codes(tok).includes("ambiguous-date"), "'the 1st' with no month is flagged");
eq((await run(checkMessage, { text: "Token de do abhi, aaj hi book karna hai" })).flags[0].code, "token-pressure", "Hinglish token demand is caught");
eq(codes(await run(checkMessage, { text: "pay advance rent for 2 months" })).includes("token-pressure"), false, "'advance rent' is not a token");
eq(codes(await run(checkMessage, { text: "no token needed, advance notice 1 month" })).includes("token-pressure"), false, "'no token needed' is not a token demand");
eq((await run(checkMessage, { text: "pay 5000 token today to block", flatSeen: true })).flags[0].severity, "medium", "token pressure softens once he has seen the flat");

// --- send_message: approval and the money rule ---
const appr = (sendMessage as unknown as { approval: { request: (c: object) => Out; prompt: (c: object) => string } }).approval;
const denied = appr.request({ toolInput: { body: "OK, I'll pay the token today." } });
eq(denied?.type, "denied", "a message that commits him to pay is refused");
for (const body of ["I'm not able to pay a token before seeing the flat.", "Can we discuss a booking amount after the visit?", "main token de dunga"].slice(0, 2))
  ok(appr.request({ toolInput: { body } })?.type !== "denied", `allowed: ${body}`);
eq(appr.request({ toolInput: { body: "main token de dunga" } })?.type, "denied", "Hinglish payment promise is refused");
const card = appr.prompt({ input: { to: "Owner of B", channel: "whatsapp", body: "Please share ownership proof." } });
ok(card.includes("Owner of B") && card.includes("Please share ownership proof."), "approval card shows the recipient and the exact text");
ok(appr.prompt({ input: { to: "x", channel: "whatsapp", body: "I can't pay a token" } }).includes("mentions money"), "approval card warns when money is mentioned");

console.log("core logic checks passed");
