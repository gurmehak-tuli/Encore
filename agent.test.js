const test = require("node:test");
const assert = require("node:assert");
const { runAgent, runScript } = require("./agent");

const settings = { baseUrl: "http://model.test/v1", model: "m" };

// Fake model: answers each request with the next message in `replies`, and records what was sent.
function fakeModel(replies) {
	const requests = [];
	global.fetch = async (_url, init) => {
		requests.push(JSON.parse(init.body));
		const message = typeof replies === "function" ? replies() : replies.shift();
		return new Response(JSON.stringify({ choices: [{ message }], usage: { total_tokens: 100 } }), { status: 200 });
	};
	return requests;
}

const fakeMcp = (calls = []) => ({
	listTools: async () => [{ server: "gmail", name: "search_threads", description: "d", inputSchema: { type: "object" } }],
	callTool: async (server, name, args) => {
		calls.push({ server, name, args });
		return { content: [{ type: "text", text: "3 threads" }] };
	},
});

const toolCall = { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "search_threads", arguments: '{"query":"in:inbox"}' } }] };

test("calls the requested tool, sends back its result, and returns the final answer", async () => {
	const calls = [];
	const requests = fakeModel([toolCall, { role: "assistant", content: "<think>hmm</think>Your inbox: 3 threads." }]);
	const run = await runAgent(settings, "summarize my inbox", "Assistant", fakeMcp(calls));

	assert.strictEqual(run.output, "Your inbox: 3 threads.");
	assert.deepStrictEqual(calls, [{ server: "gmail", name: "search_threads", args: { query: "in:inbox" } }]);
	assert.strictEqual(requests[0].messages[0].role, "system");
	assert.strictEqual(requests[0].tools[0].function.name, "search_threads");
	assert.deepStrictEqual(requests[1].messages.at(-1), { role: "tool", tool_call_id: "c1", content: "3 threads" });
});

test("without MCP it is plain chat with no tools field", async () => {
	const requests = fakeModel([{ role: "assistant", content: "hi" }]);
	assert.strictEqual((await runAgent(settings, "hello")).output, "hi");
	assert.strictEqual(requests[0].tools, undefined);
});

test("an unknown tool goes back to the model as text instead of failing", async () => {
	const requests = fakeModel([
		{ ...toolCall, tool_calls: [{ id: "c1", type: "function", function: { name: "delete_everything", arguments: "{}" } }] },
		{ role: "assistant", content: "done" },
	]);
	assert.strictEqual((await runAgent(settings, "x", undefined, fakeMcp())).output, "done");
	assert.strictEqual(requests[1].messages.at(-1).content, "Unknown tool: delete_everything");
});

test("stops a model that never stops calling tools", async () => {
	fakeModel(() => toolCall);
	await assert.rejects(runAgent(settings, "x", undefined, fakeMcp()), /kept calling tools/);
});

test("records each tool step, the number of model calls and the tokens used", async () => {
	fakeModel([toolCall, { role: "assistant", content: "done" }]);
	const run = await runAgent(settings, "x", undefined, fakeMcp());

	assert.deepStrictEqual(run.steps, [{ tool: "search_threads", args: { query: "in:inbox" }, result: "3 threads" }]);
	assert.strictEqual(run.modelCalls, 2);
	assert.strictEqual(run.tokens, 200);
});

// Fake Gmail: the inbox has `threadIds`, newest first.
const fakeGmail = (threadIds, calls = []) => ({
	listTools: async () => ["search_threads", "get_thread"].map((name) => ({ server: "gmail", name, inputSchema: { type: "object" } })),
	callTool: async (_server, name, args) => {
		calls.push({ name, args });
		const result = name === "search_threads" ? threadIds.map((threadId) => ({ threadId, subject: `Subject ${threadId}` })) : { threadId: args.threadId, body: `Body ${args.threadId}` };
		return { content: [{ type: "text", text: JSON.stringify(result) }] };
	},
});

const savedScript = { output: "Old summary", steps: [
	{ tool: "search_threads", args: { query: "in:inbox", pageSize: 2 }, result: JSON.stringify([{ threadId: "old1" }, { threadId: "old2" }]) },
	{ tool: "get_thread", args: { threadId: "old1" }, result: "{}" },
	{ tool: "get_thread", args: { threadId: "old2" }, result: "{}" },
] };

test("a script reruns its tools on new data and asks the model only once", async () => {
	const calls = [];
	const requests = fakeModel([{ role: "assistant", content: "Summary" }]);
	const run = await runScript(settings, "summarize my inbox", undefined, fakeGmail(["new", "old1"], calls), savedScript);

	assert.deepStrictEqual(calls.map((c) => c.args.threadId ?? c.name), ["search_threads", "new", "old1"]);
	assert.strictEqual(run.output, "Summary");
	assert.strictEqual(run.modelCalls, 1);
	assert.strictEqual(requests[0].tools, undefined);
	const content = requests[0].messages.at(-1).content;
	assert.match(content, /Body new/);
	assert.match(content, /Old summary/);
	assert.match(content, /do this task: summarize my inbox$/);
});

test("a script skips steps the new results have no item for", async () => {
	const calls = [];
	fakeModel([{ role: "assistant", content: "Summary" }]);
	await runScript(settings, "x", undefined, fakeGmail(["only"], calls), savedScript);

	assert.deepStrictEqual(calls.map((c) => c.args.threadId ?? c.name), ["search_threads", "only"]);
});

test("a script fails clearly when the account it needs is not connected", async () => {
	const noTools = { listTools: async () => [], callTool: async () => assert.fail("no tool should run") };
	await assert.rejects(runScript(settings, "x", undefined, noTools, savedScript), /Connect the account/);
});
