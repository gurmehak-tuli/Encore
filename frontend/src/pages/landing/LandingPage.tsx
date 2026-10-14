import { HardDrive, KeyRound, Laptop } from "lucide-react"
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"
import { Link } from "react-router"
import { Logo, LogoMark } from "@/components/Logo"
import { StatusBadge } from "@/components/StatusBadge"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { Button } from "@/components/ui/button"
import { cn, prefersReducedMotion } from "@/lib/utils"
import { HeroSideTasks } from "./HeroSideTasks"
import { PixelField } from "./PixelField"
import { ProductShot } from "./ProductShot"

const GITHUB_URL = "https://github.com/gurmehak-tuli/Encore"

// Hash routing owns the URL fragment, so in-page links scroll by id instead.
function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" })
}

// Stagger delay for a [data-reveal] element.
const delay = (ms: number) => ({ "--rd": `${ms}ms` }) as CSSProperties

export function LandingPage() {
  // Flip each [data-reveal] to "in" the first time it scrolls into view; CSS does the motion.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.setAttribute("data-reveal", "in")
          io.unobserve(e.target)
        }
      },
      { rootMargin: "0px 0px -12% 0px" }
    )
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <div className="min-h-svh overflow-x-clip bg-background">
      <SiteHeader />
      <main>
        <Hero />
        <WorksWith />
        <Cast />
        <Features />
        <HowItWorks />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  )
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/75 backdrop-blur-md">
      <nav aria-label="Site" className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-6">
        <Link to="/" className="text-[15px]">
          <Logo />
        </Link>
        <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <button type="button" onClick={() => scrollTo("teammates")} className="hover:text-foreground">
            Teammates
          </button>
          <button type="button" onClick={() => scrollTo("features")} className="hover:text-foreground">
            Features
          </button>
          <button type="button" onClick={() => scrollTo("how")} className="hover:text-foreground">
            How it works
          </button>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-foreground">
            GitHub
          </a>
        </div>
        <Button size="sm" className="ml-auto h-8 px-3" render={<Link to="/app/tasks" />}>
          Open Encore
        </Button>
      </nav>
    </header>
  )
}

// The logo's open loop, drawn large and faint behind the hero.
function HeroLoop() {
  const path = "M18.5 13.5A6.75 6.75 0 1 1 15.6 6.2"
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="pointer-events-none absolute top-6 left-1/2 -z-10 w-[56rem] max-w-none -translate-x-1/2 opacity-70 md:top-0"
    >
      <path d={path} fill="none" stroke="var(--border)" strokeWidth="0.06" />
      <path d={path} fill="none" stroke="var(--border)" strokeWidth="0.03" transform="translate(12 12) scale(1.35) translate(-12 -12)" />
    </svg>
  )
}

// Pins the hero for a stretch of scrolling and publishes progress through it as --p (0 to 1).
// Progress eases toward the real scroll position each frame, so the scrubbed motion glides.
function useHeroScroll(onProgress: (p: number) => void) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    let current = 0
    let raf = 0
    const target = () => {
      const r = el.getBoundingClientRect()
      return Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)))
    }
    const frame = () => {
      const t = target()
      current += (t - current) * 0.14
      if (Math.abs(t - current) < 0.0005) current = t
      el.style.setProperty("--p", current.toFixed(4))
      onProgress(current)
      raf = current === t ? 0 : requestAnimationFrame(frame)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }
    kick()
    window.addEventListener("scroll", kick, { passive: true })
    window.addEventListener("resize", kick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", kick)
      window.removeEventListener("resize", kick)
    }
  }, [onProgress])
  return ref
}

// The headline fades and lifts away over the first fifth of the pinned scroll.
const COPY_EXIT: CSSProperties = {
  opacity: "clamp(0, 1 - var(--p, 0) * 5, 1)",
  transform: "translateY(calc(clamp(0, var(--p, 0) * 5, 1) * -5rem)) scale(calc(1 - clamp(0, var(--p, 0) * 5, 1) * 0.06))",
}

// Hero card stage: -1 before scrolling starts (all waiting), then how many of the four are done.
const doneCount = (p: number) => (p < 0.08 ? -1 : [0.6, 0.67, 0.74, 0.81].filter((at) => p > at).length)

