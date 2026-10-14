import type { Provider, Task, Teammate } from "./types"

// Sample data so every page works before the backend exists.
// Times are relative to when the app opens, so "5 minutes ago" stays believable.

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

export const seedProviders: Provider[] = [
  { id: "p-ollama", name: "Ollama on this Mac", baseUrl: "http://localhost:11434/v1", hasKey: false },
  { id: "p-openrouter", name: "My OpenRouter", baseUrl: "https://openrouter.ai/api/v1", hasKey: true },
]

export const seedTeammates: Teammate[] = [
  {
    id: "t-research",
    name: "Research",
    role: "Finds sources, reads them and writes short summaries with links.",
    providerId: "p-openrouter",
    model: "google/gemini-2.5-flash",
    hue: 210,
  },
  {
    id: "t-writer",
    name: "Writer",
    role: "Drafts emails, cover letters and posts in a friendly, direct voice.",
    providerId: "p-openrouter",
    model: "openai/gpt-4o-mini",
    hue: 25,
  },
  {
    id: "t-planner",
    name: "Planner",
    role: "Breaks big projects into steps with rough time estimates.",
    providerId: "p-ollama",
    model: "qwen3:8b",
    hue: 290,
  },
]

export const seedTasks: Task[] = [
  {
    id: "k1",
    teammateId: "t-research",
    prompt: "Find three recent papers on retrieval-augmented generation for student note-taking and summarise each in two sentences.",
    status: "running",
    createdAt: minutesAgo(4),
  },
  {
    id: "k2",
    teammateId: "t-writer",
    prompt: "Write a short, friendly email to my client Maya saying the logo drafts will be one day late, and offer a quick call on Thursday.",
    status: "done",
    createdAt: minutesAgo(38),
    finishedAt: minutesAgo(37),
    output:
      "Subject: Logo drafts arriving Friday\n\nHi Maya,\n\nQuick heads-up: the logo drafts will reach you on Friday instead of Thursday. I want one more pass on the colour options so you see the strongest versions first.\n\nIf it helps, I'm free for a 15-minute call on Thursday to walk through the direction so far. Just reply with a time that suits you.\n\nThanks for your patience,\nSam",
  },
  {
    id: "k3",
    teammateId: "t-planner",
    prompt: "Plan my COMP 7082 sprint: 13 hours over three weeks, with two check-ins a week. Put the riskiest work first.",
    status: "done",
    createdAt: minutesAgo(95),
    finishedAt: minutesAgo(93),
    output:
      "Week 1 (5 h)\n1. Research and pick the model provider (1 h)\n2. Write sendPrompt and its test script (3 h) — riskiest, so it goes first\n3. Check-ins Mon and Thu (1 h)\n\nWeek 2 (4.5 h)\n4. Encrypt and store API keys (2 h)\n5. Model settings form (1.5 h)\n6. Check-ins (1 h)\n\nWeek 3 (3.5 h)\n7. Per-teammate model selection (1 h)\n8. Fix review comments and buffer (1.5 h)\n9. Check-ins (1 h)",
  },
  {
    id: "k4",
    teammateId: "t-writer",
    prompt: "Turn my project notes into a 120-word LinkedIn post about shipping our first sprint.",
    status: "pending",
    createdAt: minutesAgo(2),
  },
  {
    id: "k5",
    teammateId: "t-research",
    prompt: "Compare three laptops under $1,200 for running local AI models: RAM, GPU and battery life.",
    status: "failed",
    createdAt: minutesAgo(180),
    finishedAt: minutesAgo(179),
    error: "API key was rejected (401). Check the key for My OpenRouter in Settings.",
  },
  {
    id: "k6",
    teammateId: "t-planner",
    prompt: "Break 'move to a new apartment' into a checklist for the next four weeks.",
    status: "pending",
    createdAt: minutesAgo(1),
  },
]
