import { Trash2 } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { PageHeader } from "@/components/PageHeader"
import { StatusDot } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useAppData } from "@/data/store"
import type { Teammate } from "@/data/types"
import { NewTeammateDialog } from "./NewTeammateDialog"

// US03: list saved teammates with their name and role.
export function TeammatesPage() {
  const { teammates, tasks, providers } = useAppData()

  return (
    <div className="space-y-8">
      <PageHeader
        title="Teammates"
        description="Each teammate has a job and a model. Hand it tasks from the Tasks page."
        actions={<NewTeammateDialog />}
      />

      {teammates.length === 0 ? (
        <div className="rounded-xl border border-dashed px-6 py-12 text-center">
          <p className="font-medium">No teammates yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one for a job you repeat, like research or writing emails.
          </p>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {teammates.map((t) => {
            const working = tasks.filter((k) => k.teammateId === t.id && k.status === "running").length
            const provider = providers.find((p) => p.id === t.providerId)
            return (
              <li key={t.id} className="flex items-center gap-1 pr-3">
                <Link
                  to={`/app/tasks?teammate=${t.id}`}
                  className="grid min-w-0 flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-muted/50 sm:grid-cols-[auto_1fr_13rem] sm:items-center"
                >
                  <TeammateAvatar teammate={t} size="lg" className="row-span-2 sm:row-span-1" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      {t.name}
                      {working > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-normal text-status-running">
                          <StatusDot status="running" />
                          {working} working
                        </span>
                      )}
                    </p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{t.role}</p>
                  </div>
                  <div className="col-start-2 min-w-0 space-y-1 sm:col-start-auto sm:text-right">
                    <p className="truncate font-mono text-xs">{t.model}</p>
                    {provider && <p className="truncate text-xs text-muted-foreground">on {provider.name}</p>}
                  </div>
                </Link>
                <NewTeammateDialog teammate={t} />
                <DeleteTeammateDialog teammate={t} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function DeleteTeammateDialog({ teammate }: { teammate: Teammate }) {
  const { tasks, removeTeammate } = useAppData()
  const [open, setOpen] = useState(false)
  const ownTasks = tasks.filter((k) => k.teammateId === teammate.id)
  const busy = ownTasks.some((k) => k.status === "running" || k.status === "pending")

  async function remove() {
    try {
      await removeTeammate(teammate.id)
      toast.success(`Deleted ${teammate.name}`)
      setOpen(false)
    } catch {
      toast.error("Could not delete the teammate. Try again.")
    }
  }

  let message = "This can't be undone."
  if (ownTasks.length > 0) message = `This also deletes ${ownTasks.length === 1 ? "its task" : `its ${ownTasks.length} tasks`}.`
  if (busy) message = `${teammate.name} is still working. Wait for its tasks to finish first.`

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${teammate.name}`} />}>
        <Trash2 />
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete {teammate.name}?</DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button variant="destructive" onClick={remove} disabled={busy}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
