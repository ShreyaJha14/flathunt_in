import { defineTool } from "eve/tools";
import { z } from "zod";
import { newListingsDigest } from "../lib/digest.js";

export default defineTool({
  description:
    "What's new: listings posted in the last N days (default 1) judged against what he already has: which match and are worth a look, which need checking first, which are duplicates, too small or skippable. The same logic as the daily digest, on demand. Read-only.",
  inputSchema: z.object({
    sinceDays: z.number().int().min(0).max(14).default(1).describe("How many days back counts as new."),
  }),
  async execute({ sinceDays }) {
    return newListingsDigest({ sinceDays });
  },
});