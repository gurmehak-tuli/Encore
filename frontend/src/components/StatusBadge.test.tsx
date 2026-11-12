import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { StatusBadge, StatusDot } from "@/components/StatusBadge"
import type { TaskStatus } from "@/data/types"

describe("StatusBadge", () => {
  it.each<[TaskStatus, string]>([
    ["pending", "Waiting"],
    ["running", "Working"],
    ["done", "Done"],
    ["failed", "Failed"],
  ])("shows a readable label for %s", (status, label) => {
    render(<StatusBadge status={status} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it("gives failed its own pill with an icon, so it doesn't rely on colour alone", () => {
    const { container } = render(<StatusBadge status="failed" />)
    const badge = screen.getByText("Failed")
    expect(badge).toHaveClass("rounded-full", "bg-status-failed/10", "text-status-failed")
    expect(container.querySelector("svg")).toBeInTheDocument()
  })

  it("keeps the plain dot style for the other statuses", () => {
    const { container } = render(<StatusBadge status="done" />)
    expect(screen.getByText("Done")).not.toHaveClass("rounded-full")
    expect(container.querySelector("svg")).not.toBeInTheDocument()
  })

  it("passes extra classes through", () => {
    render(<StatusBadge status="failed" className="ml-auto" />)
    expect(screen.getByText("Failed")).toHaveClass("ml-auto")
  })
})

describe("StatusDot", () => {
  it("pulses only while a task is running", () => {
    const running = render(<StatusDot status="running" />)
    expect(running.container.querySelector(".motion-safe\\:animate-ping")).toBeInTheDocument()
    running.unmount()

    const done = render(<StatusDot status="done" />)
    expect(done.container.querySelector(".motion-safe\\:animate-ping")).not.toBeInTheDocument()
  })
})
