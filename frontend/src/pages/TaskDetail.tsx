import { Copy, LoaderCircle, RotateCw, X } from "lucide-react"
import { useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { StatusBadge } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useAppData } from "@/data/store"
import type { Task, Teammate } from "@/data/types"
import { timeAgo } from "@/lib/format"

// US04: click a task to see its status and the AI's output.
export function TaskDetail() {
  const { taskId } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const { tasks, teammates, providers, now } = useAppData()

  const task = tasks.find((k) => k.id === taskId)
  const teammate = teammates.find((t) => t.id === task?.teammateId)
  const provider = providers.find((p) => p.id === teammate?.providerId)
  const close = () => navigate(`/app/tasks${search}`)

  return (
    <Sheet open={Boolean(task)} onOpenChange={(open) => !open && close()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {task && teammate ? (
          <>
            <SheetHeader className="gap-3 border-b px-6 pt-6 pb-5">
              <div className="flex items-center gap-2.5 pr-8">
                <TeammateAvatar teammate={teammate} />
                <span className="font-medium">{teammate.name}</span>
                <StatusBadge status={task.status} className="ml-auto" />
              </div>
              <SheetTitle className="text-lg leading-snug font-semibold tracking-[-0.01em]">{task.prompt}</SheetTitle>
              <SheetDescription className="text-xs">
                Assigned {timeAgo(task.createdAt, now)} using <span className="font-mono">{teammate.model}</span>
                {provider && ` on ${provider.name}`}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <TaskResult task={task} teammate={teammate} />
            </div>
          </>
        ) : (
          <SheetHeader className="p-6">
            <SheetTitle>Task not found</SheetTitle>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  )
}

function TaskResult({ task, teammate }: { task: Task; teammate: Teammate }) {
  const { retryTask, cancelTask } = useAppData()
  const [retrying, setRetrying] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  async function retry() {
    setRetrying(true)
    try {
      await retryTask(task.id)
      toast.success(`Sent it back to ${teammate.name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't retry the task. Try again.")
    } finally {
      setRetrying(false)
    }
  }

  async function cancel() 
  {
    setCancelling(true)
    try {
      await cancelTask(task.id)
      toast.success(`Task cancelled. ${teammate.name} won't work on it anymore.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't cancel the task. Try again.")
    } finally {
      setCancelling(false)
    }
  }

  if (task.status === "pending") {
    return <p className="text-sm text-muted-foreground">Waiting for {teammate.name} to start. Results show up here.</p>
  }
  if (task.status === "running") {
    return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 text-status-running motion-safe:animate-spin" />
        {teammate.name} is working on this. You can close this and come back.
      </p>
      <Button variant="outline" size="sm" onClick={cancel} disabled={cancelling}>
        <X />
        {cancelling ? "Cancelling…" : "Cancel task"}
      </Button>
    </div>
  )
  }
  if (task.status === "failed") {
    return (
      <div className="space-y-3 rounded-xl border border-status-failed/30 bg-status-failed/5 p-4 text-sm">
        <p className="font-medium text-status-failed">This task didn't finish</p>
        <p className="text-foreground/80">{task.error || "No error message was returned. Check the model settings and try again."}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={retry} disabled={retrying}>
            <RotateCw className={retrying ? "motion-safe:animate-spin" : undefined} />
            {retrying ? "Retrying…" : "Retry"}
          </Button>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/app/settings" />}>
            Open settings
          </Button>
        </div>
      </div>
    )
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(task.output ?? "")
      toast.success("Result copied")
    } catch {
      toast.error("Couldn't copy the result. Select the text and copy it instead.")
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Result</h3>
        <Button variant="ghost" size="sm" onClick={copy}>
          <Copy />
          Copy result
        </Button>
      </div>
      <div className="text-[15px] leading-relaxed whitespace-pre-wrap">{task.output}</div>
      {task.finishedAt && (
        <p className="pt-2 text-xs text-muted-foreground">Finished {timeAgo(task.finishedAt)}</p>
      )}
    </div>
  )
}
