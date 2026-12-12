import { flagsFor, inr, shortlist } from "./analysis.js";
import { profile } from "./data.js";
import { allListings } from "./incoming.js";
import { pretty, todayIST } from "./tenancy.js";

// Daily digest: which NEW listings match, which need checking first, which to ignore.
// New = posted within `sinceDays`. Stateless on purpose: no memory between runs.

export function newListingsDigest(opts: { sinceDays?: number; today?: string } = {}) {
  const sinceDays = opts.sinceDays ?? 1;
  const today = opts.today ?? todayIST();
  // Judge new flats next to the saved ones, so a re-post of a flat he already has is caught as a duplicate.
  const sl = shortlist(allListings, profile, 12);
  const isNew = (id: string) => (allListings.find((l) => l.id === id)?.postedDaysAgo ?? 99) <= sinceDays;
  const rows = sl.rows.filter((r) => isNew(r.id));

  const describe = (r: (typeof rows)[number]) => {
    const l = allListings.find((x) => x.id === r.id)!;
    const topFlags = flagsFor(l, profile)
      .filter((f) => f.severity === "high" || f.severity === "medium")
      .slice(0, 2)
      .map((f) => f.message);
    return {
      id: r.id,
      title: r.title,
      source: l.source,
      verdict: r.verdict,
      allInMonthly: Math.round(r.cost.monthlyAllIn),
      withinBudget: r.cost.withinBudget,
      commuteMinsAtMorningHour: r.commute?.morningMins ?? null,
      reasons: r.reasons,
      watchOut: topFlags,
    };
  };

  const matches = rows.filter((r) => r.verdict === "visit" || r.verdict === "visit-with-caveats").map(describe);
  const checkFirst = rows.filter((r) => r.verdict === "ask-first").map(describe);
  const skipped = rows.filter((r) => r.verdict === "skip").map((r) => ({ id: r.id, why: r.reasons[0] ?? "" }));

  const lines: string[] = [];
  lines.push(`New listings in the last ${sinceDays === 1 ? "day" : sinceDays + " days"}, ${pretty(today)}: ${rows.length} new, ${matches.length} worth a look.`);
  for (const m of matches) {
    lines.push(
      `• ${m.id} ${m.title} (${m.source}): about ${inr(m.allInMonthly)}/month all-in${m.commuteMinsAtMorningHour ? `, commute ~${m.commuteMinsAtMorningHour} min at ${profile.commuteHours.morning}:00` : ""}${m.withinBudget ? "" : ", over budget"}.` +
        (m.watchOut.length ? ` Watch out: ${m.watchOut.join(" ")}` : ""),
    );
  }
  for (const c of checkFirst) lines.push(`• Check first, don't pay anything: ${c.id} ${c.title}. ${c.reasons[0] ?? ""}`);
  if (skipped.length) lines.push(`Skipped: ${skipped.map((s) => `${s.id} (${s.why})`).join("; ")}`);
  lines.push("Nothing was paid or sent. Replies to owners and brokers wait for your approval.");

  return {
    sinceDays,
    today,
    newCount: rows.length,
    matches,
    checkFirst,
    skipped,
    // A push is worth sending only when at least one new flat actually matches.
    worthSending: matches.length > 0,
    text: lines.join("\n"),
  };
}