function Hero() {
  const [stage, setStage] = useState(-1)
  const ref = useHeroScroll(useCallback((p: number) => setStage(doneCount(p)), []))

  return (
    <>
      <section ref={ref} className="relative isolate h-[220svh] md:h-[260svh] motion-reduce:h-auto">
        <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden pt-14 motion-reduce:static motion-reduce:h-auto motion-reduce:pt-20 motion-reduce:pb-8">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 -z-20 h-[44rem] bg-[radial-gradient(60rem_28rem_at_50%_0%,color-mix(in_oklab,var(--brand)_12%,transparent),transparent_70%)]"
          />
          <PixelField className="absolute inset-0 -z-10 text-foreground/70" />
          <HeroLoop />
          <HeroSideTasks stage={stage} />
          <div style={COPY_EXIT} className="mx-auto max-w-6xl px-6 text-center">
            <h1 data-reveal className="mx-auto max-w-4xl text-[clamp(2.9rem,7.4vw,5.6rem)] leading-[0.95] font-semibold tracking-[-0.05em] text-balance">
              Hand off the task.
              <br />
              It comes back done.
            </h1>
            <p data-reveal style={delay(90)} className="mx-auto mt-7 max-w-[36rem] text-lg leading-relaxed text-pretty text-muted-foreground">
              Encore gives you AI teammates for the jobs you keep repeating. Describe the task, pick who does it, and
              come back to the result, using a key you already pay for or a free model on your own computer.
            </p>
            <div data-reveal style={delay(180)} className="mt-9 flex flex-wrap justify-center gap-3">
              <Button size="lg" className="h-11 px-5 text-[15px]" render={<Link to="/app/tasks" />}>
                Open Encore
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-11 bg-background/60 px-5 text-[15px]"
                render={<a href={GITHUB_URL} target="_blank" rel="noreferrer" />}
              >
                View on GitHub
              </Button>
            </div>
            <p data-reveal style={delay(240)} className="mt-5 text-sm text-muted-foreground">
              Free and open source. Mac, Windows and Linux.
            </p>
          </div>
        </div>
      </section>

      <div
        data-reveal
        style={{ "--ry": "4rem", "--rs": "0.97" } as CSSProperties}
        className="relative mx-auto max-w-6xl px-4 md:px-6"
      >
        <ProductShot />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-28 bg-gradient-to-b from-transparent to-background"
        />
      </div>
    </>
  )
}

const PROVIDERS = ["Ollama", "LM Studio", "OpenRouter", "OpenAI", "Anthropic", "Any OpenAI-compatible server"]

function WorksWith() {
  return (
    <section aria-labelledby="works-with" className="mx-auto max-w-6xl px-6 pt-10 pb-24">
      <h2 id="works-with" className="text-center text-sm text-muted-foreground">
        Works with the models you already use
      </h2>
      <ul data-reveal className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {PROVIDERS.map((p) => (
          <li key={p} className="text-base font-semibold tracking-tight text-foreground/55 md:text-lg">
            {p}
          </li>
        ))}
      </ul>
    </section>
  )
}

const CAST = [
  {
    name: "Research",
    hue: 210,
    role: "Finds sources, reads them and writes short summaries with links.",
    model: "gemini-2.5-flash",
    done: 18,
  },
  {
    name: "Writer",
    hue: 25,
    role: "Drafts emails, cover letters and posts in your voice.",
    model: "gpt-4o-mini",
    done: 42,
  },
  {
    name: "Planner",
    hue: 290,
    role: "Turns big projects into steps with time estimates.",
    model: "qwen3:8b · local",
    done: 9,
  },
]

// Cast cards start stacked in the middle and fan out to their places.
const FAN_FROM = [
  { "--rx": "35%", "--ry": "6rem" },
  { "--rx": "0", "--ry": "1rem" },
  { "--rx": "-35%", "--ry": "-5rem" },
]

