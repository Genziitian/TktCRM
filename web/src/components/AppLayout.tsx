import { NavLink, Outlet, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { canSee, HOME } from '../lib/access'
import { clsx } from 'clsx'
import {
  LayoutGrid, Ticket, PlusCircle, Users, CalendarClock, Package, Warehouse, ShieldCheck, FileBadge, Receipt, Siren,
  Building2, Database, BarChart3, Upload, UserCog, GraduationCap, MessageCircle, Search, RotateCcw, Menu, X, Bell,
  ChevronsUpDown, ChevronDown, ChevronLeft, LogOut, Check, Lock, ArrowUpRight,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useStore } from '../store/store'
import { useScope, useScopedTickets } from '../lib/scope'
import type { RoleName } from '../data/types'
import { Toasts } from './ui'
import { AsciiField, Avatar, Mark } from './visual'
import { DAY, hoursLeft } from '../lib/utils'

type CountKey = 'open' | 'otp' | 'po' | 'claims' | 'esc'
type NavItem = { to: string; label: string; icon: ComponentType<{ size?: number; className?: string }>; roles: RoleName[] | 'all'; end?: boolean; count?: CountKey }
const MAIN: NavItem[] = [
  { to: '/app', label: 'Overview', icon: LayoutGrid, roles: 'all', end: true },
  { to: '/app/tickets', label: 'Tickets', icon: Ticket, roles: 'all', count: 'open' },
  { to: '/app/tickets/new', label: 'Register ticket', icon: PlusCircle, roles: 'all', end: true },
  { to: '/app/appointments', label: 'Appointments', icon: CalendarClock, roles: 'all', count: 'otp' },
  { to: '/app/customers', label: 'Customers', icon: Users, roles: 'all' },
  { to: '/app/channels', label: 'Channels', icon: MessageCircle, roles: 'all' },
  { to: '/app/spares', label: 'Spare POs', icon: Package, roles: 'all', count: 'po' },
  { to: '/app/inventory', label: 'Inventory', icon: Warehouse, roles: 'all' },
  { to: '/app/amc', label: 'AMC contracts', icon: FileBadge, roles: 'all' },
  { to: '/app/warranty', label: 'Extended warranty', icon: ShieldCheck, roles: 'all' },
  { to: '/app/claims', label: 'Claims', icon: Receipt, roles: 'all', count: 'claims' },
  { to: '/app/escalations', label: 'Escalations', icon: Siren, roles: 'all', count: 'esc' },
  { to: '/app/reports', label: 'Reports', icon: BarChart3, roles: 'all' },
]
const ADMIN: NavItem[] = [
  { to: '/app/service-centers', label: 'Service centers', icon: Building2, roles: 'all' },
  { to: '/app/masters', label: 'Masters', icon: Database, roles: 'all' },
  { to: '/app/imports', label: 'Excel & SAP', icon: Upload, roles: 'all' },
  { to: '/app/users', label: 'Users & roles', icon: UserCog, roles: 'all' },
  { to: '/app/training', label: 'Training drive', icon: GraduationCap, roles: 'all' },
]
const ROLES: RoleName[] = ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch', 'Manager', 'Warehouse', 'Claims', 'Auditor', 'Dealer']
const CRUMBS: [string, string][] = [
  ['/app/tickets/new', 'Register ticket'], ['/app/tickets', 'Tickets'], ['/app/customers', 'Customers'], ['/app/appointments', 'Appointments'],
  ['/app/channels', 'Channels'], ['/app/spares', 'Spare POs'], ['/app/inventory', 'Inventory'], ['/app/amc', 'AMC contracts'],
  ['/app/warranty', 'Extended warranty'], ['/app/claims', 'Claims'], ['/app/escalations', 'Escalations'], ['/app/reports', 'Reports'],
  ['/app/service-centers', 'Service centers'], ['/app/masters', 'Masters'], ['/app/imports', 'Excel & SAP'], ['/app/users', 'Users & roles'],
  ['/app/training', 'Training drive'],
]

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [railOpen, setRailOpen] = useState(false)
  const railTimer = useRef<number | undefined>(undefined)
  const loc = useLocation()
  const mainRef = useRef<HTMLDivElement>(null)
  useEffect(() => { setMobileOpen(false); setRailOpen(false); mainRef.current?.scrollTo({ top: 0 }) }, [loc.pathname])
  const openRail = () => { window.clearTimeout(railTimer.current); railTimer.current = window.setTimeout(() => setRailOpen(true), 90) }
  const closeRail = () => { window.clearTimeout(railTimer.current); railTimer.current = window.setTimeout(() => setRailOpen(false), 120) }
  const navigate = useNavigate()
  const crumbHit = CRUMBS.find(([p]) => loc.pathname.startsWith(p))
  const crumb = crumbHit?.[1] ?? 'Overview'
  const crumbTo = crumbHit?.[0] ?? '/app'
  const CrumbIcon = [...MAIN, ...ADMIN].find((i) => i.to === crumbTo)?.icon ?? LayoutGrid
  const role = useStore((s) => s.role)
  const signedIn = useStore((s) => s.signedIn)
  const allowedHere = canSee(role, loc.pathname)
  const rest = crumbHit ? loc.pathname.slice(crumbHit[0].length).replace(/^\//, '') : ''
  const detail = rest && crumbTo !== '/app/tickets/new' ? (crumbTo === '/app/tickets' ? 'Ticket details' : crumbTo === '/app/customers' ? 'Customer details' : '') : ''

  if (!signedIn) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />

  return (
    <div className="relative h-dvh overflow-hidden bg-[#dfe7f7]">
      {/* backdrop: blue ASCII band like the reference */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#4f84ec_0%,#7ba3f1_14%,#c9d8f6_34%,#dfe7f7_55%)]">
        <AsciiField rows={46} cols={320} className="absolute inset-x-0 top-0 text-white/55" />
      </div>

      <div className="relative flex h-full sm:p-3 lg:p-4">
        <div className="flex h-full w-full gap-3 bg-[#e8eefb]/90 backdrop-blur-xl sm:rounded-[30px] sm:border sm:border-white/70 sm:p-2 sm:shadow-[0_30px_80px_-40px_rgba(30,60,130,0.55)] lg:p-3">
          {/* Icon rail; expands over the workspace on hover or keyboard focus */}
          <aside
            className="relative hidden w-[64px] shrink-0 lg:block"
            onMouseEnter={openRail}
            onMouseLeave={closeRail}
            onFocus={() => { window.clearTimeout(railTimer.current); setRailOpen(true) }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeRail() }}
          >
            <div
              className={clsx(
                'absolute bottom-0 left-0 top-0 z-30 flex overflow-hidden rounded-[24px] transition-[width,background-color,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)]',
                railOpen ? 'w-[268px] bg-[#e8eefb] shadow-[24px_0_60px_-24px_rgba(30,60,130,0.45)] ring-1 ring-white/80' : 'w-[64px]',
              )}
            >
              <Sidebar collapsed={!railOpen} />
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white sm:rounded-[24px] sm:shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <header className="mx-3 flex items-center gap-2 border-b border-[#eef0f4] py-2 sm:mx-4 sm:gap-3 sm:py-3 lg:mx-7">
              <button className="grid size-11 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-mist lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen}><Menu size={20} /></button>
              <nav className="hidden items-center gap-2 text-[15px] sm:flex" aria-label="Breadcrumb">
                <button onClick={() => navigate(-1)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-mist hover:text-slate-700" aria-label="Back"><ChevronLeft size={16} /></button>
                {CrumbIcon && <CrumbIcon size={17} className="text-slate-500" />}
                {detail ? (
                  <>
                    <Link to={crumbTo} className="text-slate-500 hover:text-slate-800">{crumb}</Link>
                    <span className="text-slate-300">/</span>
                    <span className="font-medium text-slate-900">{detail}</span>
                  </>
                ) : <span className="font-medium text-slate-900">{crumb}</span>}
              </nav>
              <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-2.5">
                <GlobalSearch />
                <NotificationsButton />
                <UserBadge />
              </div>
            </header>
            <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-[1560px] px-3 pb-10 pt-4 sm:px-4 sm:pt-5 lg:px-7">
                {allowedHere ? <Outlet /> : loc.pathname === '/app' || loc.pathname === '/app/' ? <Navigate to={HOME[role]} replace /> : <NoAccess role={role} crumb={crumb} />}
              </div>
            </main>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-2 left-2 flex w-[284px] rounded-[24px] bg-[#e8eefb] p-2 shadow-2xl">
            <button className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-slate-500 hover:bg-white" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button>
            <Sidebar />
          </aside>
        </div>
      )}
      <Toasts />
    </div>
  )
}

function useCounts() {
  const tickets = useScopedTickets()
  const pos = useStore((s) => s.sparePOs)
  const claims = useStore((s) => s.claims)
  const esc = useStore((s) => s.escalations)
  const amc = useStore((s) => s.amcContracts)
  return useMemo(() => {
    const open = tickets.filter((t) => t.status !== 'Closed' && t.status !== 'Cancelled')
    const now = Date.now()
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0)
    const lastMonthStart = new Date(monthStart); lastMonthStart.setMonth(lastMonthStart.getMonth() - 1)
    const closedThisMonth = tickets.filter((t) => t.status === 'Closed' && t.closedAt && new Date(t.closedAt) >= monthStart).length
    const closedLastMonth = tickets.filter((t) => t.status === 'Closed' && t.closedAt && new Date(t.closedAt) >= lastMonthStart && new Date(t.closedAt) < monthStart).length
    return {
      open: open.length,
      otp: open.filter((t) => t.appointment && !t.appointment.otpConfirmed).length,
      po: pos.filter((p) => p.status === 'Pending L1' || p.status === 'Pending L2').length,
      claims: claims.filter((c) => c.status === 'Pending Audit').length,
      esc: esc.filter((e) => e.status === 'Open').length,
      breached: open.filter((t) => hoursLeft(t.slaDueAt) < 0).length,
      parts: open.filter((t) => t.status === 'Parts Not Available').length,
      unscheduled: open.filter((t) => t.status === 'Order Created').length,
      pmsDue: amc.filter((c) => c.status === 'Active' && c.nextPmsAt && new Date(c.nextPmsAt).getTime() - now < 14 * DAY).length,
      closedThisMonth,
      target: Math.max(40, Math.round(closedLastMonth * 1.1)),
    }
  }, [tickets, pos, claims, esc, amc])
}

