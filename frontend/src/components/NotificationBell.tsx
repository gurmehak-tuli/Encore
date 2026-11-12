import { Bell } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router"
import { StatusBadge } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { finishedSince, notificationsSince, saveLastOpened } from "@/data/notifications"
import { useAppData } from "@/data/store"
import { timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

// Bell with a count of tasks that finished since the user last opened the app.
// The dropdown lists them; clicking one opens its result.
export function NotificationBell() {
  const { tasks, teammates } = useAppData()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [since, setSince] = useState(notificationsSince)
  const [read, setRead] = useState<Set<string>>(() => new Set())

  const finished = finishedSince(tasks, since)
  const unread = finished.filter((k) => !read.has(k.id)).length

  function openTask(id: string) {
    setRead((prev) => new Set(prev).add(id))
    setOpen(false)
    navigate(`/app/tasks/${id}`)
  }

  function markAllRead() {
    const now = new Date().toISOString()
    setSince(now)
    setRead(new Set())
    saveLastOpened(now) // so they stay cleared after a restart too
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
          />
        }
      >
        <Bell />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-failed px-1 text-[10px] leading-none font-semibold text-white tabular-nums"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent className="p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <PopoverTitle className="text-sm font-medium">Finished since you were away</PopoverTitle>
          {finished.length > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Mark all as read
            </button>
          )}
        </div>
        {finished.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Nothing new. Finished tasks show up here.
          </p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {finished.map((k) => {
              const teammate = teammates.find((t) => t.id === k.teammateId)
              return (
                <li key={k.id}>
                  <button
                    type="button"
                    onClick={() => openTask(k.id)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                      !read.has(k.id) && "bg-status-running/5"
                    )}
                  >
                    {teammate && <TeammateAvatar teammate={teammate} size="sm" className="mt-0.5" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{k.prompt}</span>
                      <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <StatusBadge status={k.status} />
                        {teammate?.name}
                        <span className="ml-auto whitespace-nowrap">{timeAgo(k.finishedAt!)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
