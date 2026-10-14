import { cn } from "@/lib/utils"

// An open loop that returns to a dot: work goes out and comes back done.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-5", className)}>
      <path
        d="M18.5 13.5A6.75 6.75 0 1 1 15.6 6.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
      <circle cx="18.6" cy="7.6" r="2.4" fill="var(--brand)" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      Encore
    </span>
  )
}