const GROUPS: { id: string; label?: string; items: string[]; collapsible?: boolean; defaultOpen?: boolean }[] = [
  { id: 'work', items: ['/app', '/app/tickets', '/app/tickets/new', '/app/appointments', '/app/customers', '/app/channels'] },
  { id: 'parts', label: 'Service & parts', items: ['/app/spares', '/app/inventory', '/app/amc', '/app/warranty', '/app/claims', '/app/escalations'], collapsible: true, defaultOpen: true },
  { id: 'insight', label: 'Insight & control', items: ['/app/reports', '/app/service-centers'], collapsible: true, defaultOpen: true },
  { id: 'system', label: 'System', items: ['/app/masters', '/app/imports', '/app/users', '/app/training'], collapsible: true, defaultOpen: false },
]
const ALL_ITEMS = [...MAIN, ...ADMIN]

function SectionLabel({ children, open, onToggle }: { children: ReactNode; open?: boolean; onToggle?: () => void }) {
  const cls = 'flex w-full items-center justify-between px-3 pb-1.5 pt-1 text-[11.5px] font-medium uppercase tracking-[0.07em] text-slate-400'
  if (!onToggle) return <p className={cls}>{children}</p>
  return (
    <button onClick={onToggle} className={clsx(cls, 'hover:text-slate-600')} aria-expanded={open}>
      {children}<ChevronDown size={14} className={clsx('transition', !open && '-rotate-90')} />
    </button>
  )
}

