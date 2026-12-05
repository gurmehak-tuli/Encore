import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { useAppData } from "@/data/store"
import { TasksPage } from "@/pages/TasksPage"
import { doneTask, failedTask, fakeAppData, planner, runningTask } from "@/test/fakeData"

// Claude was used to help write this code
vi.mock("@/data/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/data/store")>()),
  useAppData: vi.fn(),
}))

// Shows the current URL so tests can check where a click went.
function Location() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{pathname + search}</output>
}

function renderTasks(url = "/app/tasks") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/app/tasks" element={<TasksPage />}>
          <Route path=":taskId" element={<p>detail open</p>} />
        </Route>
      </Routes>
      <Location />
    </MemoryRouter>
  )
}

const section = (name: RegExp) => screen.getByRole("heading", { name }).closest("section")!

describe("TasksPage task list", () => {
  beforeEach(() => {
    vi.mocked(useAppData).mockReturnValue(fakeAppData())
  })

  it("groups tasks by status, with failures first", () => {
    renderTasks()
    const titles = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)
    const order = ["Needs your attention", "In progress", "Waiting to start", "Done"].map((t) =>
      titles.findIndex((x) => x?.startsWith(t))
    )
    expect(order.every((i) => i >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it("puts each task in the right group with a status badge", () => {
    renderTasks()
    expect(within(section(/In progress/)).getByText(runningTask.prompt)).toBeInTheDocument()
    expect(within(section(/In progress/)).getByText("Working")).toBeInTheDocument()
    expect(within(section(/^Done/)).getByText(doneTask.prompt)).toBeInTheDocument()
    expect(within(section(/Needs your attention/)).getByText("Failed")).toBeInTheDocument()
  })

  it("shows the error under a failed task", () => {
    renderTasks()
    expect(within(section(/Needs your attention/)).getByText(failedTask.error!)).toBeInTheDocument()
  })

  it("opens the task detail when a task is clicked", async () => {
    renderTasks()
    await userEvent.click(screen.getByText(doneTask.prompt))
    expect(screen.getByTestId("location")).toHaveTextContent(`/app/tasks/${doneTask.id}`)
    expect(screen.getByText("detail open")).toBeInTheDocument()
  })

  it("can group tasks by teammate instead", async () => {
    renderTasks()
    await userEvent.click(screen.getByRole("radio", { name: "Teammate" }))
    expect(screen.getByTestId("location")).toHaveTextContent("group=teammate")
    expect(screen.queryByRole("heading", { name: /Needs your attention/ })).not.toBeInTheDocument()
    expect(within(section(/^Planner/)).getByText(failedTask.prompt)).toBeInTheDocument()
  })

  it("shows only one teammate's tasks when that teammate is focused", () => {
    renderTasks(`/app/tasks?teammate=${planner.id}`)
    expect(screen.getByText(failedTask.prompt)).toBeInTheDocument()
    expect(screen.queryByText(doneTask.prompt)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Show everyone/ })).toBeInTheDocument()
  })

  it("shows the Live label only while tasks are auto-refreshing", () => {
    const { unmount } = renderTasks()
    expect(screen.queryByText("Live")).not.toBeInTheDocument()
    unmount()

    vi.mocked(useAppData).mockReturnValue(fakeAppData({ refreshing: true }))
    renderTasks()
    expect(screen.getByText("Live")).toBeInTheDocument()
  })

  it("shows an empty state when there are no tasks", () => {
    vi.mocked(useAppData).mockReturnValue(fakeAppData({ tasks: [] }))
    renderTasks()
    expect(screen.getByText(/No tasks yet/)).toBeInTheDocument()
  })
})

describe("TasksPage script labels", () => {
  it("marks saved scripts and runs that came from one", () => {
    const saved = { ...doneTask, savedScript: true }
    const fromScript = { ...doneTask, id: "k-script", prompt: "Rerun", fromScriptId: doneTask.id }
    vi.mocked(useAppData).mockReturnValue(fakeAppData({ tasks: [saved, fromScript] }))
    renderTasks()
    expect(screen.getByText("Saved script")).toBeInTheDocument()
    expect(screen.getByText("Ran from a saved script")).toBeInTheDocument()
  })
})
