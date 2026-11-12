// Runs a task with tools: sends the prompt to any OpenAI-compatible chat completions API, calls any tools the model requests, and returns the final answer.

const DEFAULT_TIMEOUT_MS = 120_000; // per model call; local models on a laptop can take over a minute
const MAX_ROUNDS = 8; // stops a model that keeps calling tools forever

async function runAgent(settings, prompt, role, mcp, timeoutMs = DEFAULT_TIMEOUT_MS) {
	const tools = mcp ? await mcp.listTools() : [];
	const byName = new Map(tools.map((t) => [t.name, t]));
	const messages = [
		...(role ? [{ role: "system", content: `You are an AI teammate. Your job: ${role}` }] : []),
		{ role: "user", content: prompt },
	];

	for (let round = 0; round < MAX_ROUNDS; round++) {
		const message = await chat(settings, messages, tools, timeoutMs);
		messages.push(message);
		if (!message.tool_calls?.length) {
			if (typeof message.content !== "string") throw new Error(`Unexpected response from ${settings.baseUrl}: no message content`);
			return message.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
		}
		for (const call of message.tool_calls) {
			messages.push({ role: "tool", tool_call_id: call.id, content: await callTool(mcp, byName.get(call.function.name), call.function) });
		}
	}
	throw new Error(`The model kept calling tools for ${MAX_ROUNDS} rounds without giving an answer.`);
}

// Tool problems go back to the model as text so it can retry or explain, instead of failing the task.
async function callTool(mcp, tool, { name, arguments: args }) {
	if (!tool) return `Unknown tool: ${name}`;
	try {
		const result = await mcp.callTool(tool.server, name, typeof args === "string" ? JSON.parse(args || "{}") : (args ?? {}));
		return result.content?.map((c) => c.text ?? "").join("\n") ?? "";
	} catch (err) {
		return `Tool ${name} failed: ${err.message}`;
	}
}

async function chat(settings, messages, tools, timeoutMs) {
	const url = settings.baseUrl.replace(/\/+$/, "") + "/chat/completions";
	const headers = { "Content-Type": "application/json" };
	if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;

	let res;
	try {
		res = await fetch(url, {
			method: "POST",
			headers,
			body: JSON.stringify({
				model: settings.model,
				messages,
				...(tools.length && {
					tools: tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })),
				}),
			}),
			signal: AbortSignal.timeout(timeoutMs),
		});
	} catch (err) {
		if (err.name === "TimeoutError") throw new Error(`Model did not respond within ${timeoutMs / 1000}s (${url})`);
		throw new Error(`Could not connect to ${url}. Check the base URL and that the server is running.`);
	}

	if (!res.ok) {
		const detail = await errorDetail(res);
		if (res.status === 401 || res.status === 403) throw new Error(`API key was rejected (${res.status}): ${detail}`);
		if (res.status === 404) throw new Error(`Not found (404). Check the base URL and model name "${settings.model}": ${detail}`);
		if (res.status === 429) {
			const retry = res.headers.get("retry-after");
			throw new Error(`Rate limit reached (429). ${retry ? `Try again in ${retry}s` : "Wait a minute and retry"}: ${detail}`);
		}
		throw new Error(`Model request failed (${res.status}): ${detail}`);
	}

	const data = await res.json().catch(() => null);
	const message = data?.choices?.[0]?.message;
	if (!message) throw new Error(`Unexpected response from ${url}: no message`);
	return message;
}

// Providers put the useful message in different places; fall back to raw text.
async function errorDetail(res) {
	const body = await res.text().catch(() => "");
	try {
		const json = JSON.parse(body);
		return json?.error?.message ?? json?.error ?? json?.message ?? body;
	} catch {
		return body || res.statusText;
	}
}

module.exports = { runAgent };
