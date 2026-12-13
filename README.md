# Flat Hunt

A tenant-side assistant for someone moving to a new city. It is built on the [eve](https://www.npmjs.com/package/eve) agent framework and uses the Groq model `openai/gpt-oss-120b`. It shortlists listings, computes true move-in and monthly costs, flags duplicate listings and broker pressure tactics, reads rental agreements, and drafts replies. It never pays anyone, and it only sends a message after the renter approves the exact text.

The sample persona is Arjun, moving from Chandigarh to Bengaluru on a budget of about ₹30,000 a month. All listings, people and portals in the sample data are fictional.

## Demos

### Web Chat

![Flat Hunt web chat](image.png)

A Next.js chat UI that talks to the eve agent. It renders messages, tool calls and agent traces, and supports shareable session pages using sessionId (file structure)

### Slack Bot

![Flat Hunt in Slack](slack-demo.png)

 Users `@mention` the bot in a channel or DM it, and each thread is one session

### Discord Bot

![Flat Hunt in Discord](discord-demo.png)

 It exposes a single `/ask` slash command. Discord calls the agent. Where private users can chat with it.


Both slack and discord needs a public HTTPS URL, and `scripts/tunnel.py` creates one with ngrok.

## Tech Stack

- **Runtime / language:** Node.js ≥ 24, TypeScript, Python 3 (tunnel helper script only)
- **Agent framework:** eve
- **Model:** Groq via `@ai-sdk/groq`
- **Web:** Next.js 16, React 19, Tailwind CSS 4, shadcn/Radix UI, `streamdown`, `shiki`, `lucide-react`
- **Validation:** `zod`
- **Tooling:** `tsx`, `tsc`
- **Deployment config:** `vercel.ts` (`eve/vercel`)

## Project Structure

```
agent/
  agent.ts            Agent definition (model, context window)
  instructions.md     System instructions
  tools/              Tools: analyze_listing, shortlist_listings, find_duplicates,
                      estimate_commute, check_message, review_agreement,
                      draft_message, send_message, upcoming_deadlines, ...
  subagents/          Read-only specialists: listing_detective,
                      agreement_reader, visit_planner (each with its own tools/skills)
  skills/             rental-know-how, city-deposit-norms
  channels/           eve (web), telegram, slack, discord, verdict (webhook)
  schedules/          daily_digest (08:00 IST), deadline_reminders (09:00 IST)
  lib/                Deterministic logic: costs, analysis, tenancy dates,
                      digest, notifications, env helper, listing data
apps/web/             Next.js web chat UI
scripts/              Smoke tests and slack_tunnel.py
vercel.ts             Vercel/eve service routing
```

Cost, date and clause checks are plain code in `agent/lib/`, not model arithmetic. There is no payment tool.

## Local Setup & Running

### Prerequisites

- Node.js 24 or later, and npm
- A Groq API key
- For Slack: a Slack app, Python 3 and [ngrok](https://ngrok.com/)
- For Telegram or Discord: a bot 

### Install

```bash
git clone <repo_url>
cd flathunt_in
npm i
cp .env.example .env.local
```

fill required environment variable 

### Run the Agent

```bash
npm run dev:web    # http://localhost:3000 (agent included)
```

In a second terminal, expose the agent over HTTPS
```bash
python3 scripts/tunnel.py --port $PORT  # port is where agent is running
```
copy the https link to link the discord and slack bot in next step

To use the terminal chat UI instead, run `npm run dev`.

### Run the Slack bot

1. Create a Slack app and put `SLACK_BOT_TOKEN` and `SLACK_SIGNING_SECRET` in .env.local.
2. Start the agent from previous step 
3. HTTPS link of ngrok is used in interaction with slack bot
4. Use the resulting ngrok URL + /eve/v1/slack as the Slack event subscription request URL.
5. Invite the bot with /invite @Hunter, then mention it or DM it.(Hunter is bot name)

### Run the Discord bot

1. Set `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN` and `DISCORD_PUBLIC_KEY` in .env.local.
2. Start the agent
3. Expose it over HTTPS, for example with the tunnel script
4. Set https://\<url>/eve/v1/discord as the Interactions Endpoint URL in the Discord developer portal.
5. Invite the bot to a private server and use `/ask`.

### Other channels

- **Telegram:** set the four `TELEGRAM_*` variables and point the bot webhook at https://\<url>/eve/v1/telegram.
- **Verdict webhook** (no model call):
  ```bash
  curl -X POST http://localhost:2000/eve/v1/verdict \
    -H "x-verdict-secret: $VERDICT_WEBHOOK_SECRET" \
    -H "content-type: application/json" \
    -d '{"text":"Available from 1st sir, pay ₹10,000 token today to block it"}'
  ```


## Limitations

Not legal or financial advice.