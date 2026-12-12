import { defineSchedule } from "eve/schedules";
import { deliver } from "../lib/notify.js";
import { deadlineEvents, dueReminders, renderDeadlines, tenancy, todayIST } from "../lib/tenancy.js";

// Every morning: remind him before a lock-in, notice or rent-hike date, at 30, 14, 7, 3, 1 and 0 days out.
// Quiet until a tenancy is recorded in lib/tenancy.ts, and quiet on days with nothing due.
export default defineSchedule({
  cron: "0 9 * * *",
  timezone: "Asia/Kolkata",
  async run() {
    if (!tenancy) return;
    const today = todayIST();
    const due = dueReminders(deadlineEvents(tenancy, today));
    if (!due.length) return;
    await deliver("Flat Hunt: rental deadline", renderDeadlines(due, today));
  },
});