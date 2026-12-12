const assert = {
  ok(v: unknown, msg?: string) { if (!v) throw new Error(msg ?? "assert.ok failed"); },
  equal(a: unknown, b: unknown, msg?: string) { if (a !== b) throw new Error(msg ?? `expected ${String(b)}, got ${String(a)}`); },
  deepEqual(a: unknown, b: unknown, msg?: string) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg ?? `deepEqual failed: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); },
};
import { listings, profile, type Listing } from "../agent/lib/data.js";
import { investigate } from "../agent/lib/detective.js";
import { legMins, planWeekend, type PlanOptions } from "../agent/lib/planner.js";

const opts: PlanOptions = { maxVisits: 6, visitMins: 45, dayStart: "09:30", dayEnd: "18:00", lastDayEnd: "16:00", days: 2, lunchAt: "13:00", lunchMins: 60 };
const get = (id: string) => listings.find((l) => l.id === id)!;

// --- detective ---
const d = investigate(get("D"), listings, profile);
assert.equal(d.duplicateGroup?.likelySource, "B");
assert.ok(d.signals.some((s) => s.code === "photo-repost"));
assert.ok(d.signals.some((s) => s.code === "broker-claims-owner"));
const g = investigate(get("G"), listings, profile);
assert.equal(g.suspicion.level, "high");
assert.ok(g.signals.some((s) => s.code === "token-pressure") && g.signals.some((s) => s.code === "stale"));
const e = investigate(get("E"), listings, profile);
assert.equal(e.suspicion.level, "low");
assert.ok(e.inFavour.length > 0);
const b = investigate(get("B"), listings, profile);
assert.ok(b.signals.some((s) => s.code === "photo-reused-elsewhere"));

// --- planner on the real fixtures: only B and E are visit-worthy ---
const p1 = planWeekend(listings, profile, opts);
assert.deepEqual(p1.requested.sort(), ["B", "E"]);
assert.equal(p1.scheduled, 2);
assert.ok(p1.heldBack.some((h) => h.listingId === "C") && p1.heldBack.some((h) => h.listingId === "G"));
assert.ok(!p1.requested.includes("D") && !p1.requested.includes("A"));

// --- planner with six flats: everything fits and travel is minimised ---
const clone = (src: Listing, id: string, bearing: number, km: number): Listing => ({ ...src, id, bearingDeg: bearing, distanceKm: km, photoSet: `ph-${id}`, text: `flat ${id} unique text number ${id}` });
const six = [clone(get("E"), "P1", 10, 4), clone(get("E"), "P2", 190, 5), clone(get("E"), "P3", 15, 5), clone(get("E"), "P4", 185, 4), clone(get("E"), "P5", 20, 3), clone(get("E"), "P6", 195, 6)];
const p6 = planWeekend(six, profile, { ...opts, listingIds: six.map((l) => l.id) });
assert.equal(p6.scheduled, 6, "six visits fit in two days");
assert.equal(p6.notScheduled.length, 0);
// opposite sides of the office are visited in clusters: the P1/P3/P5 side and the P2/P4/P6 side
const order = p6.days.flatMap((x) => x.stops.map((s) => s.listingId));
const side = (id: string) => (["P1", "P3", "P5"].includes(id) ? "N" : "S");
const switches = order.slice(1).filter((id, i) => side(id) !== side(order[i]!)).length;
assert.ok(switches <= 1, `route should cluster by side, got ${order.join(",")}`);
for (const day of p6.days) for (let i = 1; i < day.stops.length; i++) assert.ok(day.stops[i]!.arrive > day.stops[i - 1]!.depart);

// --- one short day: lowest-priority flats fall out ---
const tight = planWeekend(six, profile, { ...opts, listingIds: six.map((l) => l.id), days: 1, dayEnd: "13:00" });
assert.ok(tight.scheduled < 6 && tight.notScheduled.length === 6 - tight.scheduled);
assert.equal(tight.requested[0], "P1");

assert.ok(legMins(get("B"), get("B")).mins >= 10);
console.log("subagent logic checks passed");
console.log(JSON.stringify({ shortlistPlan: p1.days, six: p6.days.map((x) => ({ day: x.day, stops: x.stops.map((s) => `${s.arrive} ${s.listingId} (+${s.travelFromPreviousMins}m)`) })), totalTravelMins: p6.totalTravelMins }, null, 1));
