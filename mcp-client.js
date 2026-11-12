// MCP client for the Electron main process

const fs = require("node:fs");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport, getDefaultEnvironment } = require("@modelcontextprotocol/sdk/client/stdio.js");
const { StreamableHTTPClientTransport } = require("@modelcontextprotocol/sdk/client/streamableHttp.js");
const { version } = require("./package.json");

// Reads mcpServers from a JSON file
function loadMcpConfig(file) {
	if (!fs.existsSync(file)) return {};
	return JSON.parse(fs.readFileSync(file, "utf8")).mcpServers ?? {};
}

function createTransport(server) {
	if (server.url) {
		return new StreamableHTTPClientTransport(new URL(server.url), { requestInit: { headers: server.headers } });
	}
	// a custom env replaces the default one
	const env = server.env && { ...getDefaultEnvironment(), ...server.env };
	return new StdioClientTransport({ command: server.command, args: server.args, env, stderr: "ignore" });
}

// Connects to every server
async function connectMcpServers(servers) {
	const clients = new Map();
	const errors = [];
	await Promise.all(
		Object.entries(servers).map(async ([name, server]) => {
			const client = new Client({ name: "encore", version });
			try {
				await client.connect(createTransport(server));
				clients.set(name, client);
			} catch (err) {
				errors.push({ server: name, message: err.message });
			}
		}),
	);

	async function listTools() {
		const tools = [];
		for (const [server, client] of clients) {
			let cursor;
			do {
				const page = await client.listTools(cursor ? { cursor } : undefined);
				for (const tool of page.tools) {
					tools.push({ server, name: tool.name, description: tool.description, inputSchema: tool.inputSchema });
				}
				cursor = page.nextCursor;
			} while (cursor);
		}
		return tools;
	}

	async function callTool(server, name, args = {}) {
		const client = clients.get(server);
		if (!client) throw new Error(`MCP server "${server}" is not connected.`);
		return client.callTool({ name, arguments: args });
	}

	async function close() {
		await Promise.allSettled([...clients.values()].map((client) => client.close()));
		clients.clear();
	}

	return { servers: [...clients.keys()], errors, listTools, callTool, close };
}

module.exports = { loadMcpConfig, connectMcpServers };
