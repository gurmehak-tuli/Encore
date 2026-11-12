const test = require("node:test");
const assert = require("node:assert");
const { runAgent } = require("./agent");

const settings = { baseUrl: "http://model.test/v1", model: "m" };

// Fake model: answers each request with the next message in `replies`, and records what was sent.
function fakeModel(replies) {
	const requests = [];
	global.fetch = async (_url, init) => {
		requests.push(JSON.parse(init.body));
		const message = typeof replies === "function" ? replies() : replies.shift();
		return new Response(JSON.stringify({ choices: [{ message }] }), { status: 200 });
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
	const answer = await runAgent(settings, "summarize my inbox", "Assistant", fakeMcp(calls));

	assert.strictEqual(answer, "Your inbox: 3 threads.");
	assert.deepStrictEqual(calls, [{ server: "gmail", name: "search_threads", args: { query: "in:inbox" } }]);
	assert.strictEqual(requests[0].messages[0].role, "system");
	assert.strictEqual(requests[0].tools[0].function.name, "search_threads");
	assert.deepStrictEqual(requests[1].messages.at(-1), { role: "tool", tool_call_id: "c1", content: "3 threads" });
});

test("without MCP it is plain chat with no tools field", async () => {
	const requests = fakeModel([{ role: "assistant", content: "hi" }]);
	assert.strictEqual(await runAgent(settings, "hello"), "hi");
	assert.strictEqual(requests[0].tools, undefined);
});

test("an unknown tool goes back to the model as text instead of failing", async () => {
	const requests = fakeModel([
		{ ...toolCall, tool_calls: [{ id: "c1", type: "function", function: { name: "delete_everything", arguments: "{}" } }] },
		{ role: "assistant", content: "done" },
	]);
	assert.strictEqual(await runAgent(settings, "x", undefined, fakeMcp()), "done");
	assert.strictEqual(requests[1].messages.at(-1).content, "Unknown tool: delete_everything");
});

test("stops a model that never stops calling tools", async () => {
	fakeModel(() => toolCall);
	await assert.rejects(runAgent(settings, "x", undefined, fakeMcp()), /kept calling tools/);
});
