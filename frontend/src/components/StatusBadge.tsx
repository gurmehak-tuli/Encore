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
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", TEXT[status], className)}>
      <StatusDot status={status} />
      {STATUS_LABEL[status]}
    </span>
  )
}
