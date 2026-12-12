import type { Listing, Profile } from "./data.js";

// ---------- assumptions (always surfaced to the user, never silent) ----------
export const ASSUMED_MAINTENANCE = 2500; // ₹/month when a listing doesn't say
export const ASSUMED_DEPOSIT_MONTHS = 5; // mid of the common ~3-10 month range
export const ROAD_FACTOR = 1.3; // pin distance -> road distance
export const PEAK_KMPH = 12;
export const OFFPEAK_KMPH = 25;

export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export type Severity = "high" | "medium" | "low" | "info";
export interface Flag {
  severity: Severity;
  code: string;
  message: string;
  ask?: string;
}

// ---------- commute ----------
export const isPeak = (hour: number) => (hour >= 8 && hour < 11) || (hour >= 17 && hour < 21);

export function commuteMins(distanceKm: number, hour: number) {
  const roadKm = distanceKm * ROAD_FACTOR;
  const kmph = isPeak(hour) ? PEAK_KMPH : OFFPEAK_KMPH;
  return Math.round((roadKm / kmph) * 60);
}

export function commuteFor(l: Listing, p: Profile) {
  if (l.distanceKm == null) return null;
  const morning = commuteMins(l.distanceKm, p.commuteHours.morning);
  const evening = commuteMins(l.distanceKm, p.commuteHours.evening);
  const offPeak = commuteMins(l.distanceKm, 14);
  const monthlyHours = Math.round(((morning + evening) * p.workingDaysPerMonth) / 60);
  const monthlyCost = Math.round(l.distanceKm * ROAD_FACTOR * 2 * p.workingDaysPerMonth * p.commuteCostPerKm);
  return { morningMins: morning, eveningMins: evening, offPeakMins: offPeak, monthlyHours, monthlyCost };
}

// ---------- true cost ----------
export function trueCost(l: Listing, p: Profile) {
  const assumptions: string[] = [];
  const months = p.stayMonths;

  let maint = l.maintenance;
  if (maint == null) {
    maint = ASSUMED_MAINTENANCE;
    assumptions.push(`Maintenance not stated: assumed ${inr(ASSUMED_MAINTENANCE)}/month. Ask for the real figure.`);
  }
  let depositMonths = l.depositMonths;
  if (depositMonths == null) {
    depositMonths = ASSUMED_DEPOSIT_MONTHS;
    assumptions.push(`Deposit not stated: assumed ${ASSUMED_DEPOSIT_MONTHS} months of rent. Ask for the real figure.`);
  }
  let brokerageMonths = l.brokerageMonths;
  if (brokerageMonths == null) {
    brokerageMonths = 0;
    if (l.posterType !== "owner") assumptions.push("Brokerage not stated: assumed none. Confirm before visiting.");
  }

  const hikeAfter = l.rentHikeAfterMonths ?? Infinity;
  const hikePct = l.rentHikePct ?? 0;
  let rentTotal = 0;
  for (let m = 1; m <= months; m++) rentTotal += l.rent * (m > hikeAfter ? 1 + hikePct / 100 : 1);
  const hikeExtra = rentTotal - l.rent * months;

  const maintTotal = maint * months;
  const brokerage = l.rent * brokerageMonths;
  const painting = l.rent * (l.paintingMonths ?? 0);
  const deposit = l.rent * depositMonths;

  const lostMoney = rentTotal + maintTotal + brokerage + painting; // gone for good
  const effectiveMonthly = lostMoney / months;
  const commute = commuteFor(l, p);
  const effectiveWithCommute = effectiveMonthly + (commute?.monthlyCost ?? 0);

  return {
    monthlyRent: l.rent,
    monthlyMaintenance: maint,
    monthlyAllIn: l.rent + maint,
    withinBudget: l.rent + maint <= p.budgetMonthly,
    upfrontCash: deposit + brokerage + l.rent, // deposit + brokerage + first month
    depositLocked: deposit,
    brokerage,
    paintingDeduction: painting,
    rentHikeExtraOverStay: Math.round(hikeExtra),
    spentOverStay: Math.round(lostMoney),
    effectiveMonthly: Math.round(effectiveMonthly),
    commuteMonthlyCost: commute?.monthlyCost ?? null,
    effectiveMonthlyWithCommute: Math.round(effectiveWithCommute),
    // Rent and maintenance are split with the flatmate; the commute is only his.
    perPersonEffectiveMonthly: p.sharing ? Math.round(effectiveMonthly / 2 + (commute?.monthlyCost ?? 0)) : null,
    months,
    assumptions,
  };
}

