import { createContext, useContext, useState, type ReactNode } from "react"
import { seedProviders, seedTasks, seedTeammates } from "./seed"
import type { Provider, Task, Teammate } from "./types"

// In-memory app data. Each action below is where a backend call goes later;
// pages only use this hook, so they won't need to change.

type NewProvider = { name: string; baseUrl: string; apiKey?: string }
type NewTeammate = Omit<Teammate, "id" | "hue">

type AppData = {
  providers: Provider[]
  teammates: Teammate[]
  tasks: Task[]
  addProvider: (input: NewProvider) => Provider
  removeProvider: (id: string) => void
  addTeammate: (input: NewTeammate) => Teammate
  addTask: (teammateId: string, prompt: string) => Task
}

const AppDataContext = createContext<AppData | null>(null)

// Avatar hues handed out in order, spaced so neighbours never look alike.
const HUES = [210, 25, 290, 150, 340, 60]
export const nextHue = (teammateCount: number) => HUES[teammateCount % HUES.length]

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [providers, setProviders] = useState(seedProviders)
  const [teammates, setTeammates] = useState(seedTeammates)
  const [tasks, setTasks] = useState(seedTasks)

  const value: AppData = {
    providers,
    teammates,
    tasks,
    addProvider: ({ name, baseUrl, apiKey }) => {
      // TODO(backend): send the key to the save handler, which encrypts it. Never store it here.
      const provider = { id: crypto.randomUUID(), name, baseUrl, hasKey: Boolean(apiKey) }
      setProviders((list) => [...list, provider])
      return provider
    },
    removeProvider: (id) => setProviders((list) => list.filter((p) => p.id !== id)),
    addTeammate: (input) => {
      const teammate = { ...input, id: crypto.randomUUID(), hue: nextHue(teammates.length) }
      setTeammates((list) => [...list, teammate])
      return teammate
    },
    addTask: (teammateId, prompt) => {
      // TODO(backend): save the task, then call sendPrompt with the teammate's model.
      const task: Task = {
        id: crypto.randomUUID(),
        teammateId,
        prompt,
        status: "pending",
        createdAt: new Date().toISOString(),
      }
      setTasks((list) => [task, ...list])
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
