// The main-process side of window.encore. Each handler answers one channel that
// preload.js calls. These are placeholders, keep the channel names, they match preload.js.
// If the handlers already exist in another file, delete this one and change the
// require in main.js instead.

const {ipcMain} = require("electron/main");

function registerIpc() {
	// connectGoogle(): Promise<{ email: string }>
	ipcMain.handle("google:connect", async () => {
		throw new Error("google:connect is not implemented yet");
	});

	// runTask(settings, prompt, role?): Promise<string>
	ipcMain.handle("task:run", async (_event, _settings, _prompt, _role) => {
		throw new Error("task:run is not implemented yet");
	});
}

module.exports = {registerIpc};