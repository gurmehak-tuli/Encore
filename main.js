const { app, BrowserWindow, shell } = require("electron/main");
const { signInWithGoogle, emailFromIdToken } = require("./google-auth");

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
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") {
		app.quit();
	}
});
