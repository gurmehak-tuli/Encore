import type { Step } from "./data/types"

// Types for window.encore, the bridge that preload.js exposes in Electron.
// It is optional because it does not exist when the app runs in a normal
// browser (npm run dev in frontend/). Check before calling:
//   if (window.encore) await window.encore.runTask(...)

export type RunTaskSettings = {
  baseUrl: string
  model: string
  apiKey?: string // the ENCRYPTED value from the database; the main process decrypts it
}
 
export type TaskRun = {
  output: string
  steps: Step[]
  modelCalls: number
  tokens: number
}

export type EncoreApi = {
  connectGoogle: () => Promise<{ email: string }>
  googleStatus: () => Promise<{ email: string } | null> // null when not connected
  disconnectGoogle: () => Promise<void> // deletes the stored token and revokes it with Google
  // With a script it replays the saved steps instead of letting the model pick tools,
  // and shows the model the script's first answer as an example.
  runTask: (settings: RunTaskSettings, prompt: string, role?: string, script?: { steps: Step[]; output?: string }) => Promise<TaskRun>
  // Encrypts a plain API key and returns the string to store. The plain key is
  // never stored, and there is no way for the page to decrypt it again.
  encryptKey: (plainKey: string) => Promise<string>
  // Asks a provider which models it has (GET /models). apiKey is the ENCRYPTED value.
  listModels: (settings: { baseUrl: string; apiKey?: string }) => Promise<string[]>
}
 
declare global {
  interface Window {
    encore?: EncoreApi
  }
}