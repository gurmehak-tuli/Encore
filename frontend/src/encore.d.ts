// Types for window.encore, the bridge that preload.js exposes in Electron.
// It is optional because it does not exist when the app runs in a normal
// browser (npm run dev in frontend/). Check before calling:
//   if (window.encore) await window.encore.runTask(...)

export type RunTaskSettings = {
  baseUrl: string
  model: string
  apiKey?: string // adjust to whatever the main process expects (e.g. an encrypted value)
}

export type EncoreApi = {
  connectGoogle: () => Promise<{ email: string }>
  runTask: (settings: RunTaskSettings, prompt: string, role?: string) => Promise<string>
}

declare global {
  interface Window {
    encore?: EncoreApi
  }
}