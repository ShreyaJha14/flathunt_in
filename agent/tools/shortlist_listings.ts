import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../lib/data.js";
import { allListings as listings } from "../lib/incoming.js";
import { shortlist } from "../lib/analysis.js";

export default defineTool({
  description:
    "Run every saved listing through duplicate detection, red flags, true cost and commute, then return a verdict per listing (visit / visit-with-caveats / ask-first / skip) and the ordered visit list. Use for 'which flats should I see', 'shortlist', or 'compare everything'. Restricted listings are shown with a warning, never silently dropped.",
  inputSchema: z.object({
    limit: z.number().int().min(1).max(12).default(6).describe("Max flats to put on the visit list"),
  }),
  async execute({ limit }) {
    return shortlist(listings, profile, limit);
  },
});
