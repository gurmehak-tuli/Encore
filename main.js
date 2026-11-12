const {app, BrowserWindow} = require("electron/main");
const path = require("node:path");
const {registerIpc} = require("./ipc");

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
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") {
		app.quit();
	}
});