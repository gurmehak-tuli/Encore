// Sends a prompt to any OpenAI-compatible chat completions API
// (OpenAI, OpenRouter, Ollama, LM Studio) and returns the reply text.

export type ModelSettings = {
  baseUrl: string;
  apiKey?: string; // optional: local models don't need one
  model: string;
  role?: string // teammates job description

};

// Local models on a laptop can take over a minute to reply.
const DEFAULT_TIMEOUT_MS = 120_000;

export async function sendPrompt(
  settings: ModelSettings,
  prompt: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal, // optional: allows caller to cancel the request
): Promise<string> {
  const url = settings.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: settings.model,
        messages: [
        ...(settings.role
          ? [{ role: "system", content: `You are an AI teammate. Your job: ${settings.role}` }]
        : []),
      { role: "user", content: prompt },
],
      }),
      signal: signal ? AbortSignal.any([AbortSignal.timeout(timeoutMs), signal]) : AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if(signal?.aborted) 
    {
      throw err;
    }
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error(`Model did not respond within ${timeoutMs / 1000}s (${url})`);
    }
    throw new Error(`Could not connect to ${url}. Check the base URL and that the server is running.`);
  }

  if (!res.ok) {
    const detail = await errorDetail(res);
    if (res.status === 401 || res.status === 403) {
      if(!settings.apiKey) 
        {
          throw new Error(`No API key provided (${res.status}). Add one in settings for this provider: ${detail}`);
        }
      throw new Error(`API key was rejected (${res.status}): ${detail}`);
    }
    if (res.status === 429) {
      const seconds = Number(res.headers.get("Retry-After") ?? 0);
      const wait = Number.isFinite(seconds) && seconds > 0 ? ` Try again in ${seconds}s.` : "Wait a minute and try again.";
      throw new Error(`Rate limit exceeded (429). ${wait}: ${detail}`);
    }
    if (res.status === 404) {
      throw new Error(`Not found (404). Check the base URL and model name "${settings.model}": ${detail}`);
    }
    throw new Error(`Model request failed (${res.status}): ${detail}`);
  }

  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string") {
    throw new Error(`Unexpected response from ${url}: no message content`);
  }
  return text;
}

// Providers put the useful message in different places; fall back to raw text.
async function errorDetail(res: Response): Promise<string> {
  const body = await res.text().catch(() => "");
  let detail: unknown;  
  try {
    const json = JSON.parse(body);
    detail = json?.error?.message ?? json?.error ?? json?.message;
  } catch {
    detail = undefined;
  }
  const text = typeof detail === "string" && detail ? detail : body || res.statusText;
  return text.length > 200 ? text.slice(0, 200) + "..." : text;
}
