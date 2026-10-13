// Manual check that sendPrompt works with the model configured in .env.
// Run from the repo root: node --env-file=.env backend/scripts/test-prompt.ts

import { sendPrompt } from "../src/models/sendPrompt.ts";

const baseUrl = process.env.MODEL_BASE_URL;
const model = process.env.MODEL_NAME;
const apiKey = process.env.MODEL_API_KEY || undefined;

if (!baseUrl || !model) {
  console.error("Set MODEL_BASE_URL and MODEL_NAME in .env (see .env.example).");
  process.exit(1);
}

const prompt = "In one sentence, what is an AI teammate?";
console.log(`Sending to ${model} at ${baseUrl}...`);

try {
  const reply = await sendPrompt({ baseUrl, apiKey, model }, prompt);
  console.log(reply);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
