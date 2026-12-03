import { createContext, useContext, useEffect, useRef ,useState, type ReactNode } from "react"
import { toProvider, toTask, toTeammate, toTaskDoc, toTeammateDoc, type TaskDoc } from "./convert"
import * as db from "./db"
import { sendPrompt } from "./sendPrompt"
import type { Provider, Task, Teammate } from "./types"

// App data now comes from the database layer (./db) through live queries.
// Pages still only use useAppData(). The actions are async because database
// writes are, so callers must await them.

type NewProvider = { name: string; baseUrl: string; apiKey?: string }
type NewTeammate = Omit<Teammate, "id" | "hue">

// How often to re-check tasks while any of them is still unfinished.
export const REFRESH_MS = 5_000

type AppData = {
  now: number // time of the last refresh; pass it to timeAgo so labels stay current
  refreshing: boolean // true while auto-refresh is on, i.e. some task is pending or running
  providers: Provider[]
  teammates: Teammate[]
  tasks: Task[]
  addProvider: (input: NewProvider) => Promise<Provider>
  removeProvider: (id: string) => Promise<void>
  addTeammate: (input: NewTeammate) => Promise<Teammate>
  updateTeammate: (id: string, input: NewTeammate) => Promise<void>
  removeTeammate: (id: string) => Promise<void>
  addTask: (teammateId: string, prompt: string) => Promise<Task>
  retryTask: (taskId: string) => Promise<void>
  saveScript: (taskId: string) => Promise<void>
  runScript: (scriptTaskId: string, teammateId: string) => Promise<Task>
  cancelTask: (taskId: string) => Promise<void>
}

const AppDataContext = createContext<AppData | null>(null)

const isoNow = () => new Date().toISOString()

const CANCELLED_TEXT = "Cancelled by user."

//Rejects the promise if the signal is aborted, otherwise resolves or rejects with the work promise.
function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> 
{
  return new Promise((resolve, reject) => 
    {
      if(signal.aborted)
      {
        return reject(signal.reason)
      }
      signal.addEventListener("abort", () => reject(signal.reason)), 
      {
        once: true
      }
      work.then(resolve, reject)
    })
}

// Avatar hues handed out in order, spaced so neighbours never look alike.
const HUES = [210, 25, 290, 150, 340, 60]
export const nextHue = (teammateCount: number) => HUES[teammateCount % HUES.length]