function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const role = useStore((s) => s.role)
  const scope = useScope()
  const c = useCounts()
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(GROUPS.map((g) => [g.id, g.defaultOpen ?? true])))
  const [extrasOpen, setExtrasOpen] = useState(true)
  const allowed = (i: NavItem) => canSee(role, i.to)
  const groups = GROUPS.map((g) => ({ ...g, list: g.items.map((to) => ALL_ITEMS.find((i) => i.to === to)!).filter(allowed) })).filter((g) => g.list.length)
  const pct = Math.min(100, Math.round((c.closedThisMonth / c.target) * 100))
  const month = new Date().toLocaleDateString('en-IN', { month: 'long' })
  const userName = useStore((s) => s.userName)

  const Item = ({ i }: { i: NavItem }) => (
    <NavLink
      to={i.to}
      end={i.end}
      title={collapsed ? i.label : undefined}
      aria-label={collapsed ? i.label : undefined}
      className={({ isActive }) =>
        clsx(
          'group relative flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl text-[14px] transition',
          collapsed ? 'h-9 w-9 justify-center' : 'h-11 px-3 lg:h-9',
          isActive ? 'bg-ink font-medium text-white shadow-[0_8px_18px_-10px_rgba(17,20,26,0.8)]' : 'text-slate-600 hover:bg-white/70 hover:text-slate-900',
        )
      }
    >
      {({ isActive }) => (
        <>
          <i.icon size={collapsed ? 18 : 17} className={clsx('shrink-0', isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-800')} />
          {!collapsed && <span className="flex-1 truncate">{i.label}</span>}
          {!collapsed && i.count && c[i.count] > 0 && <span className={clsx('rounded-md px-1.5 text-[12px] tabular-nums', isActive ? 'bg-white/15 text-white' : 'text-slate-500')}>{c[i.count]}</span>}
          {collapsed && i.count && c[i.count] > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-brand-500 px-1 text-center text-[10px] font-semibold leading-[18px] text-white ring-2 ring-[#eef2fa]">{c[i.count] > 99 ? '99+' : c[i.count]}</span>}
        </>
      )}
    </NavLink>
  )

  if (collapsed) {
    return (
      <div className="flex h-full w-[64px] flex-col items-center py-3">
        <Link to="/" className="mb-3" aria-label="Throughline home"><Mark size={30} /></Link>
        <span className="mb-3 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[12px] font-semibold text-slate-700 shadow-[0_1px_3px_rgba(16,24,40,0.08)]" title="Aurelia Group">AG</span>
        <nav className="no-scrollbar flex w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto overflow-x-hidden px-1 pt-1.5" aria-label="Main">
          {groups.map((g, gi) => (
            <div key={g.id} className="flex flex-col items-center gap-0.5">
              {gi > 0 && <span className="my-1.5 h-px w-6 shrink-0 bg-slate-300/70" />}
              {g.list.map((i) => <Item key={i.to} i={i} />)}
            </div>
          ))}
        </nav>
        <div className="mt-3 flex flex-col items-center gap-3">
          <span className="relative grid h-9 w-9 place-items-center" title={`${month} closures ${pct}%`}>
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90"><circle cx="18" cy="18" r="15" fill="none" stroke="#dbe3f1" strokeWidth="3" /><circle cx="18" cy="18" r="15" fill="none" stroke="#3d7bf0" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 94.2} 94.2`} /></svg>
            <span className="text-[10px] font-semibold tabular-nums text-slate-700">{pct}</span>
          </span>
          <Avatar name={userName} size={34} />
        </div>
      </div>
    )
  }

  return (
    <div className="fade-in flex h-full w-[268px] shrink-0 flex-col p-1.5">
      <Link to="/" className="flex items-center gap-2.5 px-2.5 pb-4 pt-2.5">
        <Mark size={28} />
        <span className="text-[20px] font-semibold tracking-tight text-slate-900">Throughline</span>
      </Link>
      <div className="mb-3 flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-mist text-[12px] font-semibold text-slate-700">AG</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium text-slate-900">Aurelia Group</p>
          <p className="truncate text-[12px] text-slate-500">{scope.label} · 4 brands</p>
        </div>
        <ChevronsUpDown size={15} className="shrink-0 text-slate-400" />
      </div>

      <div className="no-scrollbar -mx-1 flex-1 overflow-y-auto px-1">
        {groups.map((g) => (
          <div key={g.id} className={g.label ? 'pt-4' : ''}>
            {g.label && <SectionLabel open={open[g.id]} onToggle={g.collapsible ? () => setOpen({ ...open, [g.id]: !open[g.id] }) : undefined}>{g.label}</SectionLabel>}
            {(!g.collapsible || open[g.id]) && <nav className="space-y-0.5">{g.list.map((i) => <Item key={i.to} i={i} />)}</nav>}
          </div>
        ))}

        <div className="pt-4">
          <SectionLabel open={extrasOpen} onToggle={() => setExtrasOpen(!extrasOpen)}>Queues &amp; agents</SectionLabel>
          {extrasOpen && (
            <div className="space-y-0.5">
              {[
                { dot: 'bg-brand-500', label: 'Awaiting OTP', n: String(c.otp), to: '/app/appointments', tone: 'text-slate-500' },
                { dot: 'bg-rose-500', label: 'SLA breached', n: String(c.breached), to: '/app/tickets?sla=breached', tone: 'text-slate-500' },
                { dot: 'bg-amber-400', label: 'Parts awaited', n: String(c.parts), to: '/app/spares', tone: 'text-slate-500' },
                { dot: 'live-dot bg-brand-500', label: 'Intake bot', n: 'Reading', to: '/app/channels', tone: 'text-brand-600' },
                { dot: 'bg-slate-300', label: 'PMS scheduler', n: `${c.pmsDue} due`, to: '/app/amc', tone: 'text-slate-500' },
                { dot: 'bg-slate-300', label: 'SLA watcher', n: `${c.breached} late`, to: '/app/tickets?sla=breached', tone: 'text-rose-500' },
              ].filter((q) => canSee(role, q.to.split('?')[0])).map((q) => (
                <Link key={q.label} to={q.to} className="flex h-8 items-center gap-3 rounded-xl px-3 text-[14px] text-slate-600 hover:bg-white/70 hover:text-slate-900">
                  <span className="grid w-[17px] place-items-center"><span className={clsx('h-2 w-2 rounded-full', q.dot)} /></span>
                  <span className="flex-1 truncate">{q.label}</span>
                  <span className={clsx('text-[12px] tabular-nums', q.tone)}>{q.n}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-white px-3.5 py-3 shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
        <div className="flex items-center justify-between text-[12px] text-slate-500"><span>{month} closures</span><span className="tabular-nums">{pct}%</span></div>
        <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-slate-900">{c.closedThisMonth.toLocaleString('en-IN')} <span className="font-normal text-slate-400">/ {c.target.toLocaleString('en-IN')}</span></p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e6ebf3]"><div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
      </div>
      <RoleMenu />
    </div>
  )
}

function RoleMenu() {
  const role = useStore((s) => s.role)
  const setRole = useStore((s) => s.setRole)
  const userName = useStore((s) => s.userName)
  const reset = useStore((s) => s.reset)
  const toast = useStore((s) => s.toast)
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const signOut = useStore((s) => s.signOut)
  return (
    <div className="relative mx-1 mt-2">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-white/60">
        <Avatar name={userName} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-slate-900">{userName}</span>
          <span className="block truncate text-[13px] text-slate-500">Viewing as {role}</span>
        </span>
        <ChevronsUpDown size={15} className="text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fade-in absolute bottom-full left-0 z-50 mb-2 w-full overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white p-1.5 shadow-xl">
            <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-medium text-slate-500">View the CRM as</p>
            <div className="max-h-64 overflow-y-auto">
              {ROLES.map((r) => (
                <button key={r} onClick={() => { setRole(r); setOpen(false); navigate(HOME[r]) }} className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-sm text-slate-700 hover:bg-mist">
                  {r}{r === role && <Check size={14} className="text-brand-500" />}
                </button>
              ))}
            </div>
            <div className="mt-1 border-t border-[#eef0f4] pt-1">
              <button onClick={() => { if (confirm('Reset all demo data to the original seed?')) { reset(); toast('Demo data reset', 'info') } setOpen(false) }} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm text-slate-600 hover:bg-mist"><RotateCcw size={14} /> Reset demo data</button>
              <Link to="/" className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm text-slate-600 hover:bg-mist"><ArrowUpRight size={14} /> Back to website</Link>
              <button onClick={() => { signOut(); navigate('/signin') }} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm text-rose-600 hover:bg-rose-50"><LogOut size={14} /> Sign out</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function NotificationsButton() {
  const toast = useStore((s) => s.toast)
  return (
    <button className="relative grid size-11 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-mist sm:size-10" aria-label="Notifications" onClick={() => toast('3 tickets breached SLA in the last hour', 'info')}>
      <Bell size={19} />
      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />
    </button>
  )
}

function UserBadge() {
  const userName = useStore((s) => s.userName)
  return <Avatar name={userName} size={38} className="ring-[3px] ring-mist" />
}

function GlobalSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const tickets = useStore((s) => s.tickets)
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const navigate = useNavigate()
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inputRef.current?.focus() } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 3) return []
    const out: { label: string; sub: string; to: string }[] = []
    for (const t of tickets) if (t.number.toLowerCase().includes(s)) { out.push({ label: t.number, sub: `Ticket · ${t.status}`, to: `/app/tickets/${t.id}` }); if (out.length > 5) break }
    for (const c of customers) if (c.mobile.includes(s) || c.name.toLowerCase().includes(s)) { out.push({ label: c.name, sub: `Customer · ${c.mobile}`, to: `/app/customers/${c.id}` }); if (out.length > 10) break }
    for (const a of assets) if (a.serial?.toLowerCase().includes(s)) { out.push({ label: a.serial!, sub: 'Serial number', to: `/app/customers/${a.customerId}` }); if (out.length > 14) break }
    return out
  }, [q, tickets, customers, assets])
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-64 lg:max-w-[330px]">
      <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 sm:left-4" />
      <input
        ref={inputRef}
        className="h-11 w-full rounded-full border border-[#e7eaf0] bg-white pl-9 pr-3 text-base outline-none placeholder:text-slate-400 focus:border-brand-300 focus:ring-4 focus:ring-brand-50 sm:pl-11 sm:pr-14 sm:text-[15px]"
        aria-label="Search tickets"
        placeholder="Search tickets"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      <kbd className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-mist px-2.5 py-1 font-sans text-[12px] text-slate-500 sm:block">⌘K</kbd>
      {open && results.length > 0 && (
        <div className="fade-in absolute left-0 right-0 top-12 z-40 max-h-80 overflow-y-auto rounded-2xl border border-[#e7eaf0] bg-white p-1.5 shadow-xl">
          {results.map((r, i) => (
            <button key={i} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-mist" onMouseDown={(e) => e.preventDefault()} onClick={() => { navigate(r.to); setQ(''); setOpen(false) }}>
              <p className="text-sm font-medium text-slate-800">{r.label}</p>
              <p className="text-xs text-slate-500">{r.sub}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function NoAccess({ role, crumb }: { role: RoleName; crumb: string }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-[#eceff4] bg-[#f7f8fb] px-8 py-10 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-500 shadow-[0_1px_3px_rgba(16,24,40,0.08)]"><Lock size={18} /></span>
      <h1 className="mt-4 text-[18px] font-semibold text-slate-900">{crumb} isn’t part of the {role} role</h1>
      <p className="mt-1.5 text-[14px] text-slate-500">Access is set per role in Users &amp; roles. Switch role from the menu at the bottom left, or go back to your own workspace.</p>
      <Link to={HOME[role]} className="btn-primary mt-5">Go to my workspace</Link>
    </div>
  )
}
