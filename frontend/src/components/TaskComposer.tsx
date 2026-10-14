import { ArrowUp } from "lucide-react"
import { useState, type FormEvent, type KeyboardEvent } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { useAppData } from "@/data/store"
import { cn } from "@/lib/utils"

// US01: describe a task in plain words and hand it to a teammate.
export function TaskComposer({ defaultTeammateId }: { defaultTeammateId?: string }) {
  const { teammates, addTask } = useAppData()
  const [prompt, setPrompt] = useState("")
  const [teammateId, setTeammateId] = useState(defaultTeammateId ?? teammates[0]?.id)
  const teammate = teammates.find((t) => t.id === teammateId)
  const canSubmit = prompt.trim().length > 0 && teammate

  function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!canSubmit) return
    addTask(teammate.id, prompt.trim())
    setPrompt("")
    toast.success(`Assigned to ${teammate.name}`)
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit()
  }

  if (teammates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card px-5 py-6 text-sm text-muted-foreground">
        Create a teammate first, then you can hand it tasks.{" "}
        <Link to="/app/teammates" className="font-medium text-foreground underline underline-offset-4">
          Create a teammate
        </Link>
      </div>
    )
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-20px_rgba(16,24,40,0.18)] transition-[border-color,box-shadow] focus-within:border-ring/50 focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--ring)_12%,transparent),0_12px_32px_-20px_rgba(16,24,40,0.18)] dark:shadow-none"
    >
      <label htmlFor="task-prompt" className="sr-only">
        Describe a task
      </label>
      <Textarea
        id="task-prompt"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={`What should ${teammate?.name ?? "your teammate"} do?`}
        className="min-h-24 resize-none border-0 bg-transparent px-5 pt-4 text-base shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent"
      />
      <div className="flex flex-wrap items-center gap-3 border-t border-dashed px-3 py-3">
        <div role="radiogroup" aria-label="Teammate" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {teammates.map((t) => {
            const selected = t.id === teammateId
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTeammateId(t.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors",
                  selected
                    ? "border-foreground/20 bg-muted font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <TeammateAvatar teammate={t} size="sm" className="rounded-full" />
                {t.name}
              </button>
            )
          })}
        </div>
        <span className="hidden text-xs text-muted-foreground sm:inline">⌘ Enter</span>
        <Button type="submit" disabled={!canSubmit} className="h-9 rounded-full px-4">
          Assign
          <ArrowUp data-icon="inline-end" />
        </Button>
      </div>
    </form>
  )
}
