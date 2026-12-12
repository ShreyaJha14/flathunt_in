import type { Listing, Profile } from "./data.js";
import { commuteMins, findDuplicates, flagsFor, inr } from "./analysis.js";

// Listing detective: collects *signals* that a listing is duplicated, stale, bait or a broker
// posing as an owner. It never says "fake" or "real": photos and text cannot prove who owns a
// flat. It says how much to doubt, why, and which proof would settle it.

export interface Signal {
  code: string;
  weight: number;
  detail: string;
}

export function investigate(l: Listing, all: Listing[], p: Profile) {
  const signals: Signal[] = [];
  const inFavour: string[] = [];
  const group = findDuplicates(all).find((g) => g.ids.includes(l.id));
  const flags = flagsFor(l, p);
  const has = (code: string) => flags.some((f) => f.code === code);
  const staleFlag = flags.find((f) => f.code === "stale");

  if (group) {
    const others = group.ids.filter((id) => id !== l.id);
    const members = group.ids.map((id) => all.find((x) => x.id === id)!);
    if (group.likelySource !== l.id) {
      signals.push({
        code: "photo-repost",
        weight: 30,
        detail: `Same photo set as ${others.join(", ")}. ${group.likelySource} looks closer to the source, so this is probably a re-post.`,
      });
    } else {
      signals.push({
        code: "photo-reused-elsewhere",
        weight: 10,
        detail: `Its photos also appear under ${others.join(", ")}. Either someone copied them or this is also a re-post. Photos can't tell which.`,
      });
    }
    const rents = members.map((m) => m.rent);
    const spread = Math.max(...rents) - Math.min(...rents);
    if (spread > 0)
      signals.push({
        code: "price-differs-across-posts",
        weight: 10,
        detail: `The same flat is advertised at different rents (spread ${inr(spread)}). At least one price is not the owner's.`,
      });
  } else if (l.photoSet) {
    inFavour.push("Its photo set doesn't appear in any other saved listing.");
  }

  if (!l.photoSet)
    signals.push({ code: "no-photos", weight: 10, detail: "No photos saved, so nothing to compare or verify." });

  if (has("broker-as-owner"))
    signals.push({
      code: "broker-claims-owner",
      weight: 25,
      detail: "A broker's message says 'one owner' while also charging brokerage. The poster isn't the owner.",
    });
  if (has("token-pressure"))
    signals.push({
      code: "token-pressure",
      weight: 35,
      detail: `Asks for ${l.tokenAsked ? inr(l.tokenAsked) : "a token"} before a visit. This is the classic pattern in rental fraud.`,
    });
  if (staleFlag)
    signals.push({
      code: "stale",
      weight: staleFlag.severity === "high" ? 25 : 10,
      detail: `Posted ${l.postedDaysAgo} days ago. Stale listings are often already rented, or kept up as bait to collect enquiries.`,
    });
  if (has("ambiguous-date"))
    signals.push({ code: "ambiguous-date", weight: 10, detail: "'Available from the 1st' with no month. Can't tell if the date has already passed." });
  if (has("commute-claim") && l.distanceKm != null && l.claimedCommuteMins != null)
    signals.push({
      code: "commute-claim",
      weight: 15,
      detail: `Claims ${l.claimedCommuteMins} min to the office; at ${p.commuteHours.morning}:00 it's about ${commuteMins(l.distanceKm, p.commuteHours.morning)} min. The listing is stretching the truth.`,
    });
  if (l.maintenance == null && l.depositMonths == null)
    signals.push({ code: "terms-undisclosed", weight: 5, detail: "Neither maintenance nor deposit is stated, so the real price is unknown." });

  if (l.posterType === "owner" && !group && l.postedDaysAgo <= 21)
    inFavour.push("Posted by the owner directly, recently, with no copies elsewhere. This lowers doubt but is not proof.");

  const score = Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
  const level = score >= 60 ? "high" : score >= 30 ? "medium" : "low";

  const nextProofs = [
    "Ask for the owner's name plus a recent electricity bill or property-tax receipt in the same name.",
    "Ask for a live video walk-through of the flat today (not recorded photos).",
  ];
  if (group) nextProofs.push(`Ask both posters for the owner's phone number. If ${group.ids.join(" and ")} lead to different 'owners', one is a broker.`);
  if (staleFlag) nextProofs.push("Ask: 'Is it available today, and from which exact date and month?'");
  if (signals.some((s) => s.code === "token-pressure")) nextProofs.push("Do not pay anything before the visit and the ownership check.");

  return {
    listingId: l.id,
    title: l.title,
    poster: l.posterType,
    source: l.source,
    suspicion: { level, score },
    signals,
    inFavour,
    duplicateGroup: group ? { ids: group.ids, likelySource: group.likelySource } : null,
    nextProofs,
    caveat: "A lead, not a verdict. Photos and text can't prove who owns a flat; only documents and a visit can.",
  };
}
