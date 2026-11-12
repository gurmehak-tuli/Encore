const { app, BrowserWindow, shell } = require("electron/main");
const path = require("node:path");
const { registerIpc } = require("./ipc");
const { signInWithGoogle, emailFromIdToken, gmailMcpServer } = require("./google-auth");
const { loadMcpConfig, connectMcpServers } = require("./mcp-client");

try {
	process.loadEnvFile();
} catch { }

// `npm run start:dev` passes --dev: load the Vite dev server (live reload).
// Plain `npm start` loads the built files from frontend/dist.
const DEV_URL = "http://localhost:5173";
const isDev = process.argv.includes("--dev");

const createWindow = () => {
	const win = new BrowserWindow({
		width: 1200,
		height: 800,
		webPreferences: {
			preload: path.join(__dirname, "preload.js"),
			contextIsolation: true,
			nodeIntegration: false,
		},
	});

	if (isDev) {
		win.loadURL(DEV_URL);
	} else {
		win.loadFile(path.join(__dirname, "frontend", "dist", "index.html"));
	}
};

app.whenReady().then(() => {
	registerIpc(); // Add preload handler for IPC events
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
		checkMcp(mcpServersFromConfig()).catch((err) => console.error(err.message));
	}

	// shortcut: env-var trigger until the Settings "Connect Google" button and stored tokens exist
	if (process.env.ENCORE_GMAIL_CHECK === "1") {
		signInWithGoogle((url) => shell.openExternal(url))
			.then((tokens) => checkMcp({ gmail: gmailMcpServer(tokens.access_token) }))
			.catch((err) => console.error(err.message));
	}
});

// The servers in <userData>/mcp-servers.json, or the official test server if there is none.
function mcpServersFromConfig() {
	const configFile = path.join(app.getPath("userData"), "mcp-servers.json");
	const servers = loadMcpConfig(configFile);
	if (Object.keys(servers).length > 0) return servers;
	console.log(`No servers in ${configFile}, using the MCP test server`);
	return { everything: { command: "npx", args: ["-y", "@modelcontextprotocol/server-everything"] } };
}

// Connects, prints each server's tools, and calls echo on the test server.
async function checkMcp(servers) {
	const mcp = await connectMcpServers(servers);
	try {
		for (const { server, message } of mcp.errors) console.error(`MCP server "${server}" failed: ${message}`);
		const tools = await mcp.listTools();
		console.log(`Connected to ${mcp.servers.join(", ") || "no servers"}; ${tools.length} tools: ${tools.map((t) => `${t.server}/${t.name}`).join(", ")}`);
		if (mcp.servers.includes("everything")) {
			const result = await mcp.callTool("everything", "echo", { message: "hello from Encore" });
			console.log(`echo -> ${result.content?.[0]?.text}`);
		}
		if (mcp.servers.includes("gmail")) {
			const result = await mcp.callTool("gmail", "search_threads", { query: "in:inbox", pageSize: 3 });
			console.log(`search_threads -> ${result.content?.[0]?.text}`);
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