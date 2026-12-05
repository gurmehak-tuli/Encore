import type { Provider, Step, Task, TaskStatus, Teammate } from "./types"

// Shapes of the documents as they are stored in the database (snake_case).
// Keep these identical to the RxDB schemas. This file is the ONLY place
// where snake_case (database) meets camelCase (UI).

export type ProviderDoc = {
  id: string
  name: string
  base_url: string
  enc_api_key?: string
}

export type TeammateDoc = {
  id: string
  name: string
  role: string
  provider_id: string
  model: string
  hue: number
}

export type TaskDoc = {
  id: string
  teammate_id: string
  prompt: string
  status: TaskStatus
  created_at: string
  finished_at?: string
  output?: string
  error?: string
  steps?: Step[]
  model_calls?: number
  tokens?: number
  saved_script?: boolean
  from_script_id?: string
}

// ---------- database -> UI ----------

export const toProvider = (d: ProviderDoc): Provider => ({
  id: d.id,
  name: d.name,
  baseUrl: d.base_url,
  hasKey: Boolean(d.enc_api_key), // the UI never sees the key itself
})

export const toTeammate = (d: TeammateDoc): Teammate => ({
  id: d.id,
  name: d.name,
  role: d.role,
  providerId: d.provider_id,
  model: d.model,
  hue: d.hue,
})

export const toTask = (d: TaskDoc): Task => ({
  id: d.id,
  teammateId: d.teammate_id,
  prompt: d.prompt,
  status: d.status,
  createdAt: d.created_at,
  finishedAt: d.finished_at,
  output: d.output,
  error: d.error,
  steps: d.steps,
  modelCalls: d.model_calls,
  tokens: d.tokens,
  savedScript: d.saved_script,
  fromScriptId: d.from_script_id,
})

// ---------- UI -> database ----------

export const toProviderDoc = (p: Provider, encKey?: string): ProviderDoc => ({
  id: p.id,
  name: p.name,
  base_url: p.baseUrl,
  enc_api_key: encKey,
})

export const toTeammateDoc = (t: Teammate): TeammateDoc => ({
  id: t.id,
  name: t.name,
  role: t.role,
  provider_id: t.providerId,
  model: t.model,
  hue: t.hue,
})

export const toTaskDoc = (t: Task): TaskDoc => ({
  id: t.id,
  teammate_id: t.teammateId,
  prompt: t.prompt,
  status: t.status,
  created_at: t.createdAt,
  finished_at: t.finishedAt,
  output: t.output,
  error: t.error,
  steps: t.steps,
  model_calls: t.modelCalls,
  tokens: t.tokens,
  saved_script: t.savedScript,
  from_script_id: t.fromScriptId,
})