// Delivery for scheduled messages. A scheduled run has no chat to reply into, so the digest and
// reminders go out through an incoming webhook (Slack, Discord, or any URL that accepts JSON)
// and/or a Telegram chat. With neither configured they are written to the server log, so nothing
// silently disappears. Settings come from the environment (never hard-coded): NOTIFY_WEBHOOK_URL,
// and TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID.

type Env = { process?: { env?: Record<string, string | undefined> } };

export async function deliver(subject: string, text: string): Promise<{ via: string; ok: boolean }> {
  const env = (globalThis as Env).process?.env ?? {};
  const message = `${subject}\n${text}`;
  // `text` is what Slack reads and `content` is what Discord reads; each ignores the other.
  const targets: Array<{ via: string; url: string; body: object }> = [];
  if (env.NOTIFY_WEBHOOK_URL) targets.push({ via: "webhook", url: env.NOTIFY_WEBHOOK_URL, body: { text: message, content: message } });
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID)
    targets.push({ via: "telegram", url: `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, body: { chat_id: env.TELEGRAM_CHAT_ID, text: message } });

  if (!targets.length) {
    console.log(`[flat-hunt] ${message}`);
    return { via: "log", ok: true };
  }
  let ok = true;
  for (const t of targets) {
    try {
      const res = await fetch(t.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(t.body),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) console.error(`[flat-hunt] ${t.via} returned ${res.status}`);
      ok &&= res.ok;
    } catch (err) {
      console.error(`[flat-hunt] ${t.via} failed:`, err instanceof Error ? err.message : err);
      ok = false;
    }
  }
  return { via: targets.map((t) => t.via).join("+"), ok };
}
