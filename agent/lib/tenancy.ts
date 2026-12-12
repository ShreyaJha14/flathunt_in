import { inr } from "./analysis.js";

// Deadline reminders: the dates in a signed agreement that cost money if missed.
// Dates are YYYY-MM-DD, handled in UTC so a deadline never shifts by timezone.

export interface Tenancy {
  /** Listing this agreement is for (optional, for display). */
  listingId?: string;
  rent: number;
  /** First day of the agreement. */
  agreementStart: string;
  termMonths: number;
  lockInMonths: number;
  /** Months of notice the tenant must give. */
  noticeMonths: number;
  rentHikePct?: number | null;
  rentHikeAfterMonths?: number | null;
  /** Months of rent deducted for painting on vacating. */
  paintingMonths?: number | null;
}

/**
 * The tenancy to remind about. null until he has signed: nothing to remind about, so the
 * schedule stays quiet. Fill this in (or ask in chat with `upcoming_deadlines`) after signing.
 */
export const tenancy: Tenancy | null = null;

/** Listing E / Agreement F as if signed, for tests and the README. Not active. */
export const exampleTenancy: Tenancy = {
  listingId: "E",
  rent: 27000,
  agreementStart: "2027-01-01",
  termMonths: 11,
  lockInMonths: 11,
  noticeMonths: 1,
  rentHikePct: 10,
  rentHikeAfterMonths: 6,
  paintingMonths: 2,
};

// ---------- date helpers ----------
const pad = (n: number) => String(n).padStart(2, "0");
function parse(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, day ?? 1));
}
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Add (or subtract) calendar months, clamping to the month's last day (31 Jan + 1 month = 28 Feb). */
export function addMonths(d: string, n: number): string {
  const dt = parse(d);
  const day = dt.getUTCDate();
  const target = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return iso(target);
}
export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const pretty = (d: string) => {
  const dt = parse(d);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
};

/** Today's date in India (the renter's calendar), whatever timezone the server runs in. */
export const todayIST = (now: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

// ---------- deadlines ----------
export interface DeadlineEvent {
  kind: "rent-hike" | "notice-deadline-lock-in" | "notice-deadline-term";
  date: string;
  daysLeft: number;
  severity: "high" | "medium";
  title: string;
  detail: string;
}

/** Days before a deadline on which a reminder is sent. */
export const REMINDER_OFFSETS = [30, 14, 7, 3, 1, 0];

export function deadlineEvents(t: Tenancy, today: string): DeadlineEvent[] {
  const out: DeadlineEvent[] = [];
  const lockEnd = addMonths(t.agreementStart, t.lockInMonths);
  const termEnd = addMonths(t.agreementStart, t.termMonths);
  const noticeS = `${t.noticeMonths} month${t.noticeMonths === 1 ? "" : "s"}`; // "1 month" / "2 months"
  const noticeOf = t.noticeMonths === 1 ? "1 month's" : `${t.noticeMonths} months'`; // "1 month's" / "2 months'"
  const push = (e: Omit<DeadlineEvent, "daysLeft">) => {
    const daysLeft = daysBetween(today, e.date);
    if (daysLeft >= 0) out.push({ ...e, daysLeft });
  };
  const paint = t.paintingMonths ? ` Expect about ${inr(t.rent * t.paintingMonths)} deducted for painting when you leave unless that clause is changed.` : "";

  if (t.lockInMonths < t.termMonths) {
    push({
      kind: "notice-deadline-lock-in",
      date: addMonths(lockEnd, -t.noticeMonths),
      severity: "high",
      title: `Last day to give ${noticeOf} notice to leave when your lock-in ends (${pretty(lockEnd)})`,
      detail: `Give written notice by this date to leave on ${pretty(lockEnd)}. Later than this, you'd pay for the extra notice period, about ${inr(t.rent * t.noticeMonths)} (${noticeS} of rent), or stay longer.${paint}`,
    });
  }
  push({
    kind: "notice-deadline-term",
    date: addMonths(termEnd, -t.noticeMonths),
    severity: "high",
    title: `Last day to give ${noticeOf} notice to leave when the agreement ends (${pretty(termEnd)})`,
    detail:
      `Give written notice by this date if you want to leave on ${pretty(termEnd)}. If you plan to stay, ask for the renewal terms (rent revision, lock-in) in writing before then.` +
      (t.lockInMonths >= t.termMonths ? " Your lock-in runs for the whole term, so there is no cheaper exit before this date." : "") +
      paint,
  });
  if (t.rentHikePct && t.rentHikeAfterMonths && t.rentHikeAfterMonths < t.termMonths) {
    const extra = Math.round(t.rent * (t.rentHikePct / 100));
    push({
      kind: "rent-hike",
      date: addMonths(t.agreementStart, t.rentHikeAfterMonths),
      severity: "medium",
      title: `Rent goes up ${t.rentHikePct}% on ${pretty(addMonths(t.agreementStart, t.rentHikeAfterMonths))}`,
      detail: `${inr(t.rent)} becomes ${inr(t.rent + extra)} (${inr(extra)}/month more, about ${inr(extra * (t.termMonths - t.rentHikeAfterMonths))} over the rest of the term). If you want to push back, do it before this date.`,
    });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

export const dueReminders = (events: DeadlineEvent[]) => events.filter((e) => REMINDER_OFFSETS.includes(e.daysLeft));

export function renderDeadlines(events: DeadlineEvent[], today: string): string {
  if (!events.length) return `No deadlines coming up as of ${pretty(today)}.`;
  const when = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);
  return [
    `Rental deadlines, ${pretty(today)}:`,
    ...events.map((e) => `• ${when(e.daysLeft)} (${pretty(e.date)}): ${e.title}. ${e.detail}`),
    "This is a reminder, not legal advice. Check your signed agreement for the exact wording.",
  ].join("\n");
}