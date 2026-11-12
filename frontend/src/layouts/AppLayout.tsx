import { ListChecks, SlidersHorizontal, Users } from "lucide-react"
import { Link, NavLink, Outlet } from "react-router"
import { Logo } from "@/components/Logo"
import { NotificationBell } from "@/components/NotificationBell"
import { TeammateAvatar } from "@/components/TeammateAvatar"
import { useAppData } from "@/data/store"
import { cn } from "@/lib/utils"

const NAV = [
  { to: "/app/tasks", label: "Tasks", icon: ListChecks },
  { to: "/app/teammates", label: "Teammates", icon: Users },
  { to: "/app/settings", label: "Settings", icon: SlidersHorizontal },
]

const navItem = ({ isActive }: { isActive: boolean }) =>
  cn(
    "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
    isActive
      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
  )

export function AppLayout() {
  const { teammates, tasks } = useAppData()

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 border-b bg-sidebar px-3 py-4 md:sticky md:top-0 md:h-svh md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-2 pr-1">
          <Link to="/" className="px-2.5 text-[15px]">
            <Logo />
          </Link>
          <NotificationBell />
        </div>

        <nav aria-label="Main" className="flex gap-1 md:flex-col">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={navItem}>
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <section aria-labelledby="sidebar-teammates" className="hidden min-h-0 flex-1 md:block">
          <h2 id="sidebar-teammates" className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">
            Your teammates
          </h2>
          <ul className="space-y-0.5 overflow-y-auto">
            {teammates.map((t) => {
              const working = tasks.filter((k) => k.teammateId === t.id && k.status === "running").length
              return (
                <li key={t.id}>
                  <Link
                    to={`/app/tasks?teammate=${t.id}`}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
                  >
                    <TeammateAvatar teammate={t} size="sm" />
                    <span className="truncate">{t.name}</span>
                    {working > 0 && (
                      <span className="ml-auto text-xs text-status-running tabular-nums">{working} working</span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-4xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

