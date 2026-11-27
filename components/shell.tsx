'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { createContext, useContext, useState, type ReactNode } from 'react'
import {
  Activity,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  ClipboardList,
  Clock3,
  CreditCard,
  FileClock,
  Headphones,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  Settings,
  UserRound,
  Users,
} from 'lucide-react'
import { Brand } from './brand'
import { clearCache, useApiAction, useSession } from '@/lib/api/hooks'
import { DATA_SOURCE } from '@/lib/api/client'
import {
  employeeNav,
  home,
  ownerOnly,
  platformNav,
  workspaceNav,
  type NavEntry,
  type AppArea,
} from '@/lib/navigation'
import { QuickActions } from './quick-actions'
import type { Membership, Session } from '@/lib/domain/types'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Wait, waiting } from './work-ui'

type Context = {
  session: Session
  member?: Membership
  slug: string
  base: string
  owner: boolean
  search: string
}
const ShellContext = createContext<Context | null>(null)
export function useShell() {
  const value = useContext(ShellContext)
  if (!value) throw new Error('Missing application shell')
  return value
}
const icons = {
  dashboard: LayoutDashboard,
  employees: Users,
  workplaces: MapPin,
  schedules: CalendarDays,
  'attendance/live': Activity,
  'attendance/records': ClipboardList,
  'attendance/timesheets': Clock3,
  'attendance/corrections': FileClock,
  reports: ChartColumn,
  notifications: Bell,
  settings: Settings,
  subscription: CreditCard,
  help: HelpCircle,
  organisations: Building2,
  subscriptions: CreditCard,
  support: Headphones,
  home: Home,
  history: BookOpen,
  schedule: CalendarDays,
  profile: UserRound,
}

