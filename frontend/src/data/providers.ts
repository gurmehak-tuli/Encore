// Known OpenAI-compatible providers, used to prefill the settings form
// and to suggest model names when creating a teammate.

type ProviderPreset = {
  id: string
  label: string
  baseUrl: string
  needsKey: boolean
  models: string[]
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "ollama",
    label: "Ollama (on this computer)",
    baseUrl: "http://localhost:11434/v1",
    needsKey: false,
    models: ["llama3.2", "qwen3:8b", "gpt-oss:20b"],
  },
  {
    id: "lmstudio",
    label: "LM Studio (on this computer)",
    baseUrl: "http://localhost:1234/v1",
    needsKey: false,
    models: [],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    needsKey: true,
    models: ["openai/gpt-4o-mini", "google/gemini-2.5-flash", "meta-llama/llama-3.3-70b-instruct"],
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    needsKey: true,
    models: ["gpt-4o-mini", "gpt-4.1"],
  },
  {
    id: "custom",
    label: "Other OpenAI-compatible server",
    baseUrl: "",
    needsKey: false,
    models: [],
  },
]

// Suggested models for a saved provider, matched by its base URL.
export function suggestedModels(baseUrl: string): string[] {
  return PROVIDER_PRESETS.find((p) => p.baseUrl && p.baseUrl === baseUrl)?.models ?? []
}
