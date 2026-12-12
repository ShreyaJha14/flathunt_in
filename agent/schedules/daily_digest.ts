import { defineSchedule } from "eve/schedules";
import { newListingsDigest } from "../lib/digest.js";
import { deliver } from "../lib/notify.js";

// Every morning: which flats posted since yesterday are worth a look.
// Handler form on purpose: a markdown schedule discards the agent's reply, so it could not reach him.
// The digest is built in code (no model call), and nothing is sent on days with no match.
export default defineSchedule({
  cron: "0 8 * * *",
  timezone: "Asia/Kolkata",
  async run() {
    const digest = newListingsDigest({ sinceDays: 1 });
    if (!digest.worthSending) return;
    await deliver("Flat Hunt: new listings", digest.text);
  },
});