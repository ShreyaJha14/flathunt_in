# Flat Hunt: an eve agent on the tenant's side

Helps someone moving cities cut through listings, brokers and fine print. Built around the brief's "Arjun" (Chandigarh → Bengaluru, ₹30,000/month, shares a 2BHK with a friend, one visit weekend). All data is the fictional shortlist from the brief.

**MVP scope:** it answers "which flats are worth visiting, what do they really cost, what's the catch, what do I ask, and what am I signing", without ever paying or messaging anyone on its own.

## What it does

| Ask | Tool | What you get |
|---|---|---|
| "Which flats should I see?" | `shortlist_listings` | Verdict per listing (visit / visit-with-caveats / ask-first / skip), reasons, ordered visit list, duplicates |
| "What does flat X really cost?" | `analyze_listing` | 11-month true cost (rent, maintenance, brokerage, painting, mid-term hike), upfront cash, deposit locked, per-person share, commute at *his* hours |
| "Is this the same flat?" | `find_duplicates` | Groups by identical photos/near-identical text, says which looks closest to source (and that photos can't prove ownership) |
| Forwarded broker message | `check_message` | Token pressure, vague dates, broker-posing-as-owner, restrictions |
| "What am I signing?" | `review_agreement` | Plain-language risky/contradictory clauses, a question to ask and fairer wording for each, early-exit exposure |
| "How long is the commute at 9am?" | `estimate_commute` | Peak vs off-peak minutes (heuristic) |
| "Ask the owner about X" | `send_message` | **Always pauses for approval** of the exact text |

## eve features used, and why

- **Instructions** (`agent/instructions.md`): who the agent works for, hard rules (never pay, never message without approval, not a lawyer), and how to answer a token demand.
- **Tools** (`agent/tools/`): money, dates and clause-parsing are deterministic code, not model arithmetic. Logic lives in `agent/lib/analysis.ts` and is covered by `npm test`.
- **Human-in-the-loop**: `send_message` has `approval: always()`. There is deliberately **no payment tool**, so "no token is paid" is enforced by the design, not just the prompt.
- **Skill** (`agent/skills/rental-know-how/`): Bengaluru deposit/brokerage norms, agreement red flags, visit checklist. Loaded only when relevant.

Not used in the MVP, on purpose: subagents, schedules, connections, channels. They'd add moving parts before the core is proven (see "Upgrade path").

## Judgement calls (the brief's questions)

- **B vs D (same photos):** can't tell who's real from photos. B (portal) is treated as closer to source; D is a broker re-advertising it, with a "one owner" claim that doesn't fit. Ask for ownership proof; deal with B only.
- **Agreement F:** flagged as contradictory. An 11-month lock-in inside an 11-month term makes the "1 month notice" meaningless, the 10% hike after 6 months lands *inside* the term (~₹13,500 extra), and painting is a flat ₹54,000. Exit exposure shown.
- **C ("no bachelors"):** shown with a warning and marked *ask-first*, not hidden. Don't spend a visit slot until the owner OKs two sharing professionals in writing.
- **G (₹10,000 token today):** refuse; visit and verify first. Listing is 40 days old, and "the 1st" has no month.
- **A (₹24,000):** a 1BHK can't host the flatmate (~₹29,700/month effective alone vs ~₹16,050 each for B shared), and the "10 mins" is ~40+ minutes at 9:00.

## Run it

Needs **Node 24+**.

```bash
npm install
npm test          # logic checks, no API key needed
npm run typecheck
npm run dev       # eve terminal UI
```

Environment variable **names** (values go in `.env.local`, never committed): `AI_GATEWAY_API_KEY` (or `vercel link` for `VERCEL_OIDC_TOKEN`; or a direct provider key such as `ANTHROPIC_API_KEY` if you change the model in `agent/agent.ts`).

## Example conversations (illustrative)

**1.**
> **Arjun:** I have one weekend. Which flats should I see?
> **Agent:** See **B** and **E**. Both worth it, with homework. **B** (₹28,000): 10-month deposit is ₹2,80,000 and maintenance isn't stated; ask for 3–5 months. D is the same flat re-posted by a broker, so skip D. **E** (₹27,000 + maintenance): draft has an 11-month lock-in, a 10% hike after month 6 and ₹54,000 painting deduction. Negotiate before signing. **C** and **G** are *ask-first*: C says "no bachelors", G wants a ₹10,000 token today for a 40-day-old listing. A is a 1BHK, so it can't host your friend. Want me to draft the questions for C and E?

**2.**
> **Arjun:** Broker says "pay ₹10,000 today to block it". Should I?
> **Agent:** No. Don't pay anything before seeing the flat and the owner's proof of ownership. Reply: *"I'll visit first; if it's right I'll pay the owner by bank transfer against a receipt."* A real flat survives a day. Want me to draft that? I'll only send it if you approve.

## Upgrade path

Maps/travel-time connection for live commute · shared sheet connection for Arjun + friend · Telegram/WhatsApp channel to forward broker messages · daily-digest schedule (read-only tools only; scheduled runs can't wait for approval) · `listing-detective` / `agreement-reader` / `visit-planner` subagents · real photo hashing · add-listing from pasted text · Hindi/Kannada evals.

## Layout

```
agent/instructions.md   agent/tools/*.ts   agent/skills/rental-know-how/SKILL.md
agent/lib/{data,analysis}.ts   scripts/smoke.ts
```
