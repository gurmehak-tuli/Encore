const { app, BrowserWindow, shell } = require("electron/main");
const path = require("node:path");
const { signInWithGoogle, emailFromIdToken } = require("./google-auth");
const { loadMcpConfig, connectMcpServers } = require("./mcp-client");

try {
	process.loadEnvFile();
} catch { }

const createWindow = () => {
	const win = new BrowserWindow({
		width: 800,
		height: 600,
	});

	win.loadFile("index.html");
};

app.whenReady().then(() => {
	createWindow();

	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow();
		}
	});

	if (process.env.ENCORE_GOOGLE_SIGNIN === "1") {
		signInWithGoogle((url) => shell.openExternal(url))
			.then((tokens) => {
				console.log(`Signed in as ${emailFromIdToken(tokens.id_token) ?? "unknown"} (refresh token: ${tokens.refresh_token ? "yes" : "no"})`);
			})
			.catch((err) => console.error(err.message));
	}

	// shortcut: env-var trigger until the agent loop uses MCP tools
	if (process.env.ENCORE_MCP_CHECK === "1") {
		checkMcp().catch((err) => console.error(err.message));
	}
});

// Connects to the servers in <userData>/mcp-servers.json, or the official test server if there is none.
async function checkMcp() {
	const configFile = path.join(app.getPath("userData"), "mcp-servers.json");
	let servers = loadMcpConfig(configFile);
	if (Object.keys(servers).length === 0) {
		console.log(`No servers in ${configFile}, using the MCP test server`);
		servers = { everything: { command: "npx", args: ["-y", "@modelcontextprotocol/server-everything"] } };
	}
	const mcp = await connectMcpServers(servers);
	try {
		for (const { server, message } of mcp.errors) console.error(`MCP server "${server}" failed: ${message}`);
		const tools = await mcp.listTools();
		console.log(`Connected to ${mcp.servers.join(", ") || "no servers"}; ${tools.length} tools: ${tools.map((t) => `${t.server}/${t.name}`).join(", ")}`);
		if (mcp.servers.includes("everything")) {
			const result = await mcp.callTool("everything", "echo", { message: "hello from Encore" });
			console.log(`echo -> ${result.content?.[0]?.text}`);
		}
	} finally {
		await mcp.close();
	}
}

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") {
		app.quit();
	}
});