function Cast() {
  return (
    <section id="teammates" className="scroll-mt-16 border-t">
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-28 lg:grid-cols-[0.9fr_1.1fr]">
        <div data-reveal>
          <h2 className="text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
            A teammate for every job you repeat
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            Give each teammate a name, a job and a model. Each one keeps its own colour, so a glance at your task list
            shows who is doing what.
          </p>
          <ul className="mt-8 space-y-3 text-[15px]">
            <li className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
              Mix models: a free local one for quick jobs, a paid one for hard ones.
            </li>
            <li className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
              Write the job once. Every task after that is one sentence.
            </li>
          </ul>
        </div>

        <div className="relative mx-auto h-[26rem] w-full max-w-lg">
          {CAST.map((c, i) => (
            <article
              key={c.name}
              data-reveal
              style={{ ...delay(150 + i * 110), ...FAN_FROM[i] } as CSSProperties}
              className={cn(
                "absolute w-[16.5rem] rounded-2xl border bg-card p-5 shadow-[0_20px_40px_-24px_rgba(16,24,40,0.35)] transition-transform duration-300 ease-out dark:shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)]",
                "[@media(hover:hover)]:hover:-translate-y-1.5",
                i === 0 && "top-0 left-0 -rotate-[5deg]",
                i === 1 && "top-24 left-1/2 z-10 -translate-x-1/2 rotate-[1deg] [@media(hover:hover)]:hover:-translate-x-1/2",
                i === 2 && "top-48 right-0 z-20 rotate-[5deg]"
              )}
            >
              <div className="flex items-center gap-3">
                <TeammateAvatar teammate={c} size="lg" />
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{c.model}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{c.role}</p>
              <div className="mt-5 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>{c.done} tasks done</span>
                <StatusBadge status={i === 0 ? "running" : "done"} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="scroll-mt-16 border-t bg-card/40">
      <div className="mx-auto max-w-6xl px-6 py-28">
        <h2 data-reveal className="max-w-2xl text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance">
          Simple to use, and it stays on your computer
        </h2>

        <div data-reveal style={delay(120)} className="mt-14 grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-6">
          <Cell className="md:col-span-4" title="Every task at a glance" body="Waiting, working, done or failed. Open any task to read or copy the result.">
            <div className="divide-y overflow-hidden rounded-xl border bg-background text-[13px]">
              {(
                [
                  ["running", "Summarise the week 6 lecture slides", "Research", 210],
                  ["done", "Cover letter for the Northwind internship", "Writer", 25],
                  ["pending", "Checklist for moving apartments", "Planner", 290],
                  ["failed", "Compare three laptops under $1,200", "Research", 210],
                ] as const
              ).map(([s, text, name, hue]) => (
                <div key={text} className="flex items-center gap-3 px-3.5 py-2.5">
                  <TeammateAvatar teammate={{ name, hue }} size="sm" />
                  <span className="flex-1 truncate">{text}</span>
                  <StatusBadge status={s} />
                </div>
              ))}
            </div>
          </Cell>

          <Cell className="md:col-span-2" title="Any model you like" body="Connect a provider once, then pick it per teammate.">
            <div className="space-y-2 text-[13px]">
              {[
                ["Ollama", "Free", "localhost:11434"],
                ["OpenRouter", "Key saved", "openrouter.ai"],
              ].map(([name, tag, url]) => (
                <div key={name} className="rounded-xl border bg-background px-3.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{name}</span>
                    <span className="text-xs text-muted-foreground">{tag}</span>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">{url}</p>
                </div>
              ))}
            </div>
          </Cell>

          <Cell
            className="md:col-span-3"
            icon={HardDrive}
            title="Runs on your computer"
            body="Your teammates, tasks and results are saved on your machine. There is no Encore server to sign up for."
          >
            <p className="flex items-center gap-2 rounded-xl border bg-background px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">
              <Laptop className="size-3.5 shrink-0" />
              Encore/encore.db, in your app data folder
            </p>
          </Cell>

          <Cell
            className="md:col-span-3"
            icon={KeyRound}
            title="Keys stay locked"
            body="API keys are encrypted on your device and only ever sent to the provider they belong to."
          >
            <p className="flex items-center justify-between rounded-xl border bg-background px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">
              sk-or-••••••••••••••••3f9a
              <span className="font-sans text-xs text-status-done">Encrypted</span>
            </p>
          </Cell>
        </div>
      </div>
    </section>
  )
}

function Cell({
  title,
  body,
  icon: Icon,
  className,
  children,
}: {
  title: string
  body: string
  icon?: typeof HardDrive
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("flex flex-col gap-6 bg-card p-6 md:p-7", className)}>
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          {Icon && <Icon className="size-4 text-muted-foreground" />}
          {title}
        </h3>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      <div className="mt-auto">{children}</div>
    </div>
  )
}

const STEPS = [
  { title: "Create a teammate", body: "Name it after the job and choose the model it runs on." },
  { title: "Describe the task", body: "Write it the way you'd ask a friend. No workflows to build." },
  { title: "Come back to the result", body: "Check the status any time, then read or copy what it made." },
]

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-6 py-28">
        <h2 data-reveal className="text-[clamp(2rem,4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
          Three steps, then it's off your plate
        </h2>
        <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          <span
            aria-hidden="true"
            data-reveal
            style={delay(200)}
            className="reveal-line absolute top-4 right-[16%] left-[4%] hidden h-px bg-border md:block"
          />
          {STEPS.map((s, i) => (
            <li key={s.title} data-reveal style={delay(250 + i * 220)} className="relative">
              <span
                className={cn(
                  "relative z-10 flex size-8 items-center justify-center rounded-full border bg-background font-mono text-sm",
                  i === STEPS.length - 1 && "border-brand bg-brand text-background"
                )}
              >
                {i + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 max-w-xs leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function ClosingCta() {
  return (
    <section className="border-t">
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden px-6 py-32 text-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(36rem_18rem_at_50%_100%,color-mix(in_oklab,var(--brand)_10%,transparent),transparent_70%)]"
        />
        <div data-reveal>
          <LogoMark className="mx-auto size-12" />
          <h2 className="mt-8 text-[clamp(2.25rem,5vw,3.75rem)] leading-[1] font-semibold tracking-[-0.045em]">
            Give your first task away.
          </h2>
          <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground">
            Free, open source, and set up in a couple of minutes.
          </p>
        </div>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button size="lg" className="h-11 px-5 text-[15px]" render={<Link to="/app/tasks" />}>
            Open Encore
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-11 px-5 text-[15px]"
            render={<a href={GITHUB_URL} target="_blank" rel="noreferrer" />}
          >
            View on GitHub
          </Button>
        </div>
      </div>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-muted-foreground md:flex-row md:items-center">
        <Logo className="text-foreground" />
        <p>A student project from BCIT COMP 7082, Group 5.</p>
        <div className="flex gap-5 md:ml-auto">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-foreground">
            GitHub
          </a>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="hover:text-foreground">
            MIT license
          </a>
        </div>
      </div>
    </footer>
  )
}
