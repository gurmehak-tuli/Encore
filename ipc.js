// The main-process side of window.encore. Each handler answers one channel that
// preload.js calls. These are placeholders, keep the channel names, they match preload.js.
// If the handlers already exist in another file, delete this one and change the
// require in main.js instead.

const {ipcMain} = require("electron/main");
const {getSecrets} = require("./secrets");
 
function registerIpc() {
	// encryptKey(plainKey): Promise<string>
	// Returns the encrypted string to store in the database (enc_api_key).
	ipcMain.handle("secrets:encrypt", async (_event, plainKey) => {
		return getSecrets().encryptSecret(plainKey);
	});
 
	// connectGoogle(): Promise<{ email: string }>
	// PLACEHOLDER for the google-signin owner. To store the refresh token, use
	// getSecrets().encryptSecret(token) and getSecrets().decryptSecret(stored).
	ipcMain.handle("google:connect", async () => {
		throw new Error("google:connect is not implemented yet");
	});
 
	// runTask(settings, prompt, role?): Promise<string>
	// PLACEHOLDER for the sendPrompt owner. settings.apiKey arrives ENCRYPTED:
	// call getSecrets().decryptSecret(settings.apiKey) here, in the main process,
	// right before calling sendPrompt. Skip it when no key was saved (local models).
	ipcMain.handle("task:run", async (_event, _settings, _prompt, _role) => {
		throw new Error("task:run is not implemented yet");
	});
}
 
module.exports = {registerIpc};
 