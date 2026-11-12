import type { Task } from "./types"

// Claude was used to help write this code
// Notifications are the tasks that finished (done or failed) since the user last
// opened the app. Only one timestamp is stored, on this computer, so there is no
// notifications table to keep in sync.

const LAST_OPENED_KEY = "encore:lastOpenedAt"

// localStorage can be missing or blocked (private windows, tests), so never let it crash the app.
function read(): string | undefined {
  try {
    return localStorage.getItem(LAST_OPENED_KEY) ?? undefined
  } catch {
    return undefined
  }
}

export function saveLastOpened(iso: string) {
  try {
    localStorage.setItem(LAST_OPENED_KEY, iso)
  } catch {
    // nothing to do: notifications just start fresh next time
  }
}

// Runs once when the app starts: remembers when it was last opened, then records this
// opening. The very first time there is nothing to catch up on, so it starts from now.
let since: string | undefined
export function notificationsSince(): string {
  if (since === undefined) {
    const now = new Date().toISOString()
    since = read() ?? now
    saveLastOpened(now)
  }
  return since
}

// Tasks that finished after `since`, newest first.
export function finishedSince(tasks: Task[], since: string): Task[] {
  return tasks
    .filter((k) => (k.status === "done" || k.status === "failed") && k.finishedAt && k.finishedAt > since)
    .sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))
}
