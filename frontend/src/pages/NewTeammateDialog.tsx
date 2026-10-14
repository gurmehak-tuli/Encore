import { Plus } from "lucide-react"
import { useState, type FormEvent } from "react"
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
import { suggestedModels } from "@/data/providers"
import { nextHue, useAppData } from "@/data/store"

const OTHER = "__other__"

// US03: create a teammate with a name and role. US11: pick its model from a dropdown.
export function NewTeammateDialog() {
  const { providers, teammates, addTeammate } = useAppData()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [role, setRole] = useState("")
  const [providerId, setProviderId] = useState<string | null>(providers[0]?.id ?? null)
  const [modelChoice, setModelChoice] = useState<string | null>(null)
  const [customModel, setCustomModel] = useState("")

  const provider = providers.find((p) => p.id === providerId)
  const suggestions = provider ? suggestedModels(provider.baseUrl) : []
  const typingModel = suggestions.length === 0 || modelChoice === OTHER
  const model = (typingModel ? customModel : modelChoice ?? "").trim()
  const nameTaken = teammates.some((t) => t.name.toLowerCase() === name.trim().toLowerCase())
  const canSave = name.trim() && !nameTaken && role.trim() && provider && model

  function reset() {
    setName("")
    setRole("")
    setModelChoice(null)
    setCustomModel("")
  }

 async function save(e: FormEvent) {
  e.preventDefault()
  if (!canSave) return
  try {
    const created = await addTeammate({ name: name.trim(), role: role.trim(), providerId: provider.id, model })
    toast.success(`${created.name} is ready for tasks`)
    reset()
    setOpen(false)
  } catch {
    toast.error("Could not save the teammate. Try again.")
  }
}

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        New teammate
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">New teammate</DialogTitle>
          <DialogDescription>Give it a name, say what it's good at, and choose the model it runs on.</DialogDescription>
        </DialogHeader>

        <form id="new-teammate" onSubmit={save} className="space-y-4">
          <div className="flex items-start gap-3">
            <TeammateAvatar teammate={{ name: name || "?", hue: nextHue(teammates.length) }} size="lg" className="mt-6" />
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
                {suggestions.length > 0 && (
                  <Select
                    value={modelChoice}
                    onValueChange={(v) => setModelChoice(v as string | null)}
                    items={[...suggestions.map((m) => ({ value: m, label: m })), { value: OTHER, label: "Other…" }]}
                  >
                    <SelectTrigger className="w-full font-mono text-xs" aria-label="Model">
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                    <SelectContent>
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
              </div>
            </div>
          )}
        </form>

        <DialogFooter>
          <Button type="submit" form="new-teammate" disabled={!canSave}>
            Create teammate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
