import type { CSSProperties } from "react"
import { StatusBadge } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import type { TaskStatus } from "@/data/types"

// x0/y0/r0: scattered spot beside the headline. Scrolling pulls each card into a centred stack.
const CARDS = [
  { name: "Research", hue: 210, task: "Summarise the week 6 slides", x0: "-36rem", y0: "-13rem", r0: "-4deg" },
  { name: "Writer", hue: 25, task: "Reply to Maya about Thursday", x0: "36rem", y0: "-15rem", r0: "4deg" },
  { name: "Planner", hue: 290, task: "Checklist for moving day", x0: "-33rem", y0: "4rem", r0: "3deg" },
  { name: "Research", hue: 210, task: "Compare three laptops", x0: "37rem", y0: "2rem", r0: "-3deg" },
]

// Decorative. Reads --p (0 to 1, hero scroll progress) from the pinned hero section.
// stage -1: all waiting; 0 to 4: working, with that many marked done.
export function HeroSideTasks({ stage }: { stage: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      {CARDS.map((c, i) => {
        const status: TaskStatus = stage < 0 ? "pending" : i < stage ? "done" : "running"
        return (
          <div
            key={i}
            style={
              {
                "--x0": c.x0,
                "--y0": c.y0,
                "--r0": c.r0,
                "--y1": `${(i - 1.5) * 5.75}rem`,
                // 0 while scattered, 1 once stacked; eased out.
                "--t": "clamp(0, (var(--p, 0) - 0.1) / 0.4, 1)",
                "--e": "calc(var(--t) * (2 - var(--t)))",
                transform:
                  "translate(calc(var(--x0) * (1 - var(--e))), calc(var(--y0) * (1 - var(--e)) + var(--y1) * var(--e))) rotate(calc(var(--r0) * (1 - var(--e)))) scale(calc(0.85 + 0.15 * var(--e)))",
              } as CSSProperties
            }
            className="absolute top-1/2 left-1/2 -mt-10 -ml-36 w-72"
          >
            <div
              data-reveal
              style={{ "--rd": `${500 + i * 120}ms` } as CSSProperties}
              className="relative overflow-hidden rounded-xl border bg-card/90 p-3.5 shadow-[0_18px_36px_-22px_rgba(16,24,40,0.35)] backdrop-blur-sm dark:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.7)]"
            >
              <div className="flex items-center gap-2">
                <TeammateAvatar teammate={c} size="sm" />
                <span className="text-xs font-medium">{c.name}</span>
                <StatusBadge status={status} className="ml-auto" />
              </div>
              <p className="mt-2.5 truncate text-left text-[13px] text-muted-foreground">{c.task}</p>
              {status === "running" && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-status-running/15">
                  <span className="block h-full w-1/3 bg-status-running motion-safe:animate-[encore-progress_1.6s_cubic-bezier(0.65,0,0.35,1)_infinite]" />
                </span>
              )}
            </div>
          </div>
        )
      })}
      <p
        style={{ opacity: "clamp(0, (var(--p, 0) - 0.86) / 0.1, 1)", transform: "translateY(calc((1 - clamp(0, (var(--p, 0) - 0.86) / 0.1, 1)) * 1rem))" }}
        className="absolute inset-x-0 top-1/2 mt-[13.5rem] px-6 text-center text-lg font-medium tracking-tight"
      >
        Four tasks handed off. All four came back done.
      </p>
    </div>
  )
}
