// Checks for the digest and deadline logic. Run: npx tsx scripts/schedules-smoke.ts
import { newListingsDigest } from "../agent/lib/digest.js";
import { addMonths, daysBetween, deadlineEvents, dueReminders, exampleTenancy, renderDeadlines, todayIST } from "../agent/lib/tenancy.js";
import dailyDigest from "../agent/schedules/daily_digest.js";
import deadlineReminders from "../agent/schedules/deadline_reminders.js";

const ok = (c: unknown, m: string) => { if (!c) throw new Error("FAILED: " + m); };
const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`FAILED: ${m} (got ${String(a)}, want ${String(b)})`); };

// --- digest ---
const d = newListingsDigest({ sinceDays: 1, today: "2026-12-12" });
eq(d.newCount, 4, "four listings are new");
ok(d.matches.some((m) => m.id === "H"), "H is a match");
ok(d.checkFirst.some((c) => c.id === "K"), "K (token) is check-first");
ok(d.skipped.some((s) => s.id === "I" && /Duplicate of B/.test(s.why)), "I is a duplicate of B");
ok(d.skipped.some((s) => s.id === "J"), "J is too small");
ok(!d.matches.some((m) => ["I", "J", "K"].includes(m.id)), "skips and check-first never listed as matches");
ok(d.worthSending, "a match means the digest is sent");
ok(!d.matches.some((m) => ["A","B","C","D","E","G"].includes(m.id)), "old listings are not new");
ok(/Nothing was paid or sent/.test(d.text), "digest states nothing was paid or sent");
eq(newListingsDigest({ sinceDays: 0, today: "2026-12-12" }).newCount, 3, "sinceDays 0 keeps only same-day listings");

// --- dates ---
eq(addMonths("2027-01-31", 1), "2027-02-28", "month-end clamps");
eq(addMonths("2027-12-01", -1), "2027-11-01", "subtracting months");
eq(addMonths("2027-01-01", 11), "2027-12-01", "11 months");
eq(daysBetween("2027-06-17", "2027-07-01"), 14, "day count");
ok(/^\d{4}-\d{2}-\d{2}$/.test(todayIST()), "todayIST format");
eq(todayIST(new Date("2026-12-12T20:00:00Z")), "2026-12-13", "IST date rolls over after 18:30 UTC");

// --- deadlines for Listing E / Agreement F as if signed ---
const ev = deadlineEvents(exampleTenancy, "2027-06-01");
eq(ev.length, 2, "two upcoming events (hike, term notice): lock-in equals the term so no separate lock-in event");
eq(ev[0]!.kind, "rent-hike", "hike comes first");
eq(ev[0]!.date, "2027-07-01", "hike date");
ok(/₹2,700\/month more/.test(ev[0]!.detail) && /₹13,500/.test(ev[0]!.detail), "hike cost: ₹2,700/month, ₹13,500 over the term");
eq(ev[1]!.date, "2027-11-01", "notice deadline is one month before 1 Dec 2027");
ok(/no cheaper exit/.test(ev[1]!.detail) && /₹54,000/.test(ev[1]!.detail), "mentions the full-term lock-in and the painting deduction");
eq(dueReminders(deadlineEvents(exampleTenancy, "2027-06-17")).length, 1, "14 days before the hike: one reminder");
eq(dueReminders(deadlineEvents(exampleTenancy, "2027-06-18")).length, 0, "13 days before: quiet");
eq(dueReminders(deadlineEvents(exampleTenancy, "2027-10-02")).length, 1, "30 days before the notice deadline");
eq(deadlineEvents(exampleTenancy, "2028-01-01").length, 0, "past deadlines are not reported");
const shortLock = deadlineEvents({ ...exampleTenancy, lockInMonths: 6 }, "2027-01-02");
ok(shortLock.some((e) => e.kind === "notice-deadline-lock-in" && e.date === "2027-06-01"), "separate lock-in notice date when lock-in < term");
ok(/Rental deadlines/.test(renderDeadlines(ev, "2027-06-01")), "render");
ok(/1 month's notice/.test(ev[1]!.title), "notice grammar");

// --- the schedules themselves ---
const s = dailyDigest as unknown as { cron?: string; timezone?: string; run?: unknown };
const r = deadlineReminders as unknown as { cron?: string; timezone?: string; run?: unknown };
eq(s.cron, "0 8 * * *", "digest cron"); eq(s.timezone, "Asia/Kolkata", "digest timezone"); ok(typeof s.run === "function", "digest has a handler");
eq(r.cron, "0 9 * * *", "reminder cron"); eq(r.timezone, "Asia/Kolkata", "reminder timezone"); ok(typeof r.run === "function", "reminder has a handler");
await (r.run as () => Promise<void>)(); // no tenancy recorded: must return quietly
console.log("schedule logic checks passed\n");
console.log(d.text); console.log("\n" + renderDeadlines(ev, "2027-06-01"));
