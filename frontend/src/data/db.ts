import {
  toProviderDoc,
  toTaskDoc,
  toTeammateDoc,
  type ProviderDoc,
  type TaskDoc,
  type TeammateDoc,
} from "./convert"
import { seedProviders, seedTasks, seedTeammates } from "./seed"

// TEMPORARY in-memory stand-in for the RxDB module.
// store.tsx only talks to the functions exported at the bottom.
// When the database teammate's module is ready, replace the contents of this
// file with re-exports of their functions (same names and signatures) and
// delete makeTable and the seed imports. Nothing else needs to change.

type Row = { id: string }

function makeTable<T extends Row>(initial: T[]) {
  let rows = initial
  const listeners = new Set<(rows: T[]) => void>()
  const emit = () => listeners.forEach((l) => l(rows))
  return {
    watch(callback: (rows: T[]) => void) {
      listeners.add(callback)
      callback(rows)
      return () => {
        listeners.delete(callback)
      }
    },
    insert(row: T) {
      rows = [...rows, row]
      emit()
    },
    remove(id: string) {
      rows = rows.filter((r) => r.id !== id)
      emit()
    },
    patch(id: string, changes: Partial<T>) {
      rows = rows.map((r) => (r.id === id ? { ...r, ...changes } : r))
      emit()
    },
  }
}

const providers = makeTable<ProviderDoc>(
  seedProviders.map((p) => toProviderDoc(p, p.hasKey ? "seed-placeholder" : undefined))
)
const teammates = makeTable<TeammateDoc>(seedTeammates.map(toTeammateDoc))
const tasks = makeTable<TaskDoc>(seedTasks.map(toTaskDoc))

// ---------- the contract with the database teammate ----------

// Live queries: call the callback now and on every change. Return a stop function.
export const watchProviders = providers.watch
export const watchTeammates = teammates.watch
export const watchTasks = tasks.watch

export const insertProvider = async (doc: ProviderDoc) => providers.insert(doc)
export const deleteProvider = async (id: string) => providers.remove(id)
export const insertTeammate = async (doc: TeammateDoc) => teammates.insert(doc)
export const insertTask = async (doc: TaskDoc) => tasks.insert(doc)
export const updateTask = async (id: string, changes: Partial<TaskDoc>) => tasks.patch(id, changes)