import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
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
  addTask: (teammateId: string, prompt: string) => Promise<Task>
}

const AppDataContext = createContext<AppData | null>(null)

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

  // Subscribe once. Every database change calls these callbacks, which update
  // state, which redraws the pages. The cleanup stops the subscriptions.
  useEffect(() => {
    const stops = [
      db.watchProviders((docs) => setProviders(docs.map(toProvider))),
      db.watchTeammates((docs) => setTeammates(docs.map(toTeammate))),
      db.watchTasks((docs) => setTasks(newestFirst(docs))),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  // Claude was used to help write this code
  // While any task is unfinished, re-read the tasks every 5 seconds so the list and
  // status badges never go stale, and tick `now` so "2 minutes ago" keeps counting.
  // The interval stops by itself once every task is done or failed.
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
      // TODO(encryption): hand apiKey to the save handler (Electron main process),
      // store only the encrypted result, never the plain key.
      await db.insertProvider({
        id: provider.id,
        name,
        base_url: baseUrl,
        enc_api_key: apiKey ? "TODO-encrypted-key" : undefined,
      })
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

    addTask: async (teammateId, prompt) => {
      // Look these up now, before any await, so we use the data as it is at submit time.
      const teammate = teammates.find((t) => t.id === teammateId)
      const provider = providers.find((p) => p.id === teammate?.providerId)

      const task: Task = {
        id: crypto.randomUUID(),
        teammateId,
        prompt,
        status: "pending",
        createdAt: new Date().toISOString(),
      }
      await db.insertTask(toTaskDoc(task))

      // Run the task in the background. We deliberately do not await it:
      // a local model can take up to two minutes and the form shouldn't freeze.
      // The live query moves the task between the groups on the Tasks page.
      void (async () => {
        try {
          if (!teammate || !provider) {
            throw new Error("This teammate's provider no longer exists. Choose another one in Teammates.")
          }
          await db.updateTask(task.id, { status: "running" })
          const apiKey = await db.getProviderApiKey(provider.id)
          const settings = { baseUrl: provider.baseUrl, apiKey, model: teammate.model }
          // In Electron the main process runs the task, so it can use connected accounts (Gmail).
          const output = window.encore
            ? await window.encore.runTask(settings, prompt, teammate.role)
            : await sendPrompt({ ...settings, role: teammate.role }, prompt)
          await db.updateTask(task.id, { status: "done", output, finished_at: new Date().toISOString() })
        } catch (err) {
          await db.updateTask(task.id, {
            status: "failed",
            error: err instanceof Error ? err.message : String(err),
            finished_at: new Date().toISOString(),
          })
        }
      })().catch(console.error) // last resort: the database write itself failed

      return task
    },
  }

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const data = useContext(AppDataContext)
  if (!data) throw new Error("useAppData must be used inside AppDataProvider")
  return data
}