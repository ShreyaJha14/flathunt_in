import { defineTool } from "eve/tools";
import { z } from "zod";
import { commuteMins, isPeak, ROAD_FACTOR, PEAK_KMPH, OFFPEAK_KMPH } from "../lib/analysis.js";

export default defineTool({
  description:
    "Estimate one-way commute minutes for a distance at a given departure hour (24h). Distance alone is misleading; peak vs off-peak changes it 2x. Rough heuristic, not live traffic.",
  inputSchema: z.object({
    distanceKm: z.number().positive().describe("Map-pin distance to the office in km"),
    departHour: z.number().int().min(0).max(23),
  }),
  async execute({ distanceKm, departHour }) {
    return {
      oneWayMins: commuteMins(distanceKm, departHour),
      peak: isPeak(departHour),
      method: `road distance = ${ROAD_FACTOR}x pin distance; ${PEAK_KMPH} km/h at peak, ${OFFPEAK_KMPH} km/h off-peak. Heuristic. Verify with a maps app at the real hour.`,
    };
  },
});
