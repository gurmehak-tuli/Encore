import type { ProviderDoc, TaskDoc, TeammateDoc } from "./convert"

// TEMPORARY in-memory stand-in for the RxDB module.
// store.tsx only talks to the functions exported at the bottom.
// When the module is ready, replace the contents of this
// file with re-exports of their functions (same names and signatures) and
// delete makeTable. Nothing else needs to change.

type Row = { id: string }

function makeTable<T extends Row>(initial: T[]) {
  let rows = initial
  const listeners = new Set<(rows: T[]) => void>()
  const emit = () => listeners.forEach((l) => l(rows))
  return {
    all() {
      return rows
    },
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

// Start empty: the demo builds real data, nothing simulated.
const providers = makeTable<ProviderDoc>([])
const teammates = makeTable<TeammateDoc>([])
const tasks = makeTable<TaskDoc>([])

// ---------- the contract with the database ----------

// Live queries: call the callback now and on every change. Return a stop function.
export const watchProviders = providers.watch
export const watchTeammates = teammates.watch
export const watchTasks = tasks.watch

// One-off read of every task. Used to poll while tasks are running, in case a
// change happens somewhere the live query can't see (the Electron main process).
// Matches getAllTasks() in backend/src/database/schemas.ts.
export const getTasks = async (): Promise<TaskDoc[]> => tasks.all()

export const insertProvider = async (doc: ProviderDoc) => providers.insert(doc)
export const deleteProvider = async (id: string) => providers.remove(id)
export const insertTeammate = async (doc: TeammateDoc) => teammates.insert(doc)
export const updateTeammate = async (id: string, changes: Partial<TeammateDoc>) => teammates.patch(id, changes)
export const deleteTeammate = async (id: string) => teammates.remove(id)
export const insertTask = async (doc: TaskDoc) => tasks.insert(doc)
export const deleteTask = async (id: string) => tasks.remove(id)
export const updateTask = async (id: string, changes: Partial<TaskDoc>) => tasks.patch(id, changes)

// Returns the ENCRYPTED key; only the main process can decrypt it.
export const getProviderApiKey = async (providerId: string): Promise<string | undefined> =>
  providers.all().find((p) => p.id === providerId)?.enc_api_key
