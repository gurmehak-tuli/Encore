import { useEffect, useRef } from "react"
import { cn, prefersReducedMotion } from "@/lib/utils"

const CELL = 14 // grid spacing in CSS px
const FRAME_MS = 42 // ~24fps is plenty for a slow drift

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const hash = (i: number, j: number) => {
  const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453
  return s - Math.floor(s)
}

// Decorative pixel grid: patches of dots, dashes and squares drift and fade at the sides,
// leaving the middle clear for the headline. Takes its colour from CSS `color`.
export function PixelField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const still = prefersReducedMotion()
    let w = 0
    let h = 0
    let raf = 0
    let last = 0

    function draw(ms: number) {
      if (!canvas || !ctx) return
      const t = ms / 1000
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = getComputedStyle(canvas).color // follows the light/dark theme
      const cols = Math.ceil(w / CELL)
      const rows = Math.ceil(h / CELL)
      for (let i = 0; i <= cols; i++) {
        const x = i * CELL
        const side = smooth(0.22, 0.62, Math.abs(x - w / 2) / (w / 2))
        if (side === 0) continue
        for (let j = 0; j <= rows; j++) {
          const y = j * CELL
          const weight = side * smooth(0, 0.2, y / h) * smooth(0, 0.2, 1 - y / h)
          // A few slow sine waves summed: cheap noise that drifts patches across the grid.
          const n =
            (Math.sin(i * 0.21 + t * 0.5) +
              Math.sin(j * 0.17 - t * 0.35) +
              Math.sin((i + j) * 0.09 + t * 0.25) +
              Math.sin((i - j) * 0.13 - t * 0.4)) /
            4
          // Stretch the noise so patches read as clearly full or empty.
          const v = smooth(0.15, 0.85, n * 0.5 + 0.5) * weight
          if (v < 0.3) continue
          const twinkle = 0.55 + 0.45 * Math.sin(t * 1.5 + hash(i, j) * 6.283)
          ctx.globalAlpha = ((v - 0.3) / 0.7) * twinkle
          if (v > 0.7) ctx.fillRect(x - 1.5, y - 1.5, 3.5, 3.5)
          else if (v > 0.5) ctx.fillRect(x - 3, y - 0.5, 7, 1.5)
          else ctx.fillRect(x - 0.75, y - 0.75, 1.75, 1.75)
        }
      }
      ctx.globalAlpha = 1
    }

    function resize() {
      if (!canvas || !ctx) return
      const dpr = Math.min(window.devicePixelRatio, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(last)
    }

    function frame(ms: number) {
      raf = requestAnimationFrame(frame)
      if (ms - last < FRAME_MS) return
      last = ms
      draw(ms)
    }

    const sizer = new ResizeObserver(resize)
    sizer.observe(canvas)
    // Only animate while the canvas is on screen.
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (e.isIntersecting && !still) raf = requestAnimationFrame(frame)
    })
    seen.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      sizer.disconnect()
      seen.disconnect()
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none size-full", className)} />
}
