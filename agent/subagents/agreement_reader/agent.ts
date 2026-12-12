import { defineAgent } from "eve";
import { groq } from "@ai-sdk/groq";

export default defineAgent({
  description:
    "Reads a rental agreement draft and explains, in plain language, which clauses are risky or contradict each other (lock-in vs notice vs term, mid-term rent hikes, flat deductions, one-sided notice, missing refund or maintenance terms), with a question and a fairer wording for each, and what leaving early could cost. Pass the FULL agreement text and the listing id it is for. Not legal advice.",
  model: groq("openai/gpt-oss-120b"), // same model as the root agent (agent/agent.ts)
  modelContextWindowTokens: 128_000,
});