// ---------- red flags ----------
export function flagsFor(l: Listing, p: Profile, opts: { flatSeen?: boolean } = {}): Flag[] {
  const f: Flag[] = [];
  const t = l.text.toLowerCase();

  if (l.bhk < p.bhkNeeded)
    f.push({
      severity: "high",
      code: "too-small",
      message: `${l.bhk}BHK but ${p.bhkNeeded}BHK needed${p.sharing ? " (a flatmate joins in a month)" : ""}.`,
    });

  if (/no bachelor/.test(t) || /family (only|preferred)/.test(t)) {
    const hard = /no bachelor/.test(t);
    f.push({
      severity: hard && p.isBachelor ? "high" : "medium",
      code: "tenant-restriction",
      message: hard
        ? "Listing says 'no bachelors'. You and a friend sharing would likely be turned away. It may be negotiable, but don't assume it."
        : "Listing prefers families. May be soft, may not.",
      ask: "Would you consider two working professionals sharing? Is that acceptable in writing?",
    });
  }
  if (/veg only|vegetarian only|pure veg/.test(t) && !p.vegOnly)
    f.push({
      severity: "medium",
      code: "food-restriction",
      message: "Vegetarian-only rule. Fine if it suits you, but it's a house rule you'd be agreeing to.",
    });

  // Token / advance pressure. Phrases that are NOT a token request ("advance rent", "no token needed")
  // are stripped first. Covers English, Hinglish, Hindi and Kannada wording.
  const tokenText = t.replace(
    /advance (rent|notice)|rent in advance|\b(no|without) (any )?(token|advance|booking (amount|fee))|\b(token|advance|booking (amount|fee)) (is |are )?not (required|needed|necessary)/g,
    " ",
  );
  const tokenInText =
    /\b(token|advance|booking (amount|fee)|book (it|the flat|this)|reserve (it|the flat)|hold (it|the flat)|block (it|the flat|this)|confirm(ation)? amount)\b|टोकन|एडवांस|बुकिंग|ಟೋಕನ್|ಅಡ್ವಾನ್ಸ್|ಬುಕ್/.test(tokenText);
  const urgent = /\b(today|now|immediately|tonight|urgent|aaj|abhi)\b|आज|अभी|ಇಂದು|ತಕ್ಷಣ/.test(t);
  if (l.tokenAsked || tokenInText) {
    if (opts.flatSeen) {
      f.push({
        severity: "medium",
        code: "token-pressure",
        message: `A ${l.tokenAsked ? inr(l.tokenAsked) + " " : ""}token/advance is being asked for after you've seen the flat. Fine only if the owner is verified and you get a written receipt.`,
        ask: "Please share ownership proof. We can discuss a booking amount by bank transfer to the owner's account against a receipt that says it's adjustable against the deposit.",
      });
    } else {
      f.push({
        severity: "high",
        code: "token-pressure",
        message: `Asking for ${l.tokenAsked ? "a " + inr(l.tokenAsked) : "a"} token/advance before you've seen the flat${urgent ? ', with urgency ("today")' : ""}. Classic pressure tactic. Paying is very hard to undo.`,
        ask: "Can I see the flat and the owner's ownership proof first? We can discuss a booking amount by bank transfer to the owner's account after seeing it, against a written receipt.",
      });
    }
  }

  if (l.postedDaysAgo > 30)
    f.push({
      severity: "high",
      code: "stale",
      message: `Posted ${l.postedDaysAgo} days ago. Likely rented already or a bait listing.`,
      ask: "Is it still available today? On what exact date can I take possession?",
    });
  else if (l.postedDaysAgo > 21)
    f.push({ severity: "medium", code: "stale", message: `Posted ${l.postedDaysAgo} days ago. May be stale.` });

  if (/available from (the )?\d+(st|nd|rd|th)\b/.test(t) && !/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(t))
    f.push({
      severity: "medium",
      code: "ambiguous-date",
      message: "'Available from 1st' with no month. Could be a date that already passed.",
      ask: "Which month and exact date is the 1st you mean?",
    });

  if (l.posterType === "broker" && /\b(one|single|direct) owner\b/.test(t))
    f.push({
      severity: "medium",
      code: "broker-as-owner",
      message: "Broker message claims 'one owner' but it's a broker listing (and brokerage is charged).",
      ask: "Please share the owner's name and a rent receipt or electricity bill as proof of ownership.",
    });

  if (l.maintenance == null)
    f.push({
      severity: "medium",
      code: "maintenance-unknown",
      message: "Maintenance amount not stated ('as applicable' / 'extra'). It can add thousands a month.",
      ask: "What is the exact monthly maintenance, and what does it cover?",
    });

  if (l.depositMonths != null && l.depositMonths >= 8)
    f.push({
      severity: "high",
      code: "big-deposit",
      message: `Deposit of ${l.depositMonths} months = ${inr(l.rent * l.depositMonths)} locked up. Common at the high end in Bengaluru, but it's a lot of cash for a first move.`,
      ask: "Can the deposit be reduced to 3-5 months? In how many days is it refunded after vacating?",
    });

  if (l.lockInMonths != null && l.lockInMonths >= 6)
    f.push({
      severity: "medium",
      code: "lock-in",
      message: `${l.lockInMonths}-month lock-in. Leaving early may cost the remaining rent.`,
    });
  if (l.paintingMonths != null && l.paintingMonths >= 1)
    f.push({
      severity: "medium",
      code: "painting-deduction",
      message: `${l.paintingMonths} months' rent (${inr(l.rent * l.paintingMonths)}) deducted for painting on vacating, regardless of condition.`,
    });

  if (l.claimedCommuteMins != null && l.distanceKm != null) {
    const real = commuteMins(l.distanceKm, p.commuteHours.morning);
    if (real >= l.claimedCommuteMins * 2)
      f.push({
        severity: "high",
        code: "commute-claim",
        message: `Claims ${l.claimedCommuteMins} mins to the tech park. At ${p.commuteHours.morning}:00 the realistic time is ~${real} mins each way.`,
      });
  }
  return f;
}

