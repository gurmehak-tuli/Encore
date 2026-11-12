// Asks a provider which models it has, using the OpenAI-compatible
// GET /models route (OpenAI, OpenRouter, Ollama and LM Studio all support it).
// Same logic as models.js in the Electron main process.

import { getProviderApiKey } from "./db"
import type { Provider } from "./types"

const TIMEOUT_MS = 10_000

// Models for a saved provider. In Electron the main process asks, so the key stays encrypted here.
export async function listProviderModels(provider: Provider): Promise<string[]> {
  const apiKey = await getProviderApiKey(provider.id)
  return window.encore
    ? window.encore.listModels({ baseUrl: provider.baseUrl, apiKey })
    : listModels(provider.baseUrl, apiKey)
}

export async function listModels(baseUrl: string, apiKey?: string): Promise<string[]> {
  const url = baseUrl.replace(/\/+$/, "") + "/models"
  const headers: Record<string, string> = {}
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  let res: Response
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new Error(`Could not reach ${url}. Check that the server is running.`)
  }
  if (!res.ok) throw new Error(`Could not load models (${res.status}) from ${url}`)

  const data = await res.json().catch(() => null)
  return parseModelIds(data)
}

// { data: [{ id: "llama3.2" }, ...] } -> ["llama3.2", ...], sorted and without duplicates.
export function parseModelIds(data: unknown): string[] {
  const list = (data as { data?: unknown })?.data
  if (!Array.isArray(list)) throw new Error("The provider did not return a model list.")
  const ids = list
    .map((m) => (m as { id?: unknown })?.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0)
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b))
}
