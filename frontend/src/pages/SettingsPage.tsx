import { Eye, EyeOff, KeyRound, Monitor, Moon, Sun, Trash2, Unplug } from "lucide-react"
import { useTheme } from "next-themes"
import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { PageHeader } from "@/components/PageHeader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PROVIDER_PRESETS } from "@/data/providers"
import { useAppData } from "@/data/store"
import { cn } from "@/lib/utils"

export function SettingsPage() {
  return (
    <div className="space-y-12">
      <PageHeader title="Settings" />
      <ModelsSection />
      {window.encore && <AccountsSection />}
      <AppearanceSection />
    </div>
  )
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 md:grid-cols-[14rem_1fr]">
      <div>
        <h2 className="font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  )
}

// US05: connect a Google account so teammates can read Gmail. Only shown in the Electron app.
// The status comes from the main process, which holds the token, so it is right when this page opens.
function AccountsSection() {
  const [email, setEmail] = useState<string | null>()
  const [busy, setBusy] = useState<"connecting" | "disconnecting">()

  useEffect(() => {
    let cancelled = false
    window.encore!.googleStatus()
      .then((account) => !cancelled && setEmail(account?.email ?? null))
      .catch(() => !cancelled && setEmail(null))
    return () => {
      cancelled = true
    }
  }, [])

  async function connect() {
    setBusy("connecting")
    try {
      const account = await window.encore!.connectGoogle()
      setEmail(account.email)
      toast.success(`Connected ${account.email}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(undefined)
    }
  }

  async function disconnect() {
    setBusy("disconnecting")
    try {
      await window.encore!.disconnectGoogle()
      toast.success(email ? `Disconnected ${email}` : "Disconnected Google")
      setEmail(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(undefined)
    }
  }

  const connected = Boolean(email)

  return (
    <Section title="Accounts" description="Let teammates use your accounts. Encore only asks for read access to Gmail.">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Google</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className={cn("size-1.5 shrink-0 rounded-full", connected ? "bg-status-done" : "bg-muted-foreground/40")}
            />
            {email === undefined ? "Checking…" : connected ? `Connected as ${email}` : "Not connected"}
          </p>
        </div>
        <div className="flex gap-2">
          {connected && (
            <Button variant="ghost" onClick={disconnect} disabled={Boolean(busy)}>
              <Unplug />
              {busy === "disconnecting" ? "Disconnecting…" : "Disconnect"}
            </Button>
          )}
          <Button variant="outline" onClick={connect} disabled={Boolean(busy) || email === undefined}>
            {busy === "connecting" ? "Waiting for browser…" : connected ? "Reconnect" : "Connect Google"}
          </Button>
        </div>
      </div>
    </Section>
  )
}

// US12: enter your own API key or a local model URL.
function ModelsSection() {
  const { providers, teammates, removeProvider } = useAppData()

  return (
    <Section
      title="Models"
      description="Connect a provider once, then choose it for any teammate. Models on your computer need no key."
    >
      {providers.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {providers.map((p) => {
            const users = teammates.filter((t) => t.providerId === p.id).length
            return (
              <li key={p.id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{p.baseUrl}</p>
                </div>
                <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
                  {p.hasKey && <KeyRound className="size-3.5" />}
                  {p.hasKey ? "Key saved" : "No key"}
                </span>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${p.name}`}
                        aria-disabled={users > 0 || undefined}
                        onClick={() => {
                          if (users > 0) return
                          removeProvider(p.id)
                          toast.success(`Removed ${p.name}`)
                        }}
                        className={cn(users > 0 && "opacity-40 hover:bg-transparent")}
                      />
                    }
                  >
                    <Trash2 />
                  </TooltipTrigger>
                  <TooltipContent>
                    {users > 0 ? `Used by ${users} teammate${users > 1 ? "s" : ""}. Change them first.` : "Remove"}
                  </TooltipContent>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      )}
      <AddProviderForm />
    </Section>
  )
}

function AddProviderForm() {
  const { addProvider } = useAppData()
  const [presetId, setPresetId] = useState<string | null>("ollama")
  const preset = PROVIDER_PRESETS.find((p) => p.id === presetId)
  const [name, setName] = useState(preset?.label ?? "")
  const [baseUrl, setBaseUrl] = useState(preset?.baseUrl ?? "")
  const [apiKey, setApiKey] = useState("")
  const [showKey, setShowKey] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  function choosePreset(id: string | null) {
    const next = PROVIDER_PRESETS.find((p) => p.id === id)
    setPresetId(id)
    setName(next && next.id !== "custom" ? next.label : "")
    setBaseUrl(next?.baseUrl ?? "")
    setApiKey("")
    setErrors({})
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!name.trim()) found.name = "Give it a name you'll recognise."
    if (!/^https?:\/\/\S+$/.test(baseUrl.trim())) found.baseUrl = "Enter a full address starting with http:// or https://"
    if (preset?.needsKey && !apiKey.trim()) found.apiKey = `${preset.label} needs an API key.`
    setErrors(found)
    if (Object.keys(found).length > 0) return

    try {
      await addProvider({ name: name.trim(), baseUrl: baseUrl.trim(), apiKey: apiKey.trim() || undefined })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save this provider.")
      return // keep the form filled so nothing is lost
    }
    toast.success(`Connected ${name.trim()}`)
    choosePreset(presetId)
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4 rounded-xl border bg-card p-5">
      <h3 className="text-sm font-medium">Connect a provider</h3>

      <div className="space-y-1.5">
        <Label>Provider</Label>
        <Select
          value={presetId}
          onValueChange={(v) => choosePreset(v as string | null)}
          items={PROVIDER_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
        >
          <SelectTrigger className="w-full sm:w-72" aria-label="Provider">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROVIDER_PRESETS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="pv-name" label="Name" error={errors.name}>
          <Input id="pv-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name || undefined} />
        </Field>
        <Field id="pv-url" label="Base URL" error={errors.baseUrl}>
          <Input
            id="pv-url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="http://localhost:11434/v1"
            className="font-mono text-xs"
            aria-invalid={!!errors.baseUrl || undefined}
          />
        </Field>
      </div>

      <Field
        id="pv-key"
        label="API key"
        error={errors.apiKey}
        hint={preset?.needsKey ? "Stored encrypted on this computer." : "Optional. Models on your own computer don't need one."}
      >
        <div className="relative">
          <Input
            id="pv-key"
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={preset?.needsKey ? "sk-…" : "Not needed"}
            className="pr-10 font-mono text-xs"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!errors.apiKey || undefined}
          />
          <button
            type="button"
            onClick={() => setShowKey((s) => !s)}
            aria-label={showKey ? "Hide key" : "Show key"}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>

      <div className="flex justify-end">
        <Button type="submit">Connect provider</Button>
      </div>
    </form>
  )
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

const THEMES = [
  { value: "system", label: "Match system", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
]

function AppearanceSection() {
  const { theme, setTheme } = useTheme()
  return (
    <Section title="Appearance" description="Encore follows your computer's light or dark setting unless you pick one.">
      <div role="radiogroup" aria-label="Theme" className="grid gap-2 sm:grid-cols-3">
        {THEMES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            onClick={() => setTheme(value)}
            className={cn(
              "flex items-center gap-2.5 rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:border-foreground/30",
              theme === value && "border-ring ring-2 ring-ring/20"
            )}
          >
            <Icon className="size-4 text-muted-foreground" />
            {label}
          </button>
        ))}
      </div>
    </Section>
  )
}
