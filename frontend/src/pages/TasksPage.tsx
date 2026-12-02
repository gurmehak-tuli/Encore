import { ChevronRight, ScrollText, X } from "lucide-react"
import { useState, type CSSProperties, type ReactNode } from "react"
import { Link, Outlet, useLocation, useSearchParams } from "react-router"
import { StatusBadge, StatusDot } from "@/components/StatusBadge"
import { TaskComposer } from "@/components/TaskComposer"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { useAppData } from "@/data/store"
import type { Task, TaskStatus, Teammate } from "@/data/types"
import { timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

// What needs you first: failures, then work in motion, then the queue, then results.
const SECTIONS: { status: TaskStatus; title: string }[] = [
  { status: "failed", title: "Needs your attention" },
  { status: "running", title: "In progress" },
  { status: "pending", title: "Waiting to start" },
  { status: "done", title: "Done" },
]

type GroupBy = "status" | "teammate"

type TaskGroup = {
  key: string
  title: string
  icon: ReactNode
  tasks: Task[]
  failed?: boolean
}

function groupTasks(groupBy: GroupBy, tasks: Task[], teammates: Teammate[]): TaskGroup[] {
  const groups: TaskGroup[] =
    groupBy === "status"
      ? SECTIONS.map(({ status, title }) => ({
          key: status,
          title,
          icon: <StatusDot status={status} />,
          tasks: tasks.filter((k) => k.status === status),
          failed: status === "failed",
        }))
      : teammates.map((t) => ({
          key: t.id,
          title: t.name,
          icon: <TeammateAvatar teammate={t} size="sm" />,
          tasks: tasks.filter((k) => k.teammateId === t.id),
        }))
  return groups.filter((g) => g.tasks.length > 0)
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

function summary(tasks: Task[], teammates: Teammate[]) {
  const running = tasks.filter((k) => k.status === "running")
  const waiting = tasks.filter((k) => k.status === "pending").length
  const failed = tasks.filter((k) => k.status === "failed").length
  const parts: string[] = []
  if (running.length === 1) {
    const who = teammates.find((t) => t.id === running[0].teammateId)?.name ?? "A teammate"
    parts.push(`${who} is working on a task`)
  } else if (running.length > 1) parts.push(`${running.length} tasks are in progress`)
  if (waiting) parts.push(`${waiting} waiting to start`)
  if (failed) parts.push(`${failed} need${failed === 1 ? "s" : ""} a look`)
  if (parts.length === 0) return "Everything is done. Hand off something new below."
  return parts.join(", ") + "."
}

// US01 + US02: assign tasks, then see each teammate's tasks and their status.
export function TasksPage() {
  const { teammates, tasks, refreshing } = useAppData()
  const [params, setParams] = useSearchParams()
  const focusId = params.get("teammate")
  const focused = teammates.find((t) => t.id === focusId)
  const visible = focused ? tasks.filter((k) => k.teammateId === focused.id) : tasks
  const groupBy: GroupBy = params.get("group") === "teammate" ? "teammate" : "status"
  const groups = groupTasks(groupBy, visible, teammates)
  const [today] = useState(() => new Date())

  // Change one search param and keep the rest, so focusing a teammate
  // doesn't reset the grouping and the other way around.
  function setParam(name: string, value: string | null) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    })
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em]">{greeting(today.getHours())}</h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">{summary(tasks, teammates)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {today.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </header>

      <TaskComposer key={focused?.id} defaultTeammateId={focused?.id} />

      {teammates.length > 0 && (
        <section aria-labelledby="board-title">
          <div className="flex items-center justify-between pb-3">
            <h2 id="board-title" className="text-sm font-medium text-muted-foreground">
              Your teammates
            </h2>
            {focused && (
              <button
                type="button"
                onClick={() => setParam("teammate", null)}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                Show everyone
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teammates.map((t) => (
              <TeammateCard
                key={t.id}
                teammate={t}
                tasks={tasks.filter((k) => k.teammateId === t.id)}
                selected={t.id === focused?.id}
                dimmed={Boolean(focused) && t.id !== focused?.id}
                onSelect={() => setParam("teammate", t.id === focused?.id ? null : t.id)}
              />
            ))}
          </div>
        </section>
      )}

      <div className="space-y-8">
        {visible.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              Tasks
              {refreshing && (
                <span className="inline-flex items-center gap-1.5 text-xs font-normal" title="Updates every 5 seconds while a task is running">
                  <StatusDot status="running" />
                  Live
                </span>
              )}
            </h2>
            <GroupToggle value={groupBy} onChange={(g) => setParam("group", g === "teammate" ? g : null)} />
          </div>
        )}
        {groups.map((group) => (
          <section key={group.key} aria-labelledby={`sec-${group.key}`}>
            <h2 id={`sec-${group.key}`} className="flex items-center gap-2 pb-2.5 text-sm font-medium">
              {group.icon}
              {group.title}
              <span className="font-normal text-muted-foreground tabular-nums">{group.tasks.length}</span>
            </h2>
            <ul
              className={cn(
                "divide-y overflow-hidden rounded-xl border bg-card",
                group.failed && "border-status-failed/30"
              )}
            >
              {group.tasks.map((k) => (
                <TaskRow
                  key={k.id}
                  task={k}
                  teammate={teammates.find((t) => t.id === k.teammateId)}
                  showTeammate={groupBy === "status"}
                />
              ))}
            </ul>
          </section>
        ))}
        {visible.length === 0 && (
          <p className="rounded-xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">
            {focused ? `${focused.name} has no tasks yet.` : "No tasks yet."} Describe one above to get started.
          </p>
        )}
      </div>

      <Outlet />
    </div>
  )
}

