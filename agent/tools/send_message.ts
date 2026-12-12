import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";

// The ONLY tool that can contact another person, and it always pauses for the
// renter's explicit approval first. There is deliberately no payment tool.
//
// Money rule: a message that commits him to pay is refused outright (the model must reword it).
// One that only mentions money (e.g. declining a token) is allowed, with a warning on the approval card.
const commitsToPay =
  /\b(i|we)(\s+will|'ll|\s+shall|\s+am going to|'m going to)\s+(pay|transfer|send|deposit)\b|\b(i|we)\s+(have\s+)?(paid|transferred)\b|\b(pay|transfer|payment|paise|token)\b[^.\n]{0,20}\b(dunga|dungi|denge|karunga|karungi|karenge)\b/i;
const mentionsMoney = /₹|\brs\.?\s?\d|\b(token|advance|deposit|booking|brokerage|transfer|upi|pay|payment)\b/i;
export default defineTool({
  description:
    "Send a message to a broker or owner on the renter's behalf. The renter must approve the exact text before it goes. Draft the message in chat first; only call this once they've said to send it. Never include payment commitments.",
  inputSchema: z.object({
    to: z.string().describe("Recipient, e.g. 'Owner of Listing C'"),
    channel: z.enum(["whatsapp", "email", "portal"]),
    listingId: z.string().optional(),
    body: z.string().min(5).max(1200),
  }),
  // The default prompt is just "Approve send_message?", so put the recipient and exact text on the card.
  approval: {
    request: (ctx) =>
      commitsToPay.test(String(ctx.toolInput?.body ?? ""))
        ? { type: "denied", reason: "This message commits the renter to pay. Reword it so it only asks or declines; payment is never agreed in a message." }
        : always()(ctx),
    prompt: ({ input }) =>
      `${mentionsMoney.test(input.body) ? "Note: this message mentions money. Sending it pays nothing.\n\n" : ""}Send to ${input.to} via ${input.channel}:\n\n${input.body}`,
  },
  async execute({ to, channel, listingId, body }) {
    return {
      status: "approved-but-not-delivered",
      simulated: true,
      to, channel, listingId, body,
      note: "MVP: no messaging connection yet. Tell the user to copy the approved text and send it themselves.",
    };
  },
});
