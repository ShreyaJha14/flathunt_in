import type { Listing, Profile } from "./data.js";
import { OFFPEAK_KMPH, ROAD_FACTOR, flagsFor, shortlist } from "./analysis.js";

// Visit planner: fits flat visits into one weekend. Everything here is arithmetic and
// ordering, so it lives in code and the model only explains it.

export interface PlanOptions {
  /** Flats in priority order. Omit to use the shortlist's visit list. */
  listingIds?: string[];
  maxVisits: number;
  visitMins: number;
  /** "HH:MM" start of each day. */
  dayStart: string;
  /** "HH:MM" end of Saturday. */
  dayEnd: string;
  /** "HH:MM" end of the last day, earlier because he travels home. */
  lastDayEnd: string;
  days: 1 | 2;
  lunchAt: string;
  lunchMins: number;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const fmt = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
const MIN_LEG = 10; // parking, finding the building

/** Estimated weekend travel time between two flats, from distance + bearing relative to the office. */
export function legMins(a: Listing, b: Listing): { mins: number; estimated: boolean } {
  if (a.distanceKm == null || b.distanceKm == null) return { mins: 30, estimated: true };
  let km: number;
  let estimated = false;
  if (a.bearingDeg != null && b.bearingDeg != null) {
    const d = ((a.bearingDeg - b.bearingDeg) * Math.PI) / 180;
    km = Math.sqrt(Math.max(0, a.distanceKm ** 2 + b.distanceKm ** 2 - 2 * a.distanceKm * b.distanceKm * Math.cos(d)));
  } else {
    km = a.distanceKm + b.distanceKm; // no direction known: assume the route goes via the office
    estimated = true;
  }
  return { mins: Math.max(MIN_LEG, Math.round(((km * ROAD_FACTOR) / OFFPEAK_KMPH) * 60)), estimated };
}

interface Placed {
  listing: Listing;
  day: number;
  arrive: number;
  depart: number;
  travelFromPrev: number;
  lunchBefore: boolean;
  estimated: boolean;
}

function pack(order: Listing[], o: PlanOptions) {
  const placed: Placed[] = [];
  let travelTotal = 0;
  let day = 0;
  let t = toMin(o.dayStart);
  let prev: Listing | null = null;
  let lunchTaken = false;
  const lunchAt = toMin(o.lunchAt);
  const endOf = (d: number) => (d === o.days - 1 ? toMin(o.lastDayEnd) : toMin(o.dayEnd));
  const leftover: Listing[] = [];

  for (let i = 0; i < order.length; i++) {
    const l = order[i]!;
    for (;;) {
      const leg = prev ? legMins(prev, l) : { mins: 0, estimated: false };
      let arrive = t + leg.mins;
      let lunch = false;
      if (!lunchTaken && arrive >= lunchAt) {
        arrive += o.lunchMins;
        lunch = true;
      }
      if (arrive + o.visitMins <= endOf(day)) {
        placed.push({ listing: l, day, arrive, depart: arrive + o.visitMins, travelFromPrev: leg.mins, lunchBefore: lunch, estimated: leg.estimated });
        travelTotal += leg.mins;
        if (lunch) lunchTaken = true;
        t = arrive + o.visitMins;
        prev = l;
        break;
      }
      if (day + 1 >= o.days) {
        leftover.push(...order.slice(i));
        return { placed, travelTotal, leftover };
      }
      day += 1;
      t = toMin(o.dayStart);
      prev = null;
      lunchTaken = false;
    }
  }
  return { placed, travelTotal, leftover };
}

function* permutations<T>(xs: T[]): Generator<T[]> {
  if (xs.length <= 1) {
    yield xs.slice();
    return;
  }
  for (let i = 0; i < xs.length; i++) {
    const rest = [...xs.slice(0, i), ...xs.slice(i + 1)];
    for (const p of permutations(rest)) yield [xs[i]!, ...p];
  }
}

function greedyOrder(ls: Listing[]): Listing[] {
  const left = [...ls];
  const out: Listing[] = [left.shift()!];
  while (left.length) {
    const last = out[out.length - 1]!;
    left.sort((a, b) => legMins(last, a).mins - legMins(last, b).mins);
    out.push(left.shift()!);
  }
  return out;
}

function bestRoute(ls: Listing[], o: PlanOptions) {
  if (ls.length > 7) return pack(greedyOrder(ls), o);
  let best: ReturnType<typeof pack> | null = null;
  for (const perm of permutations(ls)) {
    const r = pack(perm, o);
    const cost = r.leftover.length * 10_000 + r.travelTotal;
    if (!best || cost < best.leftover.length * 10_000 + best.travelTotal) best = r;
  }
  return best ?? { placed: [], travelTotal: 0, leftover: [] as Listing[] };
}

const GENERIC_CHECKS = [
  "Run the taps and check water pressure; ask the supply schedule.",
  "Look for damp or seepage on ceilings and bathroom walls; check windows and ventilation.",
  "Check phone signal and broadband options in every room.",
  "Photograph furniture, appliances and any damage; get the list into the agreement.",
];

export function planWeekend(ls: Listing[], p: Profile, o: PlanOptions) {
  const sl = shortlist(ls, p, 12);
  const rowOf = (id: string) => sl.rows.find((r) => r.id === id);
  const byId = (id: string) => ls.find((l) => l.id.toLowerCase() === id.toLowerCase());

  const warnings: string[] = [];
  const assumptions = [
    `Each visit is ${o.visitMins} min; the first visit each day starts at ${o.dayStart}; lunch (${o.lunchMins} min) is taken around ${o.lunchAt}.`,
    `Travel between flats = straight-line distance x ${ROAD_FACTOR} at ${OFFPEAK_KMPH} km/h (weekend, off-peak), minimum ${MIN_LEG} min. A heuristic, not live traffic.`,
    "The starting point of each day (hotel, station) isn't known, so the first leg of each day isn't counted.",
    "Visit times are proposals. No owner has confirmed a slot yet.",
  ];

  let priority: Listing[];
  if (o.listingIds?.length) {
    priority = [];
    for (const id of o.listingIds) {
      const l = byId(id);
      if (!l) {
        warnings.push(`No listing '${id}'. Skipped.`);
        continue;
      }
      if (!priority.includes(l)) priority.push(l);
    }
  } else {
    priority = sl.visitList.map((id) => byId(id)!).filter(Boolean);
  }
  for (const l of priority) {
    const v = rowOf(l.id)?.verdict;
    if (v === "skip") warnings.push(`${l.id} is a 'skip' on the shortlist (${rowOf(l.id)?.reasons[0] ?? "see shortlist"}). It's in the plan only because it was asked for.`);
    if (v === "ask-first") warnings.push(`${l.id} is 'ask-first': don't spend a visit slot on it until the open question is answered.`);
  }
  if (priority.length > o.maxVisits) {
    warnings.push(`Asked for more than ${o.maxVisits} visits; keeping the first ${o.maxVisits} in priority order.`);
    priority = priority.slice(0, o.maxVisits);
  }

  // Drop the lowest-priority flats until the rest fit in the weekend window.
  let route: ReturnType<typeof pack> = { placed: [], travelTotal: 0, leftover: [] };
  for (let k = priority.length; k > 0; k--) {
    const attempt = bestRoute(priority.slice(0, k), o);
    route = { ...attempt, leftover: [...attempt.leftover, ...priority.slice(k)] };
    if (attempt.leftover.length === 0) break;
  }

  const dayNames = ["Saturday", "Sunday"];
  const stops = route.placed.map((s) => {
    const flags = flagsFor(s.listing, p);
    const asks = [...new Set(flags.filter((f) => f.ask).sort((a, b) => (a.severity === "high" ? 0 : 1) - (b.severity === "high" ? 0 : 1)).map((f) => f.ask!))].slice(0, 3);
    const tailored: string[] = [];
    if (flags.some((f) => f.code === "tenant-restriction")) tailored.push("Get 'two working professionals sharing is OK' confirmed in writing.");
    if (flags.some((f) => f.code === "big-deposit")) tailored.push("Ask the deposit refund timeline; get a receipt for any payment.");
    if (flags.some((f) => f.code === "lock-in" || f.code === "painting-deduction"))
      tailored.push("Ask for the agreement draft before you leave the city. Don't sign on the spot.");
    return {
      day: dayNames[s.day] ?? `Day ${s.day + 1}`,
      listingId: s.listing.id,
      title: s.listing.title,
      arrive: fmt(s.arrive),
      depart: fmt(s.depart),
      travelFromPreviousMins: s.travelFromPrev,
      travelEstimateIsRough: s.estimated,
      lunchBeforeThisStop: s.lunchBefore,
      verdict: rowOf(s.listing.id)?.verdict ?? null,
      askTheOwner: asks,
      checkOnSite: [...tailored, ...GENERIC_CHECKS],
    };
  });

  const days = [...new Set(stops.map((s) => s.day))].map((d) => ({ day: d, stops: stops.filter((s) => s.day === d) }));
  const heldBack = sl.rows
    .filter((r) => r.verdict === "ask-first" && !priority.some((l) => l.id === r.id))
    .map((r) => ({ listingId: r.id, why: r.reasons[0], flags: r.flags }));

  return {
    requested: priority.map((l) => l.id),
    scheduled: stops.length,
    days,
    totalTravelMins: route.travelTotal,
    notScheduled: route.leftover.map((l) => ({ listingId: l.id, why: "Doesn't fit in the weekend window. Drop it or extend the hours." })),
    heldBack,
    beforeYouTravel: [
      "Get each owner's slot confirmed in writing. Visit times above are proposals.",
      "Have the exact possession date (with month) and the total monthly figure confirmed for every flat you'll see.",
      "Weekend travel can't show you weekday peak traffic. Check each flat's route to the office in a maps app's typical-traffic view for 09:00 and 18:00.",
      "Pay nothing before the visit and the ownership check, whatever the broker says about the flat 'going today'.",
    ],
    warnings,
    assumptions,
  };
}