export function SignOut() {
  const { run, pending } = useApiAction()
  const { session } = useShell()
  return (
    <button
      className="btn outline"
      disabled={pending}
      onClick={async () => {
        const drafts = Object.keys(localStorage).filter(
          (k) => k.startsWith('worksure.pending:') && k.endsWith(`:${session.user.id}`),
        )
        if (
          drafts.length &&
          !window.confirm(
            'There is unsent attendance on this device. Sign out and clear your pending time?',
          )
        )
          return
        if ((await run((api) => api.signOut())).ok) {
          for (const key of drafts) localStorage.removeItem(key)
          await clearCache()
          // Drop all mounted tenant state and in-flight reads at the session boundary.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign('/sign-in')
        }
      }}
    >
      <LogOut size={16} />
      Sign out
    </button>
  )
}
export function Shell({
  area,
  slug = '',
  children,
}: {
  area: AppArea
  slug?: string
  children: ReactNode
}) {
  const query = useSession(),
    router = useRouter(),
    path = usePathname(),
    params = useSearchParams()
  const [collapsed, setCollapsed] = useState(false),
    [drawer, setDrawer] = useState(false)
  if (waiting(query))
    return (
      <main className="gate">
        <Brand />
        <Wait queries={[query]} />
      </main>
    )
  const session = query.data
  if (!session)
    return (
      <main className="gate">
        <Brand />
        <h1>Sign in to continue</h1>
        <Link href="/sign-in" className="btn primary">
          Go to sign in
        </Link>
      </main>
    )
  const member =
    area === 'employee'
      ? session.memberships.find((m) => m.employeeId)
      : session.memberships.find((m) => m.organisationSlug === slug)
  const owner = member?.role === 'owner'
  const base = area === 'workspace' ? `/workspace/${encodeURIComponent(slug)}` : `/${area}`
  const sub = path.slice(base.length + 1)
  if (
    (area === 'workspace' &&
      (!member || member.role === 'employee' || (!owner && ownerOnly.has(sub.split('/')[0])))) ||
    (area === 'platform' && !session.platformAdmin) ||
    (area === 'employee' && !member?.employeeId)
  )
    return (
      <main className="gate">
        <Brand />
        <h1>Access is restricted</h1>
        <p>Your account does not have access to this page.</p>
        <Link className="btn primary" href={home(session)}>
          My workspace
        </Link>
      </main>
    )
  const entries =
    area === 'employee'
      ? employeeNav
      : area === 'platform'
        ? platformNav
        : workspaceNav.filter(([, url]) => owner || !ownerOnly.has(url))
  const title =
    entries.find(([, url]) => sub === url || sub.startsWith(url + '/'))?.[2] ||
    (sub === 'clock' ? 'Time clock' : sub === 'onboarding' ? 'Workspace setup' : 'Corrections')
  const name = member?.organisationName || 'Platform operations'
  function menuLink([, url, label]: NavEntry) {
    const Icon = icons[url]
    return (
      <Link
        key={url}
        aria-label={label}
        title={label}
        href={`${base}/${url}`}
        onClick={() => setDrawer(false)}
        aria-current={title === label ? 'page' : undefined}
      >
        <Icon size={17} />
        <span>{label}</span>
      </Link>
    )
  }
  const groups = new Map<string, NavEntry[]>()
  for (const entry of entries) {
    const group = groups.get(entry[0]) || []
    group.push(entry)
    groups.set(entry[0], group)
  }
  const orgSwitch = (
    <label className="switcher">
      Workspace
      <select
        aria-label="Switch organisation"
        value={slug}
        onChange={(e) => {
          setDrawer(false)
          router.push(`/workspace/${encodeURIComponent(e.target.value)}/dashboard`)
        }}
      >
        {session.memberships
          .filter((m) => m.role !== 'employee')
          .map((m) => (
            <option key={m.organisationId} value={m.organisationSlug}>
              {m.organisationName}
            </option>
          ))}
      </select>
    </label>
  )
  const sidebar = (
    <>
      <Brand />
      {area === 'workspace' ? orgSwitch : <strong className="eyebrow">Platform operations</strong>}
      <nav className="side-links" aria-label="Sections">
        {Array.from(groups, ([group, items]) => {
          if (items.length === 1) return menuLink(items[0])
          const Icon = icons[items[0][1]]
          const current = items.some(([, url]) => sub === url || sub.startsWith(url + '/'))
          return (
            <details key={`${group}:${current}`} open={current} className="nav-fold">
              <summary aria-label={group} title={group}>
                <Icon size={17} />
                <span>{group}</span>
                <ChevronDown className="disclosure" size={14} />
              </summary>
              <div className="nav-children">{items.map(menuLink)}</div>
            </details>
          )
        })}
      </nav>
    </>
  )
  return (
    <ShellContext.Provider
      value={{ session, member, slug, base, owner, search: params.get('q')?.trim() || '' }}
    >
      <div
        className={area === 'employee' ? 'employee-shell' : `shell ${collapsed ? 'collapsed' : ''}`}
      >
        {area !== 'employee' && <aside data-print-hide>{sidebar}</aside>}
        <div className="shell-main">
          <header className="topbar" data-print-hide>
            {area === 'employee' ? (
              <Brand />
            ) : (
              <>
                <button
                  className="desktop-toggle"
                  aria-label="Toggle sidebar"
                  onClick={() => setCollapsed(!collapsed)}
                >
                  <PanelLeftClose size={19} />
                </button>
                <Dialog open={drawer} onOpenChange={setDrawer}>
                  <DialogTrigger className="mobile-toggle" aria-label="Open navigation">
                    <Menu />
                  </DialogTrigger>
                  <DialogContent className="drawer">
                    <DialogTitle>Navigation</DialogTitle>
                    {sidebar}
                  </DialogContent>
                </Dialog>
                <span className="crumb">
                  {area === 'platform' ? 'Platform' : 'Workspace'} / <strong>{title}</strong>
                </span>
              </>
            )}
            <div className="row top-actions">
              <QuickActions
                key={`${base}:${sub}`}
                area={area}
                base={base}
                entries={entries}
                section={sub}
                owner={owner}
              />
              <details className="profile-menu">
                <summary aria-label="Account menu">
                  {session.user.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </summary>
                <div>
                  <strong>{session.user.fullName}</strong>
                  <small>{session.user.email}</small>
                  <SignOut />
                </div>
              </details>
            </div>
          </header>
          <main id="content" className="workspace-content" key={`${base}:${sub}`}>
            <p className="workspace-label">
              <BadgeCheck size={14} />
              {name}
              {DATA_SOURCE === 'sample' && <Link href="/preview">Development preview</Link>}
            </p>
            {params.get('q') && (
              <div className="active-search" role="group" aria-label="Applied search">
                Search: <strong>{params.get('q')}</strong>
                <button
                  className="text-link"
                  onClick={() => {
                    const next = new URLSearchParams(params.toString())
                    next.delete('q')
                    router.replace(next.size ? `${path}?${next}` : path, { scroll: false })
                  }}
                >
                  Clear search
                </button>
              </div>
            )}
            {children}
          </main>
        </div>
        {area === 'employee' && (
          <nav className="bottom-nav" aria-label="Employee navigation">
            {entries.map(menuLink)}
          </nav>
        )}
      </div>
    </ShellContext.Provider>
  )
}