// Newest first. Databases don't promise any order, so sort here.
const newestFirst = (docs: TaskDoc[]) =>
  docs.map(toTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [providers, setProviders] = useState<Provider[]>([])
  const [teammates, setTeammates] = useState<Teammate[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [now, setNow] = useState(() => Date.now())
  const refreshing = tasks.some((k) => k.status === "running" || k.status === "pending")

  const controllers = useRef(new Map<string, AbortController>()) // taskId → controller for cancelling it

  // Subscribe once. Every database change calls these callbacks, which update
  // state, which redraws the pages. The cleanup stops the subscriptions.
  useEffect(() => {
    const stops = [
      db.watchProviders((docs) => setProviders(docs.map(toProvider))),
      db.watchTeammates((docs) => setTeammates(docs.map(toTeammate))),
      db.watchTasks((docs) => {
        setTasks(newestFirst(docs))
        setNow(Date.now())
      }),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  // Claude was used to help write this code
  // While any task is unfinished, re-read the tasks every 5 seconds so the list and
  // status badges never go stale, and tick `now` so "2 minutes ago" keeps counting.
  // The interval stops by itself once every task is done or failed.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!refreshing) return
    const id = setInterval(() => {
      setNow(Date.now())
      db.getTasks()
        .then((docs) => setTasks(newestFirst(docs)))
        .catch(console.error) // keep the last list; the next tick tries again
    }, REFRESH_MS)
    return () => clearInterval(id)
  }, [refreshing])

  const value: AppData = {
    now,
    refreshing,
    providers,
    teammates,
    tasks,

    addProvider: async ({ name, baseUrl, apiKey }) => {
      const provider: Provider = { id: crypto.randomUUID(), name, baseUrl, hasKey: Boolean(apiKey) }
      // Only the encrypted key is stored. Encryption needs the Electron main process.
      if (apiKey && !window.encore) throw new Error("API keys can only be saved in the desktop app.")
      const enc_api_key = apiKey ? await window.encore!.encryptKey(apiKey) : undefined
      await db.insertProvider({ id: provider.id, name, base_url: baseUrl, enc_api_key })
      return provider
    },

    removeProvider: async (id) => {
      await db.deleteProvider(id)
    },

    addTeammate: async (input) => {
      const teammate: Teammate = { ...input, id: crypto.randomUUID(), hue: nextHue(teammates.length) }
      await db.insertTeammate(toTeammateDoc(teammate))
      return teammate
    },

    updateTeammate: async (id, input) => {
      const teammate = teammates.find((t) => t.id === id)
      if (!teammate) throw new Error("This teammate no longer exists.")
      await db.updateTeammate(id, toTeammateDoc({ ...teammate, ...input }))
    },

    // Also deletes the teammate's tasks, which can't be shown without it.
    removeTeammate: async (id) => {
      await Promise.all(tasks.filter((k) => k.teammateId === id).map((k) => db.deleteTask(k.id)))
      await db.deleteTeammate(id)
    },

    addTask: async (teammateId, prompt) => {
      const task: Task = {
        id: crypto.randomUUID(),
        teammateId,
        prompt,
        status: "pending",
        createdAt: isoNow(),
      }
      await db.insertTask(toTaskDoc(task))
      runInBackground(task)
      return task
    },

    // Resubmits a failed task. It keeps its place in the list and runs with the
    // teammate's current model, so fixing the settings and retrying just works.
    retryTask: async (taskId) => {
      const task = tasks.find((k) => k.id === taskId)
      if (!task) throw new Error("This task no longer exists.")
      if (task.status !== "failed") return // already retried, avoid running it twice
      await db.updateTask(task.id, { status: "pending", error: undefined, output: undefined, finished_at: undefined })
      runInBackground(task)
    },

    saveScript: async (taskId) => {
      await db.updateTask(taskId, { saved_script: true })
    },

    // Runs a saved script's steps again as a new task, on any teammate's model.
    runScript: async (scriptTaskId, teammateId) => {
      const script = tasks.find((k) => k.id === scriptTaskId)
      if (!script) throw new Error("This script no longer exists.")
      const task: Task = {
        id: crypto.randomUUID(),
        teammateId,
        prompt: script.prompt,
        status: "pending",
        createdAt: isoNow(),
        fromScriptId: script.id,
      }
      await db.insertTask(toTaskDoc(task))
      runInBackground(task)
      return task
    },

    // Cancels a pending task.
    cancelTask: async (taskId) => {
      const controller = controllers.current.get(taskId)
      if(controller)
      {
        controller.abort()
      }
      await db.updateTask(taskId, { status: "failed", error: CANCELLED_TEXT, finished_at: isoNow() })
    },
  }

  // Claude was used to help write this code
  // Runs a task in the background. We deliberately do not await it:
  // a local model can take up to two minutes and the form shouldn't freeze.
  // The live query moves the task between the groups on the Tasks page.
  function runInBackground(task: Task) {
    // Look these up now, before any await, so we use the data as it is at submit time.
    const teammate = teammates.find((t) => t.id === task.teammateId)
    const provider = providers.find((p) => p.id === teammate?.providerId)
    const scriptTask = tasks.find((k) => k.id === task.fromScriptId)
    const script = scriptTask?.steps && { steps: scriptTask.steps, output: scriptTask.output }
    const controller = new AbortController()
    controllers.current.set(task.id, controller)

    void (async () => {
      try {
        if (!teammate || !provider) {
          throw new Error("This teammate's provider no longer exists. Choose another one in Teammates.")
        }
        await db.updateTask(task.id, { status: "running" })
        const apiKey = await db.getProviderApiKey(provider.id)
        const settings = { baseUrl: provider.baseUrl, apiKey, model: teammate.model }
        if (task.fromScriptId && (!script || !window.encore)) {
          throw new Error("This saved script can't run. It may have been removed, and scripts only run in the desktop app.")
        }
        // In Electron the main process runs the task, so it can use connected accounts (Gmail).
        const run = window.encore
          ? await abortable(window.encore.runTask(settings, task.prompt, teammate.role, script), controller.signal)
          : { output: await sendPrompt({ ...settings, role: teammate.role }, task.prompt, undefined, controller.signal), steps: [], modelCalls: 1, tokens: 0 }
        await db.updateTask(task.id, {
          status: "done",
          output: run.output,
          steps: run.steps,
          model_calls: run.modelCalls,
          tokens: run.tokens,
          finished_at: isoNow(),
        })
      } catch (err) {
        await db.updateTask(task.id, {
          status: "failed",
          error: controller.signal.aborted ? CANCELLED_TEXT : errorMessage(err),
          finished_at: isoNow(),
        })
      } finally {
        controllers.current.delete(task.id)
      }
    })().catch(console.error) // last resort: the database write itself failed
  }

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

// Electron adds "Error invoking remote method 'task:run': Error: " to errors from the main process.
const errorMessage = (err: unknown) =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")

export function useAppData() {
  const data = useContext(AppDataContext)
  if (!data) throw new Error("useAppData must be used inside AppDataProvider")
  return data
}