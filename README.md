# Flat Hunt

**A tenant-side assistant that cuts through listings, brokers and fine print for someone moving to a new city.**

Built with [eve](https://www.npmjs.com/package/eve) for the brief *"Problem 36: The Flat Hunt"*. The test persona is Arjun, who is moving from Chandigarh to Bengaluru with a budget of about ₹30,000 a month, sharing a 2BHK with a friend, and has one weekend to visit. All listings, people and portals in the sample data are fictional.

![Flat Hunt web chat](image.png)

---

## Contents

1. [Overview](#overview)
2. [What it does](#what-it-does)
3. [How it is built](#how-it-is-built)
4. [Getting started](#getting-started)
5. [Running the agent](#running-the-agent)
6. [Testing](#testing)
7. [Channels](#channels)
8. [Scheduled jobs](#scheduled-jobs)
9. [Environment variables](#environment-variables)
10. [Safety by design](#safety-by-design)
11. [Judgement calls](#judgement-calls)
12. [Example conversations](#example-conversations)
13. [Limitations and next steps](#limitations-and-next-steps)
14. [Project layout](#project-layout)

---

## Overview

Renting in a new city means making a large, sticky decision about a place you do not know, through people whose incentives are not yours. Listings are duplicated, stale or misleading, "10 minutes away" depends on the hour, and deposits, brokerage and painting charges turn a ₹27,000 flat into a much bigger number.

Flat Hunt works for the **renter**. It answers five questions:

- Which flats are worth visiting, and why?
- What does each one really cost over the stay, and how much cash goes out on day one?
- What is the catch (duplicates, restrictions, pressure tactics, vague terms)?
- What should I ask the owner or broker?
- What am I actually signing?

It never pays anyone, and it never messages anyone without the renter approving the exact text. The final choice always stays with the renter.

## What it does

| You ask | What runs | What you get |
|---|---|---|
| "Which flats should I see?" | `shortlist_listings` | A verdict per listing (visit, visit-with-caveats, ask-first, skip), the reasons, an ordered visit list and duplicates |
| "What does flat X really cost?" | `analyze_listing` | 11-month true cost (rent, maintenance, brokerage, painting, mid-term hike), upfront cash, deposit locked, per-person share, and commute at his actual hours |
| "Is this the same flat?" | `find_duplicates` | Groups by identical photos or near-identical text and says which post looks closest to the source, with the caveat that photos cannot prove ownership |
| A pasted or forwarded broker message | `check_message` | Token pressure, vague dates, a broker posing as the owner, tenant restrictions |
| "What am I signing?" | `review_agreement` | Plain-language risky or contradictory clauses, a question and fairer wording for each, and the cost of leaving early |
| "How long is the commute at 9am?" | `estimate_commute` | Peak and off-peak minutes (heuristic, not live traffic) |
| "What is new today?" | `check_new_listings` | New listings judged against the saved ones: matches, check-first, duplicates, skips |
| "When must I act?" | `upcoming_deadlines` | Notice and lock-in dates and rent-hike dates, with what each would cost |
| "Write to the owner about X" | `draft_message` | A polite draft in English or Hinglish: decline a token, ask for ownership proof, ask about restrictions, ask for missing terms, confirm availability |
| "Send it" | `send_message` | **Always pauses for approval** of the exact text, and refuses any message that commits him to pay |
| Deep dives | Subagents | `listing_detective`, `agreement_reader`, `visit_planner` (see below) |

Reply language follows the user: English, Hindi, Hinglish or Kannada.

## How it is built

Each eve feature is used where it fits the problem, not for its own sake.

| eve feature | Where | Why |
|---|---|---|
| **Instructions** | `agent/instructions.md` | Defines whose side the agent is on, the hard rules (never pay, never message without approval, not a lawyer) and exactly how to answer a broker's token demand |
| **Tools** | `agent/tools/` | Money, dates and clause parsing are deterministic code, not model arithmetic. The logic lives in `agent/lib/` and is covered by the smoke tests |
| **Human-in-the-loop** | `send_message` | `approval` pauses for the exact text; a message that commits him to pay is denied before it reaches the approver. There is deliberately no payment tool at all |
| **Skills** | `agent/skills/` | `rental-know-how` (Bengaluru norms, agreement red flags, token handling) and `city-deposit-norms` (indicative deposit ranges by city). Loaded only when relevant |
| **Subagents** | `agent/subagents/` | Three read-only specialists with their own instructions and tools (below) |
| **Schedules** | `agent/schedules/` | A daily listings digest and rental deadline reminders |
| **Channels** | `agent/channels/` | Web chat, Telegram, Slack, Discord, and a no-model webhook for instant verdicts |

### Subagents

| Subagent | Use it for | Tools it has |
|---|---|---|
| `listing_detective` | "Is this real?" Duplicates, re-posts, stale or bait listings, brokers posing as owners | `investigate_listings`, `check_message`, `find_duplicates`, `list_listings` |
| `agreement_reader` | A full rental agreement draft | `review_agreement`, `analyze_listing`, plus the `agreement-red-flags` skill |
| `visit_planner` | A realistic Saturday and Sunday visit plan with travel legs, questions and on-site checks | `plan_weekend`, `shortlist_listings`, `list_listings`, plus the `flat-visit-checklist` skill |

Subagents are read-only and cannot message or pay anyone. Drafting and sending stay with the main agent, so approval always happens in front of the renter. A detective report is treated as a lead, never as a verdict that a listing "is fake".

## Getting started

### Prerequisites

- **Node.js 24 or newer** (declared in `package.json` under `engines`)
- **npm**
- A **Groq API key**. The agent and its subagents use `openai/gpt-oss-120b` through `@ai-sdk/groq`. The tests do not need a key.

### Install

```bash
git clone <your-repository-url>
cd flathunt_in
npm install
```

### Configure

Create `.env.local` in the project root. This file is git-ignored and must never be committed.

```bash
cp .env.example .env.local
```

Then set your key:

```env
GROQ_API_KEY=your-key-here
```

That is the only variable required to chat with the agent. Everything else (channels, notifications) is optional and listed in [Environment variables](#environment-variables).

## Running the agent

| Goal | Command | Opens |
|---|---|---|
| Web chat (recommended for a demo) | `npm run dev:web` | http://localhost:3000 |
| Terminal chat UI | `npm run dev` | Interactive UI in the terminal. The server defaults to port 2000 (override with `PORT`) |
| Type-check | `npm run typecheck` | |
| Production build of the agent | `npm run build` then `npm start` | |
| Production build of the web app | `npm run build:web` | |

**Web chat.** `npm run dev:web` starts the Next.js app in `apps/web`, which embeds the agent and forwards `/eve/v1/*` to it, so one command runs both. Open http://localhost:3000, start a conversation and try one of the example prompts below.

**Terminal.** `npm run dev` (also available as `npm run dev:eve`) starts the eve development server with its interactive terminal UI. Use `npx eve dev --no-ui` to run the server without the UI, for example when testing channels or the webhook.

> `npm run build` and `npm start` also require Node 24.

## Testing

The checks run against the real tool and library code. **None of them needs an API key or a model call.**

```bash
npm run typecheck                    # TypeScript, whole project
npm test                             # core tools: shortlist, true cost, duplicates, messages, agreements, send_message approval
npx tsx scripts/channels-smoke.ts    # instant-verdict logic behind the webhook
npx tsx scripts/schedules-smoke.ts   # daily digest and deadline-reminder logic and dates
npx tsx scripts/subagents-smoke.ts   # detective evidence and weekend planner
```

What they lock in:

- The brief's judgement calls hold: the visit list is `H, B, E`; `C`, `G` and `K` are *ask-first*; `A` and `J` are skipped because a 1BHK cannot host a flatmate; `D` and `I` are flagged as duplicates of `B`.
- A "no bachelors" listing is shown with a warning rather than hidden.
- A token demand is always a stop, in English and in Hinglish, and "no token needed" is not mistaken for one.
- A calm owner message does not raise a false alarm.
- Month-end dates clamp correctly, and reminders fire only on the configured days.

## Channels

Channels let the renter and a flatmate reach the same agent from chat apps. Each one is a small file in `agent/channels/`. In chat apps the agent switches to short plain-text replies, and approvals appear as buttons showing the exact message text, answerable only by the person who asked.

| Channel | File | Reach it by | Required variables |
|---|---|---|---|
| Web and terminal | `eve.ts` | `npm run dev:web` or `npm run dev` | none (`localDev` and Vercel OIDC auth) |
| Telegram | `telegram.ts` | Private chat answers everything, so a broker message can simply be forwarded. In a group it answers only `/commands`, `@mentions` and replies to the bot | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET_TOKEN`, `TELEGRAM_ALLOWED_USER_IDS`, optional `TELEGRAM_BOT_USERNAME` |
| Slack | `slack.ts` | `@mention` the bot in a channel or DM it. Each thread is one session | `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET` |
| Discord | `discord.ts` | The `/ask` slash command | `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` |
| Verdict webhook | `verdict.ts` | `POST /eve/v1/verdict`, no model call, instant | `VERDICT_WEBHOOK_SECRET` |

**Access control.** A bot can be discovered by anyone, so each channel is locked down:

- Telegram ignores every user whose id is not in `TELEGRAM_ALLOWED_USER_IDS` (comma-separated, for example Arjun and his flatmate). An empty list means everyone is ignored.
- Slack and Discord should be installed only in a workspace or server you trust, because anyone who can message the bot can use it.
- The webhook returns `503` until `VERDICT_WEBHOOK_SECRET` is set and `401` for a wrong secret.

**Connecting a channel.** The channels are wired for the deployed URL: point each platform's webhook at `https://<your-deployment>/eve/v1/<channel>`, for example `/eve/v1/slack`, `/eve/v1/telegram` and `/eve/v1/discord`. eve does not call Telegram's `setWebhook` for you, so register that URL yourself. For platform-specific setup, see the eve channel documentation in `node_modules/eve/docs/channels/`.

### Verdict webhook

A forwarded broker message gets an instant verdict, with no model call. This works from an iPhone Shortcut, an Android automation, a WhatsApp-forwarding bridge or `curl`:

```bash
curl -X POST http://localhost:2000/eve/v1/verdict \
  -H "x-verdict-secret: $VERDICT_WEBHOOK_SECRET" \
  -H "content-type: application/json" \
  -d '{"text":"Available from 1st sir, pay ₹10,000 token today to block it"}'
```

Optional JSON fields are `fromBroker` (default `true`) and `postedDaysAgo`. A plain-text body also works. The secret may be sent as `x-verdict-secret` or as a `Bearer` token. Example response:

```json
{
  "level": "stop",
  "verdict": "Don't pay anything. A token demanded before you've seen the flat is the classic pressure tactic.",
  "safeToPay": false,
  "flags": [ { "severity": "high", "code": "token-pressure", "ask": "Can I see the flat and the owner's ownership proof first? ..." } ]
}
```

Messages are limited to 4,000 characters. The response states that nothing was sent or paid.

## Scheduled jobs

Two schedules run in the `Asia/Kolkata` timezone. Both are read-only, because a scheduled run has no one to approve an action.

| Schedule | File | When | What it does |
|---|---|---|---|
| Daily digest | `schedules/daily_digest.ts` | 08:00 every day | Lists flats posted since yesterday that match, need checking first, or are duplicates and skips. Built in code, with no model call. **Sends nothing on days with no match** |
| Deadline reminders | `schedules/deadline_reminders.ts` | 09:00 every day | Reminds him 30, 14, 7, 3, 1 and 0 days before a notice, lock-in or rent-hike date. **Stays quiet until a tenancy is recorded** in `agent/lib/tenancy.ts` |

**Delivery.** A scheduled run has no chat to reply into, so messages go out through `agent/lib/notify.ts`:

- `NOTIFY_WEBHOOK_URL`: any Slack or Discord incoming webhook, or any URL that accepts JSON.
- `TELEGRAM_BOT_TOKEN` together with `TELEGRAM_CHAT_ID`: a Telegram chat.
- If neither is configured, the message is written to the server log, so nothing disappears silently.

The same logic is available on demand in chat through `check_new_listings` and `upcoming_deadlines`.

**Activating deadline reminders.** After signing an agreement, record it in `agent/lib/tenancy.ts` by replacing `export const tenancy: Tenancy | null = null;` with the real dates and terms. `exampleTenancy` in the same file shows the shape (it models Listing E and Agreement F, and is not active).

## Environment variables

Only the **names** are listed here. Values belong in `.env.local`

| Variable | Required | Used for |
|---|---|---|
| `GROQ_API_KEY` | **Yes** | The model for the main agent and the subagents |
| `VERDICT_WEBHOOK_SECRET` | Webhook only | Authenticates `POST /eve/v1/verdict` |
| `NOTIFY_WEBHOOK_URL` | Optional | Delivers the digest and reminders to Slack, Discord or any JSON webhook |
| `TELEGRAM_BOT_TOKEN` | Telegram | Telegram channel, and scheduled delivery to Telegram |
| `TELEGRAM_CHAT_ID` | Optional | Telegram chat that receives the digest and reminders |
| `TELEGRAM_WEBHOOK_SECRET_TOKEN` | Telegram | Verifies Telegram webhook calls |
| `TELEGRAM_ALLOWED_USER_IDS` | Telegram | Comma-separated Telegram user ids allowed to use the bot |
| `TELEGRAM_BOT_USERNAME` | Optional | Lets group chats address the bot with `@name` |
| `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET` | Slack | Slack channel |
| `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` | Discord | Discord channel |

## Safety by design

These guarantees come from the structure of the code, not only from the prompt.

- **No payment tool exists.** "No token is paid" is enforced by the design.
- **No message leaves without approval.** `send_message` pauses for the renter to approve the exact text, with a note when the text mentions money.
- **Money commitments are blocked.** A message such as "I will pay" or "I have transferred" is denied before it reaches the approver, and the agent is told to reword it.
- **Numbers come from tools.** Costs, dates and commute figures are computed in code and quoted as returned. Assumptions (for example, maintenance not stated) are reported with the question that would replace them.
- **Restrictions are shown, not hidden.** A listing with "no bachelors" is flagged with a way forward instead of being filtered out.
- **Not a lawyer.** Agreement analysis is explained in plain language, and a lawyer or trusted local is recommended for a large deposit.
- **Scheduled runs are read-only.**

## Judgement calls

How the agent handles the brief's hard cases:

- **B and D share photos.** Photos cannot prove who is real. B (portal) is treated as closer to the source, and D is a broker re-advertising it with a "one owner" claim that does not fit. The advice is to ask for ownership proof and deal with B only.
- **Agreement F is contradictory.** An 11-month lock-in inside an 11-month term makes the "1 month notice" meaningless. The 10% hike after six months lands inside the term (about ₹13,500 extra), and painting is a flat ₹54,000. The exit exposure is shown.
- **C says "no bachelors".** It is shown with a warning and marked *ask-first*. Do not spend a visit slot until the owner agrees in writing to two sharing professionals.
- **G asks for ₹10,000 today.** Refuse, and visit and verify first. The listing is 40 days old and "the 1st" names no month.
- **A is ₹24,000.** A 1BHK cannot host the flatmate, and its "10 mins" is closer to 40 or more at 9:00, so it is not really cheaper.

The saved data also includes **H** (a clean owner listing, new today), **I** (a re-post of B), **J** (too small) and **K** (a token demand), which give the digest and detective something to find.

## Example conversations

Illustrative. Exact wording varies, but the figures come from the tools.

**1. Planning the visit weekend**

> **Arjun:** I have one weekend. Which flats should I see?
>
> **Agent:** See **H**, **B** and **E**. **H** (₹26,500 + ₹2,000 maintenance, ₹28,500 all-in) is the cleanest: 4-month deposit, 6-month lock-in, sharing professionals welcome. **B** (₹28,000) needs homework: the 10-month deposit is ₹2,80,000 and maintenance is not stated; ask for 3 to 5 months. **E** (₹27,000 + maintenance): the draft has an 11-month lock-in, a 10% hike after month 6 and a ₹54,000 painting deduction, so negotiate before signing. **C** and **G** are ask-first. **D** and **I** are re-posts of B. **A** and **J** are 1BHKs and cannot host your friend. Want me to draft the questions for C and E?

**2. A broker pushes for a token**

> **Arjun:** Broker says "pay ₹10,000 today to block it". Should I?
>
> **Agent:** No. Don't pay anything before seeing the flat and the owner's proof of ownership. Suggested reply: *"I'd like to see the flat and the owner's ownership proof first. If it checks out, we can discuss a booking amount by bank transfer to the owner's account against a written receipt."* A real flat survives a day. Want me to draft that? I will only send it if you approve.

## Limitations and next steps

- **Data is fictional.** `agent/lib/data.ts` holds the brief's listings (A to G) and `agent/lib/incoming.ts` holds the newly posted ones (H to K). Replace them with a portal export or saved-search feed to use real listings.
- **`send_message` is simulated.** After approval it returns the approved text and asks the renter to send it themselves. There is no messaging integration yet.
- **Commute is a heuristic.** Road distance is a multiple of the map-pin distance at assumed peak and off-peak speeds. Verify with a maps app at the real hour.
- **Photo matching uses a stand-in hash.** Real perceptual hashing is not implemented.
- **Deposit norms are indicative**, drawn from public sources that disagree, and are labelled that way. They are not law.

Next steps: a maps or travel-time connection for live commute, a shared sheet for the renter and his flatmate, listing intake from pasted text, real photo hashing, and Hindi and Kannada evaluations.

## Project layout

```
.
├── agent/
│   ├── agent.ts                 Model configuration (Groq, openai/gpt-oss-120b)
│   ├── instructions.md          Identity, hard rules, flows, delegation rules
│   ├── channels/                eve (web/terminal), telegram, slack, discord, verdict webhook
│   ├── lib/                     Deterministic logic: analysis, detective, planner, digest, tenancy, notify, verdict, data
│   ├── schedules/               daily_digest.ts, deadline_reminders.ts
│   ├── skills/                  rental-know-how, city-deposit-norms
│   ├── subagents/               listing_detective, agreement_reader, visit_planner
│   └── tools/                   The root agent's eleven tools (the table above, plus list_listings)
├── apps/web/                    Next.js chat UI that embeds the agent
├── scripts/                     smoke.ts, channels-smoke.ts, schedules-smoke.ts, subagents-smoke.ts
├── image.png                    Screenshot used in this README
├── package.json
├── tsconfig.json
└── vercel.ts                    Vercel deployment config
```

---

*Flat Hunt explains and recommends; it is not legal or financial advice. The renter makes the final decision.*