import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { useAppData } from "@/data/store"
import { TaskDetail } from "@/pages/TaskDetail"
import { doneTask, failedTask, fakeAppData, pendingTask, provider, runningTask, writer } from "@/test/fakeData"

// Claude was used to help write this code
vi.mock("@/data/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/data/store")>()),
  useAppData: vi.fn(),
}))

function renderDetail(taskId: string) {
  return render(
    <MemoryRouter initialEntries={[`/app/tasks/${taskId}`]}>
      <Routes>
        <Route path="/app/tasks/:taskId" element={<TaskDetail />} />
        <Route path="/app/tasks" element={<p>task list</p>} />
        <Route path="/app/settings" element={<p>settings page</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("TaskDetail", () => {
  let data: ReturnType<typeof fakeAppData>

  beforeEach(() => {
    data = fakeAppData()
    vi.mocked(useAppData).mockReturnValue(data)
  })

  it("shows the prompt, teammate, model and provider", () => {
    renderDetail(doneTask.id)
    expect(screen.getByRole("heading", { name: doneTask.prompt })).toBeInTheDocument()
    expect(screen.getByText(writer.name)).toBeInTheDocument()
    expect(screen.getByText(writer.model)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(provider.name))).toBeInTheDocument()
  })

  it("shows the result of a finished task with a copy button", () => {
    renderDetail(doneTask.id)
    expect(screen.getByText("Done")).toBeInTheDocument()
    expect(screen.getByText(doneTask.output!)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Copy result/ })).toBeInTheDocument()
  })

  it("says the teammate is still working on a running task", () => {
    renderDetail(runningTask.id)
    expect(screen.getByText(/is working on this/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Retry/ })).not.toBeInTheDocument()
  })

  it("says the teammate hasn't started a pending task", () => {
    renderDetail(pendingTask.id)
    expect(screen.getByText(/to start/)).toBeInTheDocument()
  })

  it("shows the error and a Retry button for a failed task", () => {
    renderDetail(failedTask.id)
    expect(screen.getByText("This task didn't finish")).toBeInTheDocument()
    expect(screen.getByText(failedTask.error!)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Retry/ })).toBeInTheDocument()
  })

  it("resubmits the failed task when Retry is clicked", async () => {
    renderDetail(failedTask.id)
    await userEvent.click(screen.getByRole("button", { name: /Retry/ }))
    expect(data.retryTask).toHaveBeenCalledWith(failedTask.id)
  })

  it("keeps working if the retry fails", async () => {
    data.retryTask = vi.fn().mockRejectedValue(new Error("This task no longer exists."))
    renderDetail(failedTask.id)
    await userEvent.click(screen.getByRole("button", { name: /Retry/ }))
    expect(await screen.findByRole("button", { name: /Retry/ })).toBeEnabled()
  })

  it("links a failed task to the settings page", async () => {
    renderDetail(failedTask.id)
    await userEvent.click(screen.getByRole("button", { name: /Open settings/ }))
    expect(screen.getByText("settings page")).toBeInTheDocument()
  })

  it("doesn't open the panel for a task that doesn't exist", () => {
    renderDetail("missing")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("opens as a dialog for a task that exists", () => {
    renderDetail(doneTask.id)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })
})

describe("TaskDetail scripts", () => {
  const steps = [{ tool: "search_threads", args: { query: "in:inbox" }, result: "[]" }]
  const firstRun = { ...doneTask, steps, modelCalls: 3, tokens: 4200 }
  const savedRun = { ...firstRun, savedScript: true }
  const scriptRun = { ...doneTask, id: "k-script", steps, modelCalls: 1, tokens: 900, fromScriptId: doneTask.id }

  const useData = (tasks: (typeof doneTask)[]) => {
    const data = fakeAppData({ tasks, runScript: vi.fn().mockResolvedValue(scriptRun) })
    vi.mocked(useAppData).mockReturnValue(data)
    return data
  }

  it("lists the steps and saves them as a script", async () => {
    const data = useData([firstRun])
    renderDetail(firstRun.id)
    expect(screen.getByText(/search_threads/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /save as script/i }))
    expect(data.saveScript).toHaveBeenCalledWith(firstRun.id)
  })

  it("doesn't offer to save a task that used no tools", () => {
    useData([doneTask])
    renderDetail(doneTask.id)
    expect(screen.queryByRole("button", { name: /save as script/i })).not.toBeInTheDocument()
  })

  it("runs a saved script with the chosen teammate and opens the new task", async () => {
    const data = useData([savedRun, scriptRun])
    renderDetail(savedRun.id)
    expect(screen.getByText("Saved script")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /run script/i }))
    expect(data.runScript).toHaveBeenCalledWith(savedRun.id, savedRun.teammateId)
    expect(await screen.findByText(/Ran from a saved script/)).toBeInTheDocument()
  })

  it("compares a script run with the first run", () => {
    useData([savedRun, scriptRun])
    renderDetail(scriptRun.id)
    expect(screen.getByText("This run: 1 model call, 900 tokens. First run: 3 model calls, 4,200 tokens.")).toBeInTheDocument()
  })
})
