import { defineTool } from "eve/tools";
import { z } from "zod";
import { profile } from "../lib/data.js";
import { allListings as listings } from "../lib/incoming.js";
import { inr } from "../lib/analysis.js";

// Builds a polite draft for the renter to read. It does NOT send anything and
// never commits to payment, dates or terms. Sending is a separate step through
// `send_message`, which always pauses for approval.
const scenarios = ["decline-token", "ask-ownership-proof", "ask-restriction", "ask-missing-terms", "confirm-availability"] as const;

export default defineTool({
  description:
    "Draft (not send) a polite message to a broker or owner: decline a token request, ask for ownership proof, ask whether two working professionals sharing is OK, ask for missing terms (maintenance, deposit, lock-in, brokerage), or confirm availability and date. Show the draft to the renter; only call send_message after they approve the exact text.",
  inputSchema: z.object({
    scenario: z.enum(scenarios),
    listingId: z.string().optional().describe("Listing id, e.g. 'G'"),
    language: z.enum(["en", "hinglish"]).default("en"),
  }),
  async execute({ scenario, listingId, language }) {
    const l = listingId ? listings.find((x) => x.id.toLowerCase() === listingId.toLowerCase()) : undefined;
    if (listingId && !l) return { error: `No listing '${listingId}'. Known: ${listings.map((x) => x.id).join(", ")}` };
    const flat = l ? `the ${l.bhk}BHK (${inr(l.rent)}/month)` : "the flat";
    const hi = language === "hinglish";

    const missing: string[] = [];
    if (l?.maintenance == null) missing.push(hi ? "exact monthly maintenance aur usme kya included hai" : "the exact monthly maintenance and what it covers");
    if (l?.depositMonths == null) missing.push(hi ? "deposit kitne months ka hai aur refund kitne din me" : "deposit amount and refund timeline after vacating");
    if (l?.brokerageMonths == null && l?.posterType !== "owner") missing.push(hi ? "brokerage kitni hai aur kaun dega" : "brokerage and who pays it");
    missing.push(hi ? "lock-in aur notice period (dono taraf se)" : "lock-in and notice period (each way)");
    missing.push(hi ? "exact possession date (month ke saath)" : "the exact possession date, with the month");

    const drafts: Record<(typeof scenarios)[number], string> = {
      "decline-token": hi
        ? `Namaste, ${flat} me interest hai. Flat dekhe bina aur owner ka ownership proof (electricity bill ya property tax receipt) dekhe bina main token nahi de sakta. Visit ke baad sab theek laga to booking amount ke baare me baat kar sakte hain, owner ke bank account me transfer aur written receipt ke saath jo deposit me adjust ho. Kya hum visit fix kar sakte hain?`
        : `Hello, I'm interested in ${flat}. I'm not able to pay a token before seeing the flat and the owner's proof of ownership (a recent electricity bill or property tax receipt). If everything checks out after the visit, we can discuss a booking amount, paid by bank transfer to the owner's account against a written receipt that is adjustable against the deposit. Could we fix a time for a visit?`,
      "ask-ownership-proof": hi
        ? `Namaste, ${flat} ke liye owner ka naam aur ownership ka proof (recent electricity bill ya property tax receipt) share kar sakte hain? Visit se pehle verify karna chahta hoon.`
        : `Hello, regarding ${flat}: could you share the owner's name and a proof of ownership (a recent electricity bill or property tax receipt)? I'd like to verify it before visiting.`,
      "ask-restriction": hi
        ? `Namaste, ${flat} ke liye: hum do working professionals (ek college friend ke saath) shift hona chahte hain. Kya ye aapko manzoor hai? Agar haan, to kya ye written me confirm kar sakte hain?`
        : `Hello, regarding ${flat}: two working professionals (me and a college friend) would like to rent it. Would that be acceptable to you? If yes, could you confirm in writing?`,
      "ask-missing-terms": hi
        ? `Namaste, ${flat} ke liye kuch details chahiye:\n${missing.map((m, i) => `${i + 1}. ${m}`).join("\n")}\nThank you.`
        : `Hello, before I plan a visit to ${flat}, could you confirm:\n${missing.map((m, i) => `${i + 1}. ${m}`).join("\n")}\nThank you.`,
      "confirm-availability": hi
        ? `Namaste, ${flat} abhi bhi available hai? Kis exact date se (month ke saath) possession milega? ${profile.name} ek weekend ke liye city aa raha hai, uske hisaab se visit plan karna hai.`
        : `Hello, is ${flat} still available today? From which exact date (with month) can I take possession? I'm visiting the city for one weekend and would like to plan a visit.`,
    };

    return {
      draft: drafts[scenario],
      sent: false,
      note: "Draft only. Show it to the renter. To send, call send_message after they approve the exact text. The draft makes no payment or date commitments.",
    };
  },
});