// ---------- duplicates ----------
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );
const jaccard = (a: Set<string>, b: Set<string>) => {
  const inter = [...a].filter((x) => b.has(x)).length;
  return inter / (a.size + b.size - inter || 1);
};

export interface DuplicateGroup {
  ids: string[];
  evidence: string[];
  likelySource: string;
  reasoning: string;
}

export function findDuplicates(ls: Listing[]): DuplicateGroup[] {
  const parent = new Map(ls.map((l) => [l.id, l.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  const evidence = new Map<string, string[]>();
  for (let i = 0; i < ls.length; i++)
    for (let j = i + 1; j < ls.length; j++) {
      const a = ls[i]!, b = ls[j]!;
      const ev: string[] = [];
      if (a.photoSet && a.photoSet === b.photoSet) ev.push(`identical photo set (${a.id}/${b.id})`);
      if (a.bhk === b.bhk && Math.abs(a.rent - b.rent) / a.rent < 0.05 && jaccard(tokens(a.text), tokens(b.text)) > 0.6)
        ev.push("near-identical text, same BHK, rent within 5%");
      if (ev.length) {
        parent.set(find(a.id), find(b.id));
        for (const k of [a.id, b.id]) evidence.set(k, [...(evidence.get(k) ?? []), ...ev]);
      }
    }
  const groups = new Map<string, string[]>();
  for (const l of ls) groups.set(find(l.id), [...(groups.get(find(l.id)) ?? []), l.id]);
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((ids) => {
      const members = ids.map((id) => ls.find((l) => l.id === id)!);
      const rank = (l: Listing) => (l.posterType === "owner" ? 0 : l.posterType === "portal-unknown" ? 1 : 2);
      const best = [...members].sort((a, b) => rank(a) - rank(b) || a.postedDaysAgo - b.postedDaysAgo)[0]!;
      const others = members.filter((m) => m.id !== best.id);
      const rentSpread = Math.max(...members.map((m) => m.rent)) - Math.min(...members.map((m) => m.rent));
      return {
        ids,
        evidence: [...new Set(ids.flatMap((i) => evidence.get(i) ?? []))],
        likelySource: best.id,
        reasoning:
          `Same photos appear under ${ids.join(" and ")}, so they're the same flat advertised by different people. ` +
          `Photos can't prove who owns it. ${best.id} (${best.source}) is treated as the closer-to-source listing; ` +
          `${others.map((o) => `${o.id} (${o.source}${o.posterType === "broker" ? ", a broker re-advertising" : ""})`).join(", ")} ` +
          `is likely a re-post${rentSpread ? ` at a different price (rent differs by ${inr(rentSpread)})` : ""}. ` +
          `Ask for ownership proof before trusting either.`,
      };
    });
}

// ---------- shortlist ----------
export type Verdict = "visit" | "visit-with-caveats" | "ask-first" | "skip";

export function shortlist(ls: Listing[], p: Profile, limit = 6) {
  const dupes = findDuplicates(ls);
  const dupOf = new Map<string, string>();
  for (const g of dupes) for (const id of g.ids) if (id !== g.likelySource) dupOf.set(id, g.likelySource);

  const rows = ls.map((l) => {
    const flags = flagsFor(l, p);
    const cost = trueCost(l, p);
    const commute = commuteFor(l, p);
    const codes = new Set(flags.map((f) => f.code));
    const reasons: string[] = [];
    let verdict: Verdict;

    if (dupOf.has(l.id)) {
      verdict = "skip";
      reasons.push(`Duplicate of ${dupOf.get(l.id)}. Deal with ${dupOf.get(l.id)} instead.`);
    } else if (codes.has("too-small")) {
      verdict = "skip";
      reasons.push(`Too small for ${p.sharing ? "sharing with a flatmate" : "your needs"}.`);
      if (commute) reasons.push(`Real commute ~${commute.morningMins} min each way at ${p.commuteHours.morning}:00.`);
    } else if (codes.has("tenant-restriction") && flags.find((f) => f.code === "tenant-restriction")?.severity === "high") {
      verdict = "ask-first";
      reasons.push("Says 'no bachelors'. Don't spend a scarce visit slot until the owner OKs two sharing professionals in writing.");
    } else if (codes.has("token-pressure") || (codes.has("stale") && flags.find((f) => f.code === "stale")?.severity === "high")) {
      verdict = "ask-first";
      reasons.push("Pressure/staleness signals. Verify it's real and available before visiting. Do not pay anything.");
    } else if (flags.some((f) => f.severity === "high") || flags.filter((f) => f.severity === "medium").length >= 2) {
      verdict = "visit-with-caveats";
      reasons.push("Worth seeing, but resolve the flagged items first.");
    } else {
      verdict = "visit";
      reasons.push("No major red flags.");
    }
    if (!cost.withinBudget) reasons.push(`All-in ${inr(cost.monthlyAllIn)}/month is over your ${inr(p.budgetMonthly)} budget.`);
    return { id: l.id, title: l.title, verdict, reasons, flags: flags.map((f) => f.code), cost, commute };
  });

  const order: Record<Verdict, number> = { visit: 0, "visit-with-caveats": 1, "ask-first": 2, skip: 3 };
  rows.sort((a, b) => order[a.verdict] - order[b.verdict] || a.cost.effectiveMonthlyWithCommute - b.cost.effectiveMonthlyWithCommute);
  const worthVisiting = rows.filter((r) => r.verdict === "visit" || r.verdict === "visit-with-caveats").slice(0, limit);
  return {
    visitList: worthVisiting.map((r) => r.id),
    note: `${worthVisiting.length} of ${rows.length} listings are worth a visit slot now. 'ask-first' ones can be promoted once the open question is answered in writing.`,
    duplicates: dupes,
    rows,
  };
}

// ---------- agreement reader ----------
const num = (m: RegExpMatchArray | null, i = 1) => (m && m[i] ? Number(m[i]) : null);

export function reviewAgreement(text: string, listing?: Listing) {
  const t = text.replace(/\s+/g, " ");
  const noticeMonths = num(t.match(/(\d+)\s*months?'?s?\s*(?:written\s*)?notice/i)) ?? num(t.match(/notice[^.]{0,30}?(\d+)\s*months?/i));
  const periodMonths = num(t.match(/agreement period (?:is|of)\s*(\d+)\s*months?/i)) ?? num(t.match(/(\d+)[- ]months? (?:agreement|tenancy|term)/i));
  const hikePct = num(t.match(/revise rent by\s*(\d+)\s*%/i)) ?? num(t.match(/(\d+)\s*%\s*(?:rent )?(?:increase|hike|escalation)/i));
  const hikeAfter = num(t.match(/after\s*(\d+)\s*months/i));
  const lockIn = num(t.match(/(\d+)[- ]months?\s*lock[- ]?in/i)) ?? listing?.lockInMonths ?? null;
  const paintingMonths = num(t.match(/(\d+)\s*months?'?s?\s*rent[^.]{0,40}painting/i)) ?? listing?.paintingMonths ?? null;
  const rent = listing?.rent ?? null;

  const findings: Array<{ severity: Severity; clause: string; plainEnglish: string; ask: string; suggestedChange?: string }> = [];

  if (lockIn != null && periodMonths != null && lockIn >= periodMonths) {
    findings.push({
      severity: "high",
      clause: `${lockIn}-month lock-in + ${noticeMonths ?? "?"}-month notice + ${periodMonths}-month agreement`,
      plainEnglish:
        `These contradict each other. If you're locked in for ${lockIn} of ${periodMonths} months, the "${noticeMonths ?? 1} month notice" gives you no real exit. ` +
        `You'd owe the rent for the whole term if you leave early, and the notice clause could be read either way.`,
      ask: "If I need to leave after 6 months, what exactly do I owe: one month's rent, or the rest of the term?",
      suggestedChange: "Lock-in of 3-6 months at most, and after it, either side may end the agreement on 1 month's notice.",
    });
  }
  if (hikePct != null && hikeAfter != null && periodMonths != null && hikeAfter < periodMonths) {
    const extra = rent ? Math.round(rent * (hikePct / 100) * (periodMonths - hikeAfter)) : null;
    findings.push({
      severity: "high",
      clause: `Rent revision of ${hikePct}% after ${hikeAfter} months`,
      plainEnglish:
        `The rent can rise inside an ${periodMonths}-month agreement. ${extra ? `That's about ${inr(extra)} extra over the remaining ${periodMonths - hikeAfter} months.` : ""} ` +
        `Rent changes normally happen at renewal, not mid-term, and ${hikePct}% is high next to the commonly seen ~5%.`,
      ask: "Can the rent be fixed for the full 11 months, with any increase only at renewal?",
      suggestedChange: "Rent fixed for the agreement period; any increase at renewal, capped at 5%.",
    });
  }
  if (paintingMonths) {
    findings.push({
      severity: "medium",
      clause: `${paintingMonths} months' rent deducted for painting on vacating`,
      plainEnglish:
        `A flat deduction${rent ? ` of ${inr(rent * paintingMonths)}` : ""} whatever the condition of the walls. Normal wear and tear is usually the landlord's cost.`,
      ask: "Is this deducted even if I leave the walls clean?",
      suggestedChange: "Deduct only for damage beyond normal wear and tear, at actual cost against a bill, with photos at move-in.",
    });
  }
  if (noticeMonths != null && !/landlord[^.]{0,60}notice|owner[^.]{0,60}(?:give|serve)[^.]{0,20}notice|vacate[^.]{0,40}owner/i.test(t))
    findings.push({
      severity: "medium",
      clause: "Notice period binds only the tenant",
      plainEnglish: "Nothing says how much notice the owner must give before asking you to leave.",
      ask: "How much notice will the owner give if they want the flat back?",
      suggestedChange: "Make the notice period mutual (1 month each way, after the lock-in).",
    });
  if (!/refund|return/i.test(t))
    findings.push({
      severity: "medium",
      clause: "No deposit refund clause in the draft",
      plainEnglish: "The draft doesn't say when the deposit comes back or what can be deducted from it.",
      ask: "Within how many days of vacating is the deposit refunded, and against what deductions?",
      suggestedChange: "Refund within 15-30 days of handing back the keys; deductions only with bills.",
    });
  if (!/maintenance/i.test(t))
    findings.push({
      severity: "low",
      clause: "Maintenance not in the draft",
      plainEnglish: "The monthly maintenance isn't written down anywhere, so the amount (or any increase) isn't capped.",
      ask: "What is the exact maintenance amount, and can it be written into the agreement?",
    });
  if (listing?.lockInMonths && !/lock[- ]?in/i.test(text))
    findings.push({
      severity: "medium",
      clause: "Listing mentioned a lock-in; the draft is silent",
      plainEnglish: "The listing says there's a lock-in but the draft doesn't mention it. It might be added later, or enforced verbally.",
      ask: "Is the lock-in in the agreement? If not, can you confirm there is none?",
    });

  const exitScenarios =
    rent && lockIn
      ? [3, 6, 9].filter((m) => m < lockIn).map((m) => ({
          leaveAfterMonths: m,
          worstCaseIfLockInEnforced: Math.round((lockIn - m) * rent + (paintingMonths ?? 0) * rent),
        }))
      : [];

  return {
    parsed: { noticeMonths, periodMonths, lockInMonths: lockIn, hikePct, hikeAfterMonths: hikeAfter, paintingMonths },
    findings,
    exitScenarios,
    disclaimer:
      "This is a plain-language read of the text, not legal advice. For a deposit this size, consider having a lawyer or a trusted local look at the final draft before signing.",
  };
}