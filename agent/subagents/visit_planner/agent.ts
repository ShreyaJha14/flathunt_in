import { defineAgent } from "eve";
import { groq } from "@ai-sdk/groq";

export default defineAgent({
  description:
    "Plans the renter's one visit weekend: picks the flats worth seeing (or uses the ids given in priority order), orders them to cut travel, fits them into Saturday and Sunday with times, lunch and travel legs, and lists what to ask and check at each flat. Optionally give: ids in priority order, max visits (default 6), hours available, days available (1 or 2).",
  model: groq("openai/gpt-oss-120b"), // same model as the root agent (agent/agent.ts)
  modelContextWindowTokens: 128_000,
});
