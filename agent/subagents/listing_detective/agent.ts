import { defineAgent } from "eve";
import { groq } from "@ai-sdk/groq";

export default defineAgent({
  description:
    "Investigates saved listings or a pasted broker message for duplicates, re-posts, stale or bait listings, brokers posing as owners and token pressure. Give it a listing id (or 'all') or paste the raw text. Returns evidence-based suspicion levels and the proof that would settle each doubt. Read-only: it never contacts anyone.",
  model: groq("openai/gpt-oss-120b"), // same model as the root agent (agent/agent.ts)
  modelContextWindowTokens: 128_000,
});
