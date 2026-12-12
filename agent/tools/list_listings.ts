import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../lib/data.js";
import { allListings as listings } from "../lib/incoming.js";

export default defineTool({
  description:
    "List the saved listings (raw facts as saved) and the renter's profile (budget, BHK needed, commute hours, etc). Start here to see what exists.",
  inputSchema: z.object({}),
  async execute() {
    return {
      profile,
      listings: listings.map((l) => ({
        id: l.id,
        title: l.title,
        source: l.source,
        postedDaysAgo: l.postedDaysAgo,
        text: l.text,
      })),
    };
  },
});
