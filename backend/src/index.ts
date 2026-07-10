import { createApp } from "./app.js";
import { env, hasOpenAIKey } from "./config/env.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`GrowEasy API listening on http://localhost:${env.PORT}`);
  if (hasOpenAIKey) {
    console.log(
      `AI mode: ${env.OPENAI_API_MODE} | model=${env.OPENAI_MODEL} | base=${env.OPENAI_BASE_URL}`
    );
  } else {
    console.log(
      "AI mode: heuristic fallback (set OPENAI_API_KEY for LLM extraction)"
    );
  }
});