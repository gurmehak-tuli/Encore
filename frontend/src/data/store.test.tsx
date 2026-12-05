import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { getProviderApiKey } from "./db"
import { AppDataProvider, useAppData } from "./store"

// Claude was used to help write this code
const wrapper = ({ children }: { children: ReactNode }) => <AppDataProvider>{children}</AppDataProvider>

describe("addProvider API key", () => {
  afterEach(() => {
    delete window.encore
  })

  it("stores only the encrypted key and reads it back for tasks", async () => {
    const encryptKey = vi.fn(async (key: string) => `enc:${key.length}`)
    window.encore = { encryptKey } as unknown as NonNullable<Window["encore"]>
    const { result } = renderHook(() => useAppData(), { wrapper })

    let id = ""
    await act(async () => {
      id = (await result.current.addProvider({ name: "OpenRouter", baseUrl: "https://x/v1", apiKey: "sk-secret" })).id
    })

    expect(encryptKey).toHaveBeenCalledWith("sk-secret")
    expect(await getProviderApiKey(id)).toBe("enc:9")
    await waitFor(() => expect(result.current.providers.find((p) => p.id === id)?.hasKey).toBe(true))
  })

  it("saves a provider without a key without encrypting anything", async () => {
    const encryptKey = vi.fn()
    window.encore = { encryptKey } as unknown as NonNullable<Window["encore"]>
    const { result } = renderHook(() => useAppData(), { wrapper })

    let id = ""
    await act(async () => {
      id = (await result.current.addProvider({ name: "Ollama", baseUrl: "http://localhost:11434/v1" })).id
    })

    expect(encryptKey).not.toHaveBeenCalled()
    expect(await getProviderApiKey(id)).toBeUndefined()
  })

  it("refuses to save a key outside the desktop app instead of storing it in plain text", async () => {
    const { result } = renderHook(() => useAppData(), { wrapper })
    await expect(result.current.addProvider({ name: "OpenAI", baseUrl: "https://x/v1", apiKey: "sk-secret" })).rejects.toThrow(
      "desktop app"
    )
  })
})

describe("teammates and task errors", () => {
  afterEach(() => {
    delete window.encore
  })

  async function setup(runTask: () => Promise<unknown>) {
    window.encore = { encryptKey: vi.fn(), runTask } as unknown as NonNullable<Window["encore"]>
    const { result } = renderHook(() => useAppData(), { wrapper })
    let providerId = ""
    let teammateId = ""
    await act(async () => {
      providerId = (await result.current.addProvider({ name: "Ollama", baseUrl: "http://localhost:11434/v1" })).id
    })
    await act(async () => {
      teammateId = (await result.current.addTeammate({ name: "Inbox", role: "Reads email", providerId, model: "qwen3:8b" })).id
    })
    return { result, providerId, teammateId }
  }

  it("edits a teammate", async () => {
    const { result, providerId, teammateId } = await setup(vi.fn())
    await act(() => result.current.updateTeammate(teammateId, { name: "Mail", role: "Reads email", providerId, model: "llama3.2" }))
    const edited = result.current.teammates.find((t) => t.id === teammateId)
    expect(edited).toMatchObject({ name: "Mail", model: "llama3.2" })
  })

  it("deletes a teammate together with its tasks", async () => {
    const { result, teammateId } = await setup(vi.fn().mockResolvedValue({ output: "hi", steps: [], modelCalls: 1, tokens: 0 }))
    await act(async () => {
      await result.current.addTask(teammateId, "Say hi")
    })
    await waitFor(() => expect(result.current.tasks.some((k) => k.teammateId === teammateId && k.status === "done")).toBe(true))

    await act(() => result.current.removeTeammate(teammateId))
    expect(result.current.teammates.some((t) => t.id === teammateId)).toBe(false)
    expect(result.current.tasks.some((k) => k.teammateId === teammateId)).toBe(false)
  })

  it("removes Electron's prefix from task errors", async () => {
    const runTask = vi.fn().mockRejectedValue(new Error("Error invoking remote method 'task:run': Error: Rate limit reached (429)."))
    const { result, teammateId } = await setup(runTask)
    let taskId = ""
    await act(async () => {
      taskId = (await result.current.addTask(teammateId, "Say hi")).id
    })
    await waitFor(() => expect(result.current.tasks.find((k) => k.id === taskId)?.error).toBe("Rate limit reached (429)."))
  })
})
