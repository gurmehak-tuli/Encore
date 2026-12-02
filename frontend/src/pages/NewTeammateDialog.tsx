import { LoaderCircle, Pencil, Plus } from "lucide-react"
import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { listProviderModels } from "@/data/listModels"
import { suggestedModels } from "@/data/providers"
import { nextHue, useAppData } from "@/data/store"
import type { Provider, Teammate } from "@/data/types"

const OTHER = "__other__"

type ModelList = { providerId: string; models: string[]; error?: string }

// Claude was used to help write this code
// Loads the models a provider offers while the dialog is open. During a load, `list`
// may still belong to the previous provider, so it is only used when the ids match.
function useProviderModels(provider: Provider | undefined, enabled: boolean) {
  const [list, setList] = useState<ModelList>()

  useEffect(() => {
    if (!provider || !enabled) return
    let cancelled = false
    const providerId = provider.id
    listProviderModels(provider)
      .then((models) => !cancelled && setList({ providerId, models }))
      .catch((err) => !cancelled && setList({ providerId, models: [], error: err instanceof Error ? err.message : String(err) }))
    return () => {
      cancelled = true
    }
  }, [provider, enabled])

  const current = list?.providerId === provider?.id ? list : undefined
  return { loading: Boolean(provider && enabled && !current), models: current?.models ?? [], error: current?.error }
}

// US03: create a teammate with a name and role. US11: pick its model from a dropdown
// that lists the models the chosen provider (from Settings > Models) actually has.
// Pass a teammate to edit it instead.
export function NewTeammateDialog({ teammate }: { teammate?: Teammate }) {
  const { providers, teammates, addTeammate, updateTeammate } = useAppData()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [role, setRole] = useState("")
  const [chosenProviderId, setProviderId] = useState<string | null>(null)
  // Default to the first provider. Providers load after the first render, so this can't go in useState.
  const providerId = chosenProviderId ?? providers[0]?.id ?? null
  const [modelChoice, setModelChoice] = useState<string | null>(null)
  const [customModel, setCustomModel] = useState("")

  const provider = providers.find((p) => p.id === providerId)
  const live = useProviderModels(provider, open)
  // Prefer the provider's real list. If it can't be reached, fall back to the known names for that provider.
  const usingLive = live.models.length > 0
  const suggestions = usingLive ? live.models : provider && !live.loading ? suggestedModels(provider.baseUrl) : []
  const typingModel = !live.loading && (suggestions.length === 0 || modelChoice === OTHER)
  const model = (typingModel ? customModel : modelChoice ?? "").trim()
  const nameTaken = teammates.some((t) => t.id !== teammate?.id && t.name.toLowerCase() === name.trim().toLowerCase())
  const canSave = name.trim() && !nameTaken && role.trim() && provider && model

  const formId = teammate ? `edit-teammate-${teammate.id}` : "new-teammate"

  function reset() {
    setName("")
    setRole("")
    setModelChoice(null)
    setCustomModel("")
  }

  function openChange(next: boolean) {
    if (next && teammate) {
      setName(teammate.name)
      setRole(teammate.role)
      setProviderId(teammate.providerId)
      setModelChoice(OTHER)
      setCustomModel(teammate.model)
    }
    setOpen(next)
  }

 async function save(e: FormEvent) {
  e.preventDefault()
  if (!canSave) return
  const input = { name: name.trim(), role: role.trim(), providerId: provider.id, model }
  try {
    if (teammate) {
      await updateTeammate(teammate.id, input)
      toast.success(`Saved ${input.name}`)
    } else {
      await addTeammate(input)
      toast.success(`${input.name} is ready for tasks`)
    }
    reset()
    setOpen(false)
  } catch {
    toast.error("Could not save the teammate. Try again.")
  }
}

  return (
    <Dialog open={open} onOpenChange={openChange}>
      {teammate ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${teammate.name}`} />}>
          <Pencil />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus />
          New teammate
        </DialogTrigger>
      )}
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{teammate ? "Edit teammate" : "New teammate"}</DialogTitle>
          <DialogDescription>Give it a name, say what it's good at, and choose the model it runs on.</DialogDescription>
        </DialogHeader>

        <form id={formId} onSubmit={save} className="space-y-4">
          <div className="flex items-start gap-3">
            <TeammateAvatar teammate={{ name: name || "?", hue: teammate?.hue ?? nextHue(teammates.length) }} size="lg" className="mt-6" />
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="tm-name">Name</Label>
              <Input
                id="tm-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Researcher"
                autoComplete="off"
                aria-invalid={nameTaken || undefined}
              />
              {nameTaken && <p className="text-xs text-destructive">You already have a teammate with this name.</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tm-role">What it's good at</Label>
            <Textarea
              id="tm-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Finds sources and writes short summaries with links."
              className="min-h-20 resize-none"
            />
          </div>

          {providers.length === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              Connect a model first.{" "}
              <Link to="/app/settings" className="font-medium text-foreground underline underline-offset-4">
                Go to Settings
              </Link>
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Provider</Label>
                <Select
                  value={providerId}
                  onValueChange={(v) => {
                    setProviderId(v as string | null)
                    setModelChoice(null)
                  }}
                  items={providers.map((p) => ({ value: p.id, label: p.name }))}
                >
                  <SelectTrigger className="w-full" aria-label="Provider">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={typingModel ? "tm-model" : undefined}>Model</Label>
                {live.loading && (
                  <p className="flex h-8 items-center gap-2 text-xs text-muted-foreground">
                    <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
                    Loading models…
                  </p>
                )}
                {!live.loading && suggestions.length > 0 && (
                  <Select
                    value={modelChoice}
                    onValueChange={(v) => setModelChoice(v as string | null)}
                    items={[...suggestions.map((m) => ({ value: m, label: m })), { value: OTHER, label: "Other…" }]}
                  >
                    <SelectTrigger className="w-full font-mono text-xs" aria-label="Model">
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72 min-w-72">
                      {suggestions.map((m) => (
                        <SelectItem key={m} value={m} className="font-mono text-xs">
                          {m}
                        </SelectItem>
                      ))}
                      <SelectItem value={OTHER}>Other…</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                {typingModel && (
                  <Input
                    id="tm-model"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder="model-name"
                    className="font-mono text-xs"
                    autoComplete="off"
                  />
                )}
                {!live.loading && live.error && (
                  <p className="text-xs text-muted-foreground">
                    {suggestions.length > 0
                      ? "Couldn't reach this provider, so these are suggestions."
                      : "Couldn't reach this provider. Type the model name."}
                  </p>
                )}
              </div>
            </div>
          )}
        </form>

        <DialogFooter>
          <Button type="submit" form={formId} disabled={!canSave}>
            {teammate ? "Save changes" : "Create teammate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
