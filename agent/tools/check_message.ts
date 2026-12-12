import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile, type Listing } from "../lib/data.js";
import { flagsFor } from "../lib/analysis.js";

export default defineTool({
  description:
    "Quick verdict on a pasted broker/owner message or listing text that isn't saved yet: token/advance pressure, restrictions, stale or vague dates, broker-posing-as-owner. Use whenever the user forwards a raw message.",
  inputSchema: z.object({
    text: z.string().min(3),
    fromBroker: z.boolean().default(true).describe("true if the sender is a broker or unknown"),
    postedDaysAgo: z.number().int().min(0).default(0),
    flatSeen: z.boolean().default(false).describe("true only if the renter has already visited the flat"),
  }),
  async execute({ text, fromBroker, postedDaysAgo, flatSeen }) {
    const l: Listing = {
      id: "msg", title: "pasted message", bhk: profile.bhkNeeded, rent: 0, maintenance: 0,
      depositMonths: null, brokerageMonths: null, source: "pasted", posterType: fromBroker ? "broker" : "owner",
      postedDaysAgo, distanceKm: null, claimedCommuteMins: null, photoSet: null, lockInMonths: null,
      paintingMonths: null, rentHikePct: null, rentHikeAfterMonths: null, tokenAsked: null, text,
    };
    const flags = flagsFor(l, profile, { flatSeen }).filter((f) => f.code !== "maintenance-unknown" || /maintenance/i.test(text));
    return {
      flags,
      safeToPay: false,
      note: "Never pay before seeing the flat and verifying the owner.",
      nextStep: flags.some((f) => f.code === "token-pressure")
        ? "Offer a draft reply with draft_message (scenario 'decline-token'). Show it first; send only after approval."
        : undefined,
    };
  },
});