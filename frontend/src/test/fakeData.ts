import { vi } from "vitest"
import type { useAppData } from "@/data/store"
import type { Provider, Task, Teammate } from "@/data/types"

// Claude was used to help write this code
// Small, fixed data for component tests. Pages only read data through useAppData(),
// so tests mock that one hook with fakeAppData() instead of using the database.

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

export const provider: Provider = {
  id: "p1",
  name: "Ollama on this Mac",
  baseUrl: "http://localhost:11434/v1",
  hasKey: false,
}

export const writer: Teammate = {
  id: "t-writer",
  name: "Writer",
  role: "Drafts emails",
  providerId: "p1",
  model: "llama3.2",
  hue: 25,
}

export const planner: Teammate = {
  id: "t-planner",
  name: "Planner",
  role: "Plans projects",
  providerId: "p1",
  model: "qwen3:8b",
  hue: 290,
}

export const doneTask: Task = {
  id: "k-done",
  teammateId: "t-writer",
  prompt: "Write an email to Maya",
  status: "done",
  createdAt: minutesAgo(10),
  finishedAt: minutesAgo(9),
  output: "Hi Maya, the drafts are coming Friday.",
}

export const failedTask: Task = {
  id: "k-failed",
  teammateId: "t-planner",
  prompt: "Plan the sprint",
  status: "failed",
  createdAt: minutesAgo(20),
  finishedAt: minutesAgo(19),
  error: "Rate limit reached (429).",
}

export const runningTask: Task = {
  id: "k-running",
  teammateId: "t-writer",
  prompt: "Draft a LinkedIn post",
  status: "running",
  createdAt: minutesAgo(1),
}

export const pendingTask: Task = {
  id: "k-pending",
  teammateId: "t-planner",
  prompt: "Break the move into steps",
  status: "pending",
  createdAt: minutesAgo(2),
}

type AppData = ReturnType<typeof useAppData>

export function fakeAppData(overrides: Partial<AppData> = {}): AppData {
  return {
    now: Date.now(),
    refreshing: false,
    providers: [provider],
    teammates: [writer, planner],
    tasks: [runningTask, pendingTask, doneTask, failedTask],
    addProvider: vi.fn(),
    removeProvider: vi.fn(),
    addTeammate: vi.fn(),
    updateTeammate: vi.fn().mockResolvedValue(undefined),
    removeTeammate: vi.fn().mockResolvedValue(undefined),
    addTask: vi.fn(),
    retryTask: vi.fn().mockResolvedValue(undefined),
    saveScript: vi.fn().mockResolvedValue(undefined),
    runScript: vi.fn(),
    cancelTask: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}