function TeammateCard({
  teammate,
  tasks,
  selected,
  dimmed,
  onSelect,
}: {
  teammate: Teammate
  tasks: Task[]
  selected: boolean
  dimmed: boolean
  onSelect: () => void
}) {
  const current = tasks.find((k) => k.status === "running")
  const waiting = tasks.filter((k) => k.status === "pending").length
  const done = tasks.filter((k) => k.status === "done").length

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      style={{ "--h": teammate.hue } as CSSProperties}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border p-4 text-left transition-[border-color,opacity,box-shadow] duration-200",
        "bg-[linear-gradient(160deg,oklch(0.965_0.025_var(--h)),var(--card)_55%)] dark:bg-[linear-gradient(160deg,oklch(0.27_0.035_var(--h)),var(--card)_55%)]",
        "hover:border-foreground/20",
        selected && "border-ring/60 shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_14%,transparent)]",
        dimmed && "opacity-55 hover:opacity-100"
      )}
    >
      <div className="flex items-center gap-2.5">
        <TeammateAvatar teammate={teammate} />
        <span className="font-medium">{teammate.name}</span>
        <span className="ml-auto">
          {current ? <StatusBadge status="running" /> : <span className="text-xs text-muted-foreground">Free</span>}
        </span>
      </div>
      <p className={cn("mt-3 line-clamp-2 min-h-10 text-sm", current ? "text-foreground" : "text-muted-foreground")}>
        {current ? current.prompt : teammate.role}
      </p>
      <p className="mt-3 text-xs text-muted-foreground tabular-nums">
        {waiting} waiting, {done} done
      </p>
      {current && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-status-running/15">
          <span className="block h-full w-1/3 bg-status-running motion-safe:animate-[encore-progress_1.6s_cubic-bezier(0.65,0,0.35,1)_infinite]" />
        </span>
      )}
    </button>
  )
}

const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "status", label: "Status" },
  { value: "teammate", label: "Teammate" },
]

function GroupToggle({ value, onChange }: { value: GroupBy; onChange: (value: GroupBy) => void }) {
  return (
    <div role="radiogroup" aria-label="Group tasks by" className="flex items-center gap-1 text-sm">
      <span className="pr-1 text-muted-foreground">Group by</span>
      {GROUP_OPTIONS.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full border px-3 py-1 transition-colors",
              selected
                ? "border-foreground/20 bg-muted font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function TaskRow({ task, teammate, showTeammate }: { task: Task; teammate?: Teammate; showTeammate: boolean }) {
  const { search } = useLocation()
  const { now } = useAppData()
  return (
    <li>
      <Link
        to={`/app/tasks/${task.id}${search}`}
        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
      >
        {showTeammate && teammate && <TeammateAvatar teammate={teammate} size="sm" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{task.prompt}</span>
          {task.status === "failed" && task.error && (
            <span className="block truncate text-xs text-status-failed">{task.error}</span>
          )}
          {(task.savedScript || task.fromScriptId) && (
            <span className="flex items-center gap-1 text-xs text-status-done">
              <ScrollText className="size-3.5" aria-hidden="true" />
              {task.savedScript ? "Saved script" : "Ran from a saved script"}
            </span>
          )}
        </span>
        {showTeammate && <span className="hidden text-xs text-muted-foreground sm:inline">{teammate?.name}</span>}
        <StatusBadge status={task.status} className="w-18 shrink-0" />
        <span className="hidden w-24 text-right text-xs sm:inline whitespace-nowrap text-muted-foreground">
          {timeAgo(task.finishedAt ?? task.createdAt, now)}
        </span>
        <ChevronRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  )
}
