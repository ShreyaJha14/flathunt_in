import { defineTool } from "eve/tools";
import { z } from "zod";
import { allListings as listings } from "../lib/incoming.js";
import { findDuplicates } from "../lib/analysis.js";

export default defineTool({
  description:
    "Find saved listings that are the same flat advertised more than once (same photos, near-identical text) and say which looks closest to the source. Photos cannot prove ownership, so the answer is a lead, not a verdict.",
  inputSchema: z.object({}),
  async execute() {
    const groups = findDuplicates(listings);
    return { groups, message: groups.length ? undefined : "No duplicates found." };
  },
});
