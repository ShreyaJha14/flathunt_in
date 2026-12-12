import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../../../lib/data.js";
import { allListings as listings } from "../../../lib/incoming.js";
import { investigate } from "../../../lib/detective.js";

export default defineTool({
  description:
    "Collect fraud/duplicate/staleness signals for one saved listing, or for all of them when listingId is omitted (sorted most suspicious first). Returns signals with weights, evidence in favour, the duplicate group, and the proofs to ask for. A lead, not a verdict.",
  inputSchema: z.object({ listingId: z.string().optional().describe("Listing id, e.g. 'D'. Omit to investigate every saved listing.") }),
  async execute({ listingId }) {
    if (listingId) {
      const l = listings.find((x) => x.id.toLowerCase() === listingId.toLowerCase());
      if (!l) return { error: `No listing '${listingId}'. Known: ${listings.map((x) => x.id).join(", ")}` };
      return { results: [investigate(l, listings, profile)] };
    }
    const results = listings.map((l) => investigate(l, listings, profile)).sort((a, b) => b.suspicion.score - a.suspicion.score);
    return { results };
  },
});