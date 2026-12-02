// Runs in a special context before the page loads. It is the ONLY bridge between
// the web page and the main process: the page can call these functions and
// nothing else. (contextIsolation keeps the page from touching Electron directly.)

const {contextBridge, ipcRenderer} = require("electron");
 
contextBridge.exposeInMainWorld("encore", {
	connectGoogle: () => ipcRenderer.invoke("google:connect"),
	googleStatus: () => ipcRenderer.invoke("google:status"),
	disconnectGoogle: () => ipcRenderer.invoke("google:disconnect"),
	runTask: (settings, prompt, role, scriptSteps) => ipcRenderer.invoke("task:run", settings, prompt, role, scriptSteps),
	encryptKey: (plainKey) => ipcRenderer.invoke("secrets:encrypt", plainKey),
	listModels: (settings) => ipcRenderer.invoke("models:list", settings),
});