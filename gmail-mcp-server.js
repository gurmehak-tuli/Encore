// Local Gmail MCP server over stdio, backed by the Gmail REST API and the signed-in user's read-only token
// Claude was used to help write this code

const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const MAX_BODY_CHARS = 5000; // keep long emails from flooding the model's context

const TOOLS = [
	{
		name: "search_threads",
		description:
			"Lists email threads in the user's Gmail, newest first, with subject, sender, date and snippet of the latest message. Use Gmail search syntax in `query`, e.g. `in:inbox is:unread`, `from:amy newer_than:7d`. Use get_thread to read full messages.",
		inputSchema: {
			type: "object",
			properties: {
				query: { type: "string", description: "Gmail search query. Omit to list all threads except spam and trash." },
				pageSize: { type: "integer", description: "Max threads to return, 1-50. Defaults to 10." },
			},
		},
	},
	{
		name: "get_thread",
		description: "Reads every message in a Gmail thread as plain text: sender, recipients, date, subject and body.",
		inputSchema: {
			type: "object",
			properties: { threadId: { type: "string", description: "Thread ID from search_threads." } },
			required: ["threadId"],
		},
	},
];

async function gmail(path) {
	const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${process.env.GMAIL_ACCESS_TOKEN}` } });
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(`Gmail API error (${res.status}): ${data.error?.message ?? res.statusText}`);
	return data;
}

const header = (message, name) => message.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;

function plainText(part) {
	const decode = (p) => Buffer.from(p.body.data, "base64url").toString("utf8");
	const parts = [];
	const walk = (p) => {
		if (p.body?.data && p.mimeType?.startsWith("text/")) parts.push(p);
		p.parts?.forEach(walk);
	};
	walk(part);
	const text = parts.find((p) => p.mimeType === "text/plain");
	if (text) return decode(text);
	const html = parts.find((p) => p.mimeType === "text/html");
	return html ? decode(html).replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
}

async function searchThreads({ query, pageSize = 10 }) {
	const params = new URLSearchParams({ maxResults: String(Math.min(Math.max(pageSize, 1), 50)) });
	if (query) params.set("q", query);
	const { threads = [] } = await gmail(`/threads?${params}`);
	return Promise.all(
		threads.map(async ({ id }) => {
			const thread = await gmail(`/threads/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);
			const latest = thread.messages.at(-1);
			return {
				threadId: id,
				messageCount: thread.messages.length,
				subject: header(latest, "Subject"),
				from: header(latest, "From"),
				date: header(latest, "Date"),
				snippet: latest.snippet,
			};
		}),
	);
}

async function getThread({ threadId }) {
	const thread = await gmail(`/threads/${encodeURIComponent(threadId)}?format=full`);
	return {
		threadId,
		messages: thread.messages.map((m) => ({
			from: header(m, "From"),
			to: header(m, "To"),
			date: header(m, "Date"),
			subject: header(m, "Subject"),
			body: plainText(m.payload).slice(0, MAX_BODY_CHARS),
		})),
	};
}

const handlers = { search_threads: searchThreads, get_thread: getThread };

const server = new Server({ name: "encore-gmail", version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
	const handler = handlers[params.name];
	if (!handler) return { isError: true, content: [{ type: "text", text: `Unknown tool: ${params.name}` }] };
	try {
		const result = await handler(params.arguments ?? {});
		return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
	} catch (err) {
		return { isError: true, content: [{ type: "text", text: err.message }] };
	}
});

if (!process.env.GMAIL_ACCESS_TOKEN) {
	console.error("GMAIL_ACCESS_TOKEN is not set.");
	process.exit(1);
}
server.connect(new StdioServerTransport());
