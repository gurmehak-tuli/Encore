import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { toProvider, toTask, toTeammate, toTaskDoc, toTeammateDoc } from "./convert"
import * as db from "./db"
import type { Provider, Task, Teammate } from "./types"

// App data now comes from the database layer (./db) through live queries.
// Pages still only use useAppData(). The actions are async because database
// writes are, so callers must await them (see the notes in the PR).

type NewProvider = { name: string; baseUrl: string; apiKey?: string }
type NewTeammate = Omit<Teammate, "id" | "hue">

type AppData = {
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

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [providers, setProviders] = useState<Provider[]>([])
  const [teammates, setTeammates] = useState<Teammate[]>([])
  const [tasks, setTasks] = useState<Task[]>([])

  // Subscribe once. Every database change calls these callbacks, which update
  // state, which redraws the pages. The cleanup stops the subscriptions.
  useEffect(() => {
    const stops = [
      db.watchProviders((docs) => setProviders(docs.map(toProvider))),
      db.watchTeammates((docs) => setTeammates(docs.map(toTeammate))),
      db.watchTasks((docs) =>
        // Newest first. Databases don't promise any order, so sort here.
        setTasks(docs.map(toTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      ),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  const value: AppData = {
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
      const task: Task = {
        id: crypto.randomUUID(),
        teammateId,
        prompt,
        status: "pending",
        createdAt: new Date().toISOString(),
      }
      await db.insertTask(toTaskDoc(task))

      // TODO(sendPrompt): run the task once that function exists.
      //   await db.updateTask(task.id, { status: "running" })
      //   try {
      //     const output = await sendPrompt(...)   // teammate's provider, model, and the prompt
      //     await db.updateTask(task.id, { status: "done", output, finished_at: new Date().toISOString() })
      //   } catch (err) {
      //     await db.updateTask(task.id, { status: "failed", error: String(err), finished_at: new Date().toISOString() })
      //   }
      // The live query then moves the task between the groups on the Tasks page.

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