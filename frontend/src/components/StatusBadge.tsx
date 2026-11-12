import { CircleAlert } from "lucide-react"
import type { TaskStatus } from "@/data/types"
import { cn } from "@/lib/utils"

const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: "Waiting",
  running: "Working",
  done: "Done",
  failed: "Failed",
}

const DOT: Record<TaskStatus, string> = {
  pending: "bg-status-pending",
  running: "bg-status-running",
  done: "bg-status-done",
  failed: "bg-status-failed",
}

const TEXT: Record<TaskStatus, string> = {
  pending: "text-muted-foreground",
  running: "text-status-running",
  done: "text-status-done",
  failed: "text-status-failed",
}

export function StatusDot({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden="true">
      {status === "running" && (
        <span className="absolute inset-0 rounded-full bg-status-running opacity-60 motion-safe:animate-ping" />
      )}
      <span className={cn("relative size-2 rounded-full", DOT[status])} />
    </span>
  )
}

export function StatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  // Failed stands out from the rest: a tinted pill with an icon, so it is clear without relying on colour.
  if (status === "failed") {
    return (
      <span
        className={cn(
          "inline-flex w-fit items-center gap-1 rounded-full bg-status-failed/10 px-2 py-0.5 text-xs font-medium text-status-failed ring-1 ring-status-failed/25 ring-inset",
          className
        )}
      >
        <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
        {STATUS_LABEL.failed}
      </span>
    )
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", TEXT[status], className)}>
      <StatusDot status={status} />
      {STATUS_LABEL[status]}
    </span>
  )
}
