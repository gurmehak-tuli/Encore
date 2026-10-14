import { ListChecks, LoaderCircle, SlidersHorizontal, Users } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { LogoMark } from "@/components/Logo"
import { StatusBadge } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import type { TaskStatus } from "@/data/types"
import { cn, prefersReducedMotion } from "@/lib/utils"

const research = { name: "Research", hue: 210 }
const writer = { name: "Writer", hue: 25 }
const planner = { name: "Planner", hue: 290 }

const LIVE_TASK = "Reply to Maya and move our call to Thursday"
const LIVE_RESULT = [
  "Hi Maya,",
  "Would Thursday at 2pm work instead? I'll keep it to 15 minutes and bring the two logo directions so we can decide on the call.",
  "Thanks for being flexible,",
  "Sam",
]

// A faithful, static picture of the app with one live moment: a task is
// handed to Writer and comes back done. Plays once when scrolled into view; reduced motion shows the end.
export function ProductShot() {
  const ref = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<TaskStatus>(() => (prefersReducedMotion() ? "done" : "pending"))

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    let t1 = 0
    let t2 = 0
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        t1 = window.setTimeout(() => setStatus("running"), 1400)
        t2 = window.setTimeout(() => setStatus("done"), 3800)
      },
      { threshold: 0.4 }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-label="Encore app preview"
      role="img"
      className="overflow-hidden rounded-2xl border bg-card text-left shadow-[0_1px_1px_rgba(0,0,0,0.04),0_30px_80px_-30px_rgba(16,24,40,0.35)] ring-1 ring-black/[0.02] dark:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]"
    >
      {/* Window bar */}
      <div className="flex h-10 items-center gap-2 border-b bg-background/60 px-4">
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="mx-auto text-xs text-muted-foreground">Encore</span>
        <span className="w-12" />
      </div>

      <div className="grid h-[30rem] grid-cols-1 md:grid-cols-[11.5rem_1fr] lg:grid-cols-[11.5rem_1fr_19rem]">
        {/* Sidebar */}
        <div className="hidden flex-col gap-5 border-r bg-background/50 p-3 text-[13px] md:flex">
          <span className="flex items-center gap-1.5 px-2 pt-1 font-semibold">
            <LogoMark className="size-4" /> Encore
          </span>
          <div className="space-y-0.5">
            <SideItem icon={ListChecks} label="Tasks" active />
            <SideItem icon={Users} label="Teammates" />
            <SideItem icon={SlidersHorizontal} label="Settings" />
          </div>
          <div className="space-y-0.5">
            <p className="px-2 pb-1 text-[11px] text-muted-foreground">Your teammates</p>
            {[research, writer, planner].map((t) => (
              <span key={t.name} className="flex items-center gap-2 rounded-md px-2 py-1 text-muted-foreground">
                <TeammateAvatar teammate={t} size="sm" />
                {t.name}
                {t.name === "Writer" && status === "running" && (
                  <span className="ml-auto size-1.5 rounded-full bg-status-running" />
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Task list */}
        <div className="min-w-0 space-y-4 overflow-hidden p-5">
          <div>
            <p className="text-lg font-semibold tracking-tight">Tasks</p>
            <p className="text-xs text-muted-foreground">
              {status === "done" ? "1 working" : "2 working"}, {status === "pending" ? "1 waiting" : "nothing waiting"}
            </p>
          </div>

          <Group teammate={writer}>
            <Row status={status} text={LIVE_TASK} time="just now" highlight />
            <Row status="done" text="Cover letter for the UX internship at Northwind" time="1 hour ago" />
          </Group>
          <Group teammate={research}>
            <Row status="running" text="Find three papers on local AI models and summarise each" time="4 min ago" />
          </Group>
          <Group teammate={planner}>
            <Row status="done" text="Plan next week around two deadlines and a shift" time="2 hours ago" />
          </Group>
        </div>

        {/* Detail panel */}
        <div className="hidden min-w-0 flex-col border-l bg-background/40 lg:flex">
          <div className="space-y-2.5 border-b p-4">
            <div className="flex items-center gap-2 text-[13px]">
              <TeammateAvatar teammate={writer} size="sm" />
              <span className="font-medium">Writer</span>
              <StatusBadge status={status} className="ml-auto" />
            </div>
            <p className="text-sm leading-snug font-semibold">{LIVE_TASK}</p>
            <p className="font-mono text-[10px] text-muted-foreground">openai/gpt-4o-mini on My OpenRouter</p>
          </div>
          <div className="relative flex-1 p-4 text-[13px] leading-relaxed">
            <p
              className={cn(
                "absolute inset-4 flex items-start gap-2 text-muted-foreground transition-opacity duration-300",
                status === "done" ? "opacity-0" : "opacity-100"
              )}
            >
              {status === "running" ? (
                <>
                  <LoaderCircle className="size-3.5 translate-y-1 text-status-running motion-safe:animate-spin" />
                  Writer is working on this.
                </>
              ) : (
                "Waiting for Writer to start."
              )}
            </p>
            <div
              className={cn(
                "space-y-2.5 transition-[opacity,transform] duration-500 ease-out",
                status === "done" ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
              )}
            >
              <p className="text-xs font-medium text-muted-foreground">Result</p>
              {LIVE_RESULT.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function SideItem({ icon: Icon, label, active }: { icon: typeof ListChecks; label: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1",
        active ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

function Group({ teammate, children }: { teammate: { name: string; hue: number }; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 pb-1.5 text-[13px] font-medium">
        <TeammateAvatar teammate={teammate} size="sm" />
        {teammate.name}
      </div>
      <div className="divide-y overflow-hidden rounded-lg border bg-card">{children}</div>
    </div>
  )
}

function Row({ status, text, time, highlight }: { status: TaskStatus; text: string; time: string; highlight?: boolean }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[4.75rem_1fr_auto] items-center gap-3 px-3 py-2 text-[13px]",
        highlight && "bg-muted/60"
      )}
    >
      <StatusBadge status={status} />
      <span className="truncate">{text}</span>
      <span className="text-[11px] whitespace-nowrap text-muted-foreground">{time}</span>
    </div>
  )
}
