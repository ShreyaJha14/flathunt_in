import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../../../lib/data.js";
import { allListings as listings } from "../../../lib/incoming.js";
import { planWeekend } from "../../../lib/planner.js";

const hhmm = z.string().regex(/^\d{1,2}:\d{2}$/, "use HH:MM, 24h");

export default defineTool({
  description:
    "Build the weekend visit plan: ordered stops per day with arrive/depart times, travel between flats, lunch, per-flat questions and on-site checks, flats held back (ask-first) and flats that don't fit. Omit listingIds to plan the shortlist's visit list. Times are proposals; travel is a heuristic. Never do this scheduling yourself.",
  inputSchema: z.object({
    listingIds: z.array(z.string()).optional().describe("Flats in priority order. Omit to use the shortlist visit list."),
    maxVisits: z.number().int().min(1).max(8).default(6),
    visitMins: z.number().int().min(15).max(120).default(45),
    dayStart: hhmm.default("09:30"),
    dayEnd: hhmm.default("18:00").describe("End of Saturday"),
    lastDayEnd: hhmm.default("16:00").describe("End of the last day (he travels home)"),
    days: z.union([z.literal(1), z.literal(2)]).default(2),
    lunchAt: hhmm.default("13:00"),
    lunchMins: z.number().int().min(0).max(120).default(60),
  }),
  async execute(input) {
    return planWeekend(listings, profile, input);
  },
});