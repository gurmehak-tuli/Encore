// Runs a task with tools: sends the prompt to any OpenAI-compatible chat completions API, calls any tools the model requests, and returns the final answer with the steps it took.

const DEFAULT_TIMEOUT_MS = 120_000; // per model call; local models on a laptop can take over a minute
const MAX_ROUNDS = 8; // stops a model that keeps calling tools forever

async function runAgent(settings, prompt, role, mcp, timeoutMs = DEFAULT_TIMEOUT_MS) {
	const tools = mcp ? await mcp.listTools() : [];
	const byName = new Map(tools.map((t) => [t.name, t]));
	const messages = [...systemMessage(role), { role: "user", content: prompt }];
	const run = { steps: [], modelCalls: 0, tokens: 0 };

	for (let round = 0; round < MAX_ROUNDS; round++) {
		const message = await chat(settings, messages, tools, timeoutMs, run);
		messages.push(message);
		if (!message.tool_calls?.length) return { ...run, output: answerText(message, settings) };

		for (const call of message.tool_calls) {
			const step = { tool: call.function.name, args: parseArgs(call.function.arguments) };
			step.result = await callTool(mcp, byName.get(step.tool), step);
			if (byName.has(step.tool) && step.args) run.steps.push(step);
			messages.push({ role: "tool", tool_call_id: call.id, content: step.result });
		}
	}
	throw new Error(`The model kept calling tools for ${MAX_ROUNDS} rounds without giving an answer.`);
}

// Reruns the tool calls of a saved script, then asks the model once to write the answer,
// using the script's first answer as an example so a cheaper model answers just as well.
async function runScript(settings, prompt, role, mcp, script, timeoutMs = DEFAULT_TIMEOUT_MS) {
	const byName = new Map((await mcp.listTools()).map((t) => [t.name, t]));
	const run = { steps: [], modelCalls: 0, tokens: 0 };
	const results = [];

	for (const [i, saved] of script.steps.entries()) {
		const tool = byName.get(saved.tool);
		if (!tool) throw new Error(`This script uses ${saved.tool}. Connect the account it needs in Settings.`);
		const args = refreshArgs(saved.args, script.steps.slice(0, i), results);
		if (!args) continue;
		const step = { tool: saved.tool, args };
		step.result = await callTool(mcp, tool, step);
		results[i] = step.result;
		run.steps.push(step);
	}

	const toolResults = run.steps.map((s) => `${s.tool} ${JSON.stringify(s.args)}\n${s.result}`).join("\n\n");
	const example = script.output
		? `Last time this task was done, the answer looked like this. The data has changed since then, so use it only as a guide for the format and level of detail:\n\n---\n${script.output}\n---\n\n`
		: "";
	// The task goes last: small models answer whatever they read most recently.
	const content = `Tool results:\n\n${toolResults}\n\n${example}Using only the tool results above, do this task: ${prompt}`;
	const message = await chat(settings, [...systemMessage(role), { role: "user", content }], [], timeoutMs, run);
	// Small models sometimes copy the example's --- markers into the answer.
	return { ...run, output: answerText(message, settings).replace(/^-{3,}\s*|\s*-{3,}$/g, "") };
}

// An argument copied from an earlier result, like a thread ID, is swapped for the
// item in the same position of that step's new result, so a rerun sees new data.
// Returns null when the new result has fewer items, so the step is skipped.
function refreshArgs(args, earlierSteps, newResults) {
	const refreshed = { ...args };
	for (const [key, value] of Object.entries(args)) {
		if (typeof value !== "string") continue;
		for (const [j, earlier] of earlierSteps.entries()) {
			const oldList = parseList(earlier.result);
			const i = oldList?.findIndex((item) => Object.values(item).includes(value)) ?? -1;
			if (i === -1) continue;
			const field = Object.keys(oldList[i]).find((k) => oldList[i][k] === value);
			const newValue = parseList(newResults[j])?.[i]?.[field];
			if (newValue === undefined) return null;
			refreshed[key] = newValue;
			break;
		}
	}
	return refreshed;
}

function parseList(text) {
	try {
		const value = JSON.parse(text);
		return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : null;
	} catch {
		return null;
	}
}

function parseArgs(args) {
	try {
		return typeof args === "string" ? JSON.parse(args || "{}") : (args ?? {});
	} catch {
		return null;
	}
}

const systemMessage = (role) => (role ? [{ role: "system", content: `You are an AI teammate. Your job: ${role}` }] : []);

function answerText(message, settings) {
	if (typeof message.content !== "string") throw new Error(`Unexpected response from ${settings.baseUrl}: no message content`);
	return message.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

// Tool problems go back to the model as text so it can retry or explain, instead of failing the task.
async function callTool(mcp, tool, { tool: name, args }) {
	if (!tool) return `Unknown tool: ${name}`;
	if (!args) return `Tool ${name} got arguments that are not valid JSON.`;
	try {
		const result = await mcp.callTool(tool.server, name, args);
		return result.content?.map((c) => c.text ?? "").join("\n") ?? "";
	} catch (err) {
		return `Tool ${name} failed: ${err.message}`;
	}
}

async function chat(settings, messages, tools, timeoutMs, run) {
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
	run.modelCalls++;
	run.tokens += data.usage?.total_tokens ?? 0;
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

module.exports = { runAgent, runScript };
