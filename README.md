# Flat Hunt
Team - Wexler

**A tenant-side assistant that cuts through listings, brokers and fine print for someone moving to a new city.**

Built with [eve](https://www.npmjs.com/package/eve) for the brief *"Problem 36: The Flat Hunt"*. The test persona is Arjun, moving from Chandigarh to Bengaluru on a budget of about ₹30,000 a month, sharing a 2BHK with a friend, with one weekend to visit. All listings, people and portals in the sample data are fictional.

![Flat Hunt web chat](image.png)

## Overview

Renting in a new city means a big decision about a place you don't know, made through people whose incentives are not yours. Listings are duplicated or stale, "10 minutes away" depends on the hour, and deposit, brokerage and painting charges turn a ₹27,000 flat into a much bigger number.

Flat Hunt works for the renter. It never pays anyone, and it never messages anyone without the renter approving the exact text. The final choice always stays with the renter.

## What it does

- **Shortlists** flats: visit, visit-with-caveats, ask-first or skip, with reasons and an ordered visit list.
- **Works out the true cost** of a flat: rent, maintenance, brokerage, painting, rent hikes, upfront cash, and commute at his actual hours.
- **Spots duplicates and pressure tactics** in listings and in pasted or forwarded broker messages (token demands, brokers posing as owners, "no bachelors").
- **Reads rental agreements** in plain language: contradictory lock-in and notice clauses, mid-term hikes, deductions, and what leaving early would cost.
- **Drafts replies** to brokers and owners in English or Hinglish. Sending always pauses for approval.
- **Plans the visit weekend** and sends a daily digest of new listings plus reminders before notice and rent-hike dates.

It replies in the language you write in (English, Hindi, Hinglish or Kannada).

## How it is built

- **Tools** do the numbers. Costs, dates and clause checks are deterministic code in `agent/lib/`, not model arithmetic, and the answer quotes what the tools return.
- **Human approval** guards `send_message`. It shows the exact text, and a message that commits him to pay is refused. There is deliberately no payment tool.
- **Three read-only subagents** handle deep dives: `listing_detective` (is this real?), `agreement_reader` (what am I signing?) and `visit_planner` (weekend plan).
- **Skills** hold Bengaluru rental know-how and city deposit norms, loaded only when relevant.
- **Schedules** run a daily listings digest (08:00) and deadline reminders (09:00), both read-only.
- **Channels** reach the agent from web chat, Telegram, Slack and Discord, plus a no-model webhook that returns an instant verdict on a pasted message.

## Running the agent

You need Node.js 24, npm and a Groq API key. The tests need no key.

```bash
git clone <repo_url>
cd flathunt_in
npm i
cp .env.example .env.local
```

Start it:

```bash
npm run dev:web    # web chat at http://localhost:3000 (agent included)
npm run dev        # or the terminal chat UI
```

## Adding Slack

![Flat Hunt in Slack](slack-demo.png)

slack bot can be used by members to converse with the agent

```env
SLACK_BOT_TOKEN=xoxb-...
SLACK_SIGNING_SECRET=...
```

get this two slack bot token from `api.slack.com` run the agent and tunnel the request via ngrok (python3 scripts/slack_tunnel.py --port {port_of_agent}) to get https request url.
use this url to subscribe event to slack .

finally invite the bot with `/invite @<bot name>` and mention it, or DM it. Paste a broker message and ask for a verdict. Approvals show the exact text with buttons.

## Other channels

Each channel is a small file in `agent/channels/`. Variable names go in `.env.local`.

- **Telegram:** needs TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET_TOKEN and TELEGRAM_ALLOWED_USER_IDS. Point the bot's webhook at `https://<your-url>/eve/v1/telegram`.
- **Discord:** the `/ask` slash command, with DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN and DISCORD_PUBLIC_KEY. Use `https://<your-url>/eve/v1/discord` as the Interactions Endpoint URL.

- **Verdict webhook:** set `VERDICT_WEBHOOK_SECRET`, then:
  ```bash
  curl -X POST http://localhost:2000/eve/v1/verdict \
    -H "x-verdict-secret: $VERDICT_WEBHOOK_SECRET" \
    -H "content-type: application/json" \
    -d '{"text":"Available from 1st sir, pay ₹10,000 token today to block it"}'
  ```
- **Scheduled messages:** set `NOTIFY_WEBHOOK_URL`, or `TELEGRAM_BOT_TOKEN` with `TELEGRAM_CHAT_ID`, to receive the digest and reminders. Without either, they are written to the server log.

## Example conversations

**Planning the visit weekend**

> **Arjun:** I have one weekend. Which flats should I see?
>
> **Agent:** See **H**, **B** and **E**. **H** (₹26,500 + ₹2,000 maintenance, ₹28,500 all-in) is the cleanest: 4-month deposit, 6-month lock-in, sharing professionals welcome. **B** (₹28,000) needs homework: the 10-month deposit is ₹2,80,000 and maintenance is not stated; ask for 3 to 5 months. **E** has an 11-month lock-in, a 10% hike after month 6 and a ₹54,000 painting deduction, so negotiate before signing. **C** and **G** are ask-first. **D** and **I** are re-posts of B. **A** and **J** are 1BHKs and cannot host your friend.

**A broker pushes for a token**

> **Arjun:** Broker says "pay ₹10,000 today to block it". Should I?
>
> **Agent:** No. Don't pay anything before seeing the flat and the owner's proof of ownership. Suggested reply: *"I'd like to see the flat and the owner's ownership proof first. If it checks out, we can discuss a booking amount by bank transfer to the owner's account against a written receipt."* A real flat survives a day. Want me to draft that? I will only send it if you approve.

## Limitations
it is not legal or financial advice.