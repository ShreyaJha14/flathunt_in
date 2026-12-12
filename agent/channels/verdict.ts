import { defineChannel, POST } from "eve/channels";
import { env } from "../lib/env.js";
import { quickVerdict } from "../lib/verdict.js";

// Webhook: POST a broker's message, get a verdict back as JSON. No model call, so it answers instantly.
// Works from an iPhone Shortcut, an Android automation, a WhatsApp-forwarding bridge, or curl:
//   curl -X POST https://your-app/eve/v1/verdict -H "x-verdict-secret: $VERDICT_WEBHOOK_SECRET" \
//        -H "content-type: application/json" -d '{"text":"pay 10000 token today to block it"}'
// Plain text bodies work too. Off until VERDICT_WEBHOOK_SECRET is set (environment variable name).

const MAX_CHARS = 4000;

/** Compare two strings without returning early at the first difference. */
const sameSecret = (a: string, b: string) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};

export default defineChannel({
  routes: [
    POST("/eve/v1/verdict", async (request) => {
      const secret = env("VERDICT_WEBHOOK_SECRET");
      if (!secret) return Response.json({ error: "The verdict webhook is not configured (set VERDICT_WEBHOOK_SECRET)." }, { status: 503 });
      const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
      const given = request.headers.get("x-verdict-secret") ?? bearer ?? "";
      if (!sameSecret(given, secret)) return Response.json({ error: "Unauthorized" }, { status: 401 });

      let text = "";
      let fromBroker = true;
      let postedDaysAgo = 0;
      const raw = await request.text();
      if ((request.headers.get("content-type") ?? "").includes("json")) {
        try {
          const body = JSON.parse(raw) as { text?: unknown; fromBroker?: unknown; postedDaysAgo?: unknown };
          text = typeof body.text === "string" ? body.text : "";
          if (typeof body.fromBroker === "boolean") fromBroker = body.fromBroker;
          if (typeof body.postedDaysAgo === "number" && body.postedDaysAgo >= 0) postedDaysAgo = Math.floor(body.postedDaysAgo);
        } catch {
          return Response.json({ error: "Body is not valid JSON." }, { status: 400 });
        }
      } else {
        text = raw;
      }
      text = text.trim();
      if (text.length < 3) return Response.json({ error: "Send the message in `text`." }, { status: 400 });
      if (text.length > MAX_CHARS) return Response.json({ error: `Message is over ${MAX_CHARS} characters.` }, { status: 413 });
      return Response.json(quickVerdict(text, { fromBroker, postedDaysAgo }));
    }),
  ],
});