import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../lib/data.js";
import { allListings as listings } from "../lib/incoming.js";
import { commuteFor, flagsFor, trueCost } from "../lib/analysis.js";

export default defineTool({
  description:
    "Deep-dive one saved listing: true cost over the stay (rent, maintenance, brokerage, painting, rent hikes, deposit locked), realistic commute at the renter's actual travel hours, and red flags with questions to ask. Use for any cost, commute or 'is this a good flat' question. Never do this arithmetic yourself.",
  inputSchema: z.object({ listingId: z.string().describe("Listing id, e.g. 'B'") }),
  async execute({ listingId }) {
    const l = listings.find((x) => x.id.toLowerCase() === listingId.toLowerCase());
    if (!l) return { error: `No listing '${listingId}'. Known: ${listings.map((x) => x.id).join(", ")}` };
    return { listing: l, cost: trueCost(l, profile), commute: commuteFor(l, profile), flags: flagsFor(l, profile) };
  },
});
