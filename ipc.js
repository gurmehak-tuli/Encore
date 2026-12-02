// The main-process side of window.encore. Each handler answers one channel that
// preload.js calls. Keep the channel names, they match preload.js.

const {ipcMain, shell} = require("electron/main");
const {getSecrets} = require("./secrets");
const {signInWithGoogle, revokeGoogleToken, emailFromIdToken, gmailMcpServer} = require("./google-auth");
const {connectMcpServers} = require("./mcp-client");
const {runAgent, runScript} = require("./agent");
const {listModels} = require("./models");

// shortcut: tokens live in memory, so they expire after ~1h and on restart; card 4 stores the encrypted refresh token.
let googleTokens;

function registerIpc() {
	// encryptKey(plainKey): Promise<string>
	// Returns the encrypted string to store in the database (enc_api_key).
	ipcMain.handle("secrets:encrypt", async (_event, plainKey) => {
		return getSecrets().encryptSecret(plainKey);
	});

	// listModels({ baseUrl, apiKey? }): Promise<string[]>
	// settings.apiKey arrives ENCRYPTED, same as task:run.
	ipcMain.handle("models:list", async (_event, settings) => {
		const apiKey = settings.apiKey ? getSecrets().decryptSecret(settings.apiKey) : undefined;
		return listModels(settings.baseUrl, apiKey);
	});

	// connectGoogle(): Promise<{ email: string }>
	ipcMain.handle("google:connect", async () => {
		googleTokens = await signInWithGoogle((url) => shell.openExternal(url));
		return {email: emailFromIdToken(googleTokens.id_token)};
	});

	// googleStatus(): Promise<{ email: string } | null>
	// Lets the settings screen show the right status when it opens.
	ipcMain.handle("google:status", async () => {
		return googleTokens ? {email: emailFromIdToken(googleTokens.id_token)} : null;
	});

	// Claude was used to help write this code
	// disconnectGoogle(): Promise<void>
	// Deletes the stored token first, so teammates lose access even if Google can't be reached to revoke it.
	ipcMain.handle("google:disconnect", async () => {
		const tokens = googleTokens;
		googleTokens = undefined;
		const token = tokens?.refresh_token ?? tokens?.access_token;
		if (token) {
			await revokeGoogleToken(token).catch((err) => console.error(`Google revoke failed: ${err.message}`));
		}
	});

	// runTask(settings, prompt, role?, scriptSteps?): Promise<{ output, steps, modelCalls, tokens }>
	// settings.apiKey arrives ENCRYPTED; it is decrypted only here, in the main process.
	// With scriptSteps it replays a saved script instead of letting the model pick tools.
	ipcMain.handle("task:run", async (_event, settings, prompt, role, scriptSteps) => {
		const apiKey = settings.apiKey ? getSecrets().decryptSecret(settings.apiKey) : undefined;
		const mcp = await connectMcpServers(googleTokens ? {gmail: gmailMcpServer(googleTokens.access_token)} : {});
		try {
			if (mcp.errors.length) throw new Error(mcp.errors.map((e) => `${e.server}: ${e.message}`).join("; "));
			return scriptSteps
				? await runScript({...settings, apiKey}, prompt, role, mcp, scriptSteps)
				: await runAgent({...settings, apiKey}, prompt, role, mcp);
		} finally {
			await mcp.close();
		}
	});
}

module.exports = {registerIpc};
