import type { CSSProperties } from "react"
import type { Teammate } from "@/data/types"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"

const SIZES = {
  sm: "size-5 rounded-[5px] text-[9px]",
  md: "size-7 rounded-[7px] text-[11px]",
  lg: "size-10 rounded-[10px] text-sm",
}

// Each teammate keeps one colour everywhere it appears, so a glance at
// the task list shows who is doing what.
export function TeammateAvatar({
  teammate,
  size = "md",
  className,
}: {
  teammate: Pick<Teammate, "name" | "hue">
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      style={{ "--h": teammate.hue } as CSSProperties}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold tracking-tight select-none",
        "bg-[oklch(0.93_0.045_var(--h))] text-[oklch(0.42_0.13_var(--h))]",
        "dark:bg-[oklch(0.38_0.09_var(--h))] dark:text-[oklch(0.93_0.07_var(--h))]",
        SIZES[size],
        className
      )}
    >
      {initials(teammate.name)}
    </span>
  )
}
