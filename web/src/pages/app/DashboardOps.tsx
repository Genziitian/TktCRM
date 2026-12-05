import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, CalendarCheck, Clock, IndianRupee, Package, Smile, Ticket as TicketIcon } from 'lucide-react'
import { useStore } from '../../store/store'
import { SlaBadge, StatusBadge } from '../../components/ui'
import TicketBoard from '../../components/TicketBoard'
import { DAY, fmtINR, fmtNum, hoursLeft, timeAgo } from '../../lib/utils'
import type { Ticket, TicketStatus } from '../../data/types'

const OPEN: TicketStatus[] = ['Order Created', 'Scheduled', 'Repair In Progress', 'Parts Not Available', 'Customer Not Reachable', 'Door Locked', 'OTP Denied', 'Estimate Not Approved', 'Standby Provided', 'Job Done']
const AGE_TONES = ['bg-brand-200', 'bg-brand-300', 'bg-brand-500', 'bg-brand-700', 'bg-ink']

function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-[22px] border border-[#e7eaf0] bg-white p-5', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-[16px] font-semibold text-slate-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}
const ViewAll = ({ to }: { to: string }) => <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-600 hover:text-brand-700">View all <ArrowUpRight size={13} /></Link>

/** Operational widgets from the first dashboard, restyled for the service-desk look. */
export default function DashboardOps({ tickets }: { tickets: Ticket[] }) {
  const pos = useStore((s) => s.sparePOs)
  const claims = useStore((s) => s.claims)
  const scs = useStore((s) => s.serviceCenters)

  const d = useMemo(() => {
    const now = Date.now()
    const open = tickets.filter((t) => OPEN.includes(t.status))
    const today = tickets.filter((t) => now - new Date(t.createdAt).getTime() < DAY)
    const closed30 = tickets.filter((t) => t.status === 'Closed' && t.closedAt && now - new Date(t.closedAt).getTime() < 30 * DAY)
    const happy = closed30.filter((t) => t.closureCode === 'Happy').length
    const slaMet = closed30.filter((t) => t.closedAt! <= t.slaDueAt).length
    const appts = tickets.filter((t) => t.appointment && t.status === 'Scheduled')
    const otpRate = appts.length ? appts.filter((t) => t.appointment!.otpConfirmed).length / appts.length : 0

    const trend: { day: string; created: number; closed: number }[] = []
    for (let i = 29; i >= 0; i--) {
      const start = new Date(now - i * DAY); start.setHours(0, 0, 0, 0)
      const s = start.getTime(), e = s + DAY
      const inDay = (iso?: string) => !!iso && new Date(iso).getTime() >= s && new Date(iso).getTime() < e
      trend.push({ day: start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), created: tickets.filter((t) => inDay(t.createdAt)).length, closed: tickets.filter((t) => t.status === 'Closed' && inDay(t.closedAt)).length })
    }
    const byStatus = OPEN.map((s) => ({ name: s, value: open.filter((t) => t.status === s).length })).filter((x) => x.value).sort((a, b) => b.value - a.value)
    const src: Record<string, number> = {}
    for (const t of tickets) src[t.source] = (src[t.source] ?? 0) + 1
    const bySource = Object.entries(src).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
    const age = (t: Ticket) => now - new Date(t.createdAt).getTime()
    const ageing = [
      { bucket: '< 24h', n: open.filter((t) => age(t) < DAY).length },
      { bucket: '1–2 days', n: open.filter((t) => age(t) >= DAY && age(t) < 2 * DAY).length },
      { bucket: '2–5 days', n: open.filter((t) => age(t) >= 2 * DAY && age(t) < 5 * DAY).length },
      { bucket: '5–10 days', n: open.filter((t) => age(t) >= 5 * DAY && age(t) < 10 * DAY).length },
      { bucket: '> 10 days', n: open.filter((t) => age(t) >= 10 * DAY).length },
    ]
    const atRisk = open.filter((t) => hoursLeft(t.slaDueAt) < 8 && hoursLeft(t.slaDueAt) > -72).sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt)).slice(0, 6)
    const scRows = scs
      .map((sc) => {
        const mine = tickets.filter((t) => t.scId === sc.id)
        const o = mine.filter((t) => OPEN.includes(t.status))
        const c = mine.filter((t) => t.status === 'Closed' && t.closedAt)
        return {
          sc, open: o.length, breached: o.filter((t) => hoursLeft(t.slaDueAt) < 0).length,
          tat: c.length ? c.reduce((s, t) => s + (new Date(t.closedAt!).getTime() - new Date(t.createdAt).getTime()), 0) / c.length / 3_600_000 : 0,
          happy: c.length ? c.filter((t) => t.closureCode === 'Happy').length / c.length : 0,
        }
      })
      .filter((r) => r.open + r.tat > 0)
      .sort((a, b) => b.open - a.open)
      .slice(0, 8)
    return { open, today, closed30, happy, slaMet, otpRate, trend, byStatus, bySource, ageing, atRisk, scRows }
  }, [tickets, scs])

  const pendingPO = pos.filter((p) => p.status === 'Pending L1' || p.status === 'Pending L2').length
  const claimsPayable = claims.filter((c) => c.status === 'Pending Audit' || c.status === 'Approved').reduce((s, c) => s + c.amount, 0)
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
  const parts = d.open.filter((t) => t.status === 'Parts Not Available').length
  const maxStatus = Math.max(1, ...d.byStatus.map((x) => x.value))
  const maxSource = Math.max(1, ...d.bySource.map((x) => x.value))
  const ageTotal = Math.max(1, d.ageing.reduce((s, a) => s + a.n, 0))

  const tiles = [
    { l: 'Open tickets', v: fmtNum(d.open.length), s: `${d.today.length} created in 24h`, icon: TicketIcon, to: '/app/tickets' },
    { l: 'Closed in 30 days', v: fmtNum(d.closed30.length), s: `${pct(d.slaMet, d.closed30.length)}% within SLA`, icon: CalendarCheck, to: '/app/reports' },
    { l: 'Happy code rate', v: `${pct(d.happy, d.closed30.length)}%`, s: 'Of 30-day closures', icon: Smile, to: '/app/escalations' },
    { l: 'OTP-confirmed visits', v: `${Math.round(d.otpRate * 100)}%`, s: 'Of scheduled visits', icon: CalendarCheck, to: '/app/appointments' },
    { l: 'POs awaiting approval', v: pendingPO, s: `${parts} tickets waiting on parts`, icon: Package, to: '/app/spares' },
    { l: 'Claims payable', v: fmtINR(claimsPayable), s: 'Pending audit and approved', icon: IndianRupee, to: '/app/claims' },
  ]

  return (
    <div className="mt-10 border-t border-[#eef0f4] pt-8">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-slate-900">Operations</h2>
          <p className="text-[15px] text-slate-500">Volume, channels, ageing and service-center performance</p>
        </div>
        <Link to="/app/reports" className="btn-secondary px-4 py-2 text-[14px]">Open reports <ArrowUpRight size={15} /></Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {tiles.map((k) => (
          <Link key={k.l} to={k.to} className="group rounded-[20px] border border-[#e7eaf0] bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_14px_30px_-18px_rgba(30,60,130,0.35)]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-slate-500"><span className="h-3 w-[3px] rounded-full bg-brand-500" />{k.l}</span>
              <k.icon size={15} className="text-slate-400 transition group-hover:text-brand-600" />
            </div>
            <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.02em] text-slate-900 tabular-nums">{k.v}</p>
            <p className="mt-1.5 text-[13px] text-slate-500">{k.s}</p>
          </Link>
        ))}
      </div>

      <Panel title="Ticket board" className="mt-3" action={
        <div className="flex items-center gap-3">
          <span className="hidden text-[13px] text-slate-500 sm:inline">Drag a card to move it to the next status</span>
          <ViewAll to="/app/tickets?view=board" />
        </div>
      }>
        <TicketBoard tickets={d.open} compact />
      </Panel>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <Panel title="Created vs closed · last 30 days" className="xl:col-span-2" action={
          <div className="flex gap-4 text-[13px] text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-500" />Created</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink" />Closed</span>
          </div>
        }>
          <div className="h-60">
            <ResponsiveContainer>
              <AreaChart data={d.trend} margin={{ left: -22, right: 6, top: 4 }}>
                <defs>
                  <linearGradient id="opsCreated" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3d7bf0" stopOpacity={0.22} /><stop offset="100%" stopColor="#3d7bf0" stopOpacity={0} /></linearGradient>
                  <linearGradient id="opsClosed" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1c1f26" stopOpacity={0.12} /><stop offset="100%" stopColor="#1c1f26" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f4" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} interval={4} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #e7eaf0', fontSize: 13 }} />
                <Area type="monotone" dataKey="created" name="Created" stroke="#3d7bf0" fill="url(#opsCreated)" strokeWidth={2} />
                <Area type="monotone" dataKey="closed" name="Closed" stroke="#1c1f26" fill="url(#opsClosed)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Channel mix" action={<ViewAll to="/app/channels" />}>
          <ul className="space-y-3">
            {d.bySource.map((s) => (
              <li key={s.name}>
                <div className="flex justify-between text-[14px]"><span className="text-slate-700">{s.name}</span><span className="tabular-nums text-slate-500">{fmtNum(s.value)} · {pct(s.value, tickets.length)}%</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist"><div className="bar-grow-x h-full rounded-full bg-brand-500" style={{ width: `${(s.value / maxSource) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <Panel title="Open tickets by status" action={<ViewAll to="/app/tickets" />}>
          <ul className="space-y-2">
            {d.byStatus.map((s) => (
              <li key={s.name} className="grid grid-cols-[150px_1fr_36px] items-center gap-3 text-[14px]">
                <span className="truncate text-slate-700">{s.name}</span>
                <div className="h-2 overflow-hidden rounded-full bg-mist"><div className="bar-grow-x h-full rounded-full bg-ink" style={{ width: `${(s.value / maxStatus) * 100}%` }} /></div>
                <span className="text-right tabular-nums text-slate-500">{s.value}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Open ticket ageing">
          <div className="flex h-3 overflow-hidden rounded-full">
            {d.ageing.map((a, i) => <div key={a.bucket} className={AGE_TONES[i]} style={{ width: `${(a.n / ageTotal) * 100}%` }} />)}
          </div>
          <ul className="mt-5 space-y-2.5">
            {d.ageing.map((a, i) => (
              <li key={a.bucket} className="flex items-center gap-3 text-[14px]">
                <span className={clsx('h-2.5 w-2.5 rounded-full', AGE_TONES[i])} />
                <span className="flex-1 text-slate-700">{a.bucket}</span>
                <span className="tabular-nums text-slate-900">{a.n}</span>
                <span className="w-10 text-right tabular-nums text-slate-400">{pct(a.n, ageTotal)}%</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="SLA at risk" action={<ViewAll to="/app/tickets?sla=risk" />}>
          <ul className="-mx-2">
            {d.atRisk.map((t) => (
              <li key={t.id}>
                <Link to={`/app/tickets/${t.id}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-mist">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-slate-800">{t.number}</p>
                    <p className="flex items-center gap-1 text-[12px] text-slate-500"><Clock size={11} />{t.callType} · {timeAgo(t.createdAt)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1"><SlaBadge due={t.slaDueAt} /><StatusBadge s={t.status} /></div>
                </Link>
              </li>
            ))}
            {d.atRisk.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Nothing at risk right now.</p>}
          </ul>
        </Panel>
      </div>

      <Panel title="Service center scorecard" className="mt-3" action={<ViewAll to="/app/service-centers" />}>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-[14px]">
            <thead>
              <tr className="text-left text-[13px] text-slate-500">
                <th className="px-5 pb-2 font-medium">Service center</th><th className="pb-2 font-medium">City</th>
                <th className="pb-2 text-right font-medium">Open</th><th className="pb-2 text-right font-medium">Breached</th>
                <th className="pb-2 text-right font-medium">Avg. TAT</th><th className="pb-2 text-right font-medium">Happy</th><th className="px-5 pb-2 text-right font-medium">Rating</th>
              </tr>
            </thead>
            <tbody>
              {d.scRows.map((r) => (
                <tr key={r.sc.id} className="border-t border-[#f0f2f6] hover:bg-[#fafbfd]">
                  <td className="px-5 py-2.5 font-medium text-slate-900">{r.sc.name}<span className="ml-2 text-[12px] font-normal text-slate-400">{r.sc.code}</span></td>
                  <td className="py-2.5 text-slate-600">{r.sc.city}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.open}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.breached ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-600">{r.breached}</span> : <span className="text-slate-400">0</span>}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.tat ? `${Math.round(r.tat)}h` : '—'}</td>
                  <td className="py-2.5 text-right tabular-nums">{Math.round(r.happy * 100)}%</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">★ {r.sc.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
