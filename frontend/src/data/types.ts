// Shapes shared by every page. They mirror the planned database tables,
// so wiring the backend later only changes where the data comes from.

export type TaskStatus = "pending" | "running" | "done" | "failed"

export type Provider = {
  id: string
  name: string
  baseUrl: string
  hasKey: boolean // the frontend never keeps the plain key after saving
}

export type Teammate = {
  id: string
  name: string
  role: string
  providerId: string
  model: string
  hue: number // avatar colour, 0–360
}

export type Task = {
  id: string
  teammateId: string
  prompt: string
  status: TaskStatus
  createdAt: string // ISO date
  finishedAt?: string
  output?: string
  error?: string
  steps?: Step[] // the tool calls the agent made
  modelCalls?: number
  tokens?: number
  savedScript?: boolean
  fromScriptId?: string // the saved task whose steps this run replayed
}

export type Step = {
  tool: string
  args: Record<string, unknown>
  result: string
}
