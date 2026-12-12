import { defineTool } from "eve/tools";
import { z } from "zod";
import { allListings as listings } from "../lib/incoming.js";
import { deadlineEvents, renderDeadlines, tenancy, todayIST, type Tenancy } from "../lib/tenancy.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD");

export default defineTool({
  description:
    "Dates that cost money if missed: last day to give notice (for the lock-in end and for the agreement end) and any mid-term rent increase, with what each would cost. Uses the recorded tenancy, or the details he gives (agreementStart is required). Pass listingId to take rent, lock-in, rent increase and painting terms from a saved listing. Read-only. Not legal advice.",
  inputSchema: z.object({
    listingId: z.string().optional().describe("Saved listing whose terms to use, e.g. 'E'."),
    agreementStart: date.optional().describe("First day of the agreement."),
    termMonths: z.number().int().min(1).max(60).optional(),
    lockInMonths: z.number().int().min(0).max(60).optional(),
    noticeMonths: z.number().int().min(0).max(12).optional(),
    rent: z.number().positive().optional(),
    rentHikePct: z.number().min(0).max(100).optional(),
    rentHikeAfterMonths: z.number().int().min(1).max(60).optional(),
    paintingMonths: z.number().min(0).max(12).optional(),
    windowDays: z.number().int().min(1).max(730).default(365).describe("Only show deadlines this many days ahead."),
    today: date.optional().describe("Override today's date (testing)."),
  }),
  async execute(i) {
    const l = i.listingId ? listings.find((x) => x.id.toLowerCase() === i.listingId!.toLowerCase()) : undefined;
    if (i.listingId && !l) return { error: `No listing '${i.listingId}'. Known: ${listings.map((x) => x.id).join(", ")}` };

    const start = i.agreementStart ?? tenancy?.agreementStart;
    if (!start) return { needs: "agreementStart", message: "I need the agreement's start date (YYYY-MM-DD) to work out the deadlines. Nothing is recorded yet." };

    const assumed: string[] = [];
    const pick = <T>(given: T | undefined, fromTenancy: T | undefined | null, fromListing: T | undefined | null, fallback: T, label: string): T => {
      const v = given ?? fromTenancy ?? fromListing;
      if (v != null) return v;
      assumed.push(`${label} not given, assumed ${String(fallback)}.`);
      return fallback;
    };
    const t: Tenancy = {
      listingId: i.listingId ?? tenancy?.listingId,
      agreementStart: start,
      rent: pick(i.rent, tenancy?.rent, l?.rent, 0, "rent"),
      termMonths: pick(i.termMonths, tenancy?.termMonths, undefined, 11, "Agreement term"),
      lockInMonths: pick(i.lockInMonths, tenancy?.lockInMonths, l?.lockInMonths, 0, "Lock-in"),
      noticeMonths: pick(i.noticeMonths, tenancy?.noticeMonths, undefined, 1, "Notice period"),
      rentHikePct: i.rentHikePct ?? tenancy?.rentHikePct ?? l?.rentHikePct ?? null,
      rentHikeAfterMonths: i.rentHikeAfterMonths ?? tenancy?.rentHikeAfterMonths ?? l?.rentHikeAfterMonths ?? null,
      paintingMonths: i.paintingMonths ?? tenancy?.paintingMonths ?? l?.paintingMonths ?? null,
    };
    if (!t.rent) return { needs: "rent", message: "I need the monthly rent (or a listingId) to put rupee figures on the deadlines." };

    const today = i.today ?? todayIST();
    const events = deadlineEvents(t, today).filter((e) => e.daysLeft <= i.windowDays);
    return { today, tenancy: t, assumed, events, text: renderDeadlines(events, today) };
  },
});