import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { Download, ChevronDown, Sparkles, Clock, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { useScope, useScopedTickets } from '../../lib/scope'
import { Avatar } from '../../components/visual'
import { branches } from '../../data/seed'
import { DAY, downloadCsv, hoursLeft } from '../../lib/utils'
import type { Ticket } from '../../data/types'
import DashboardOps from './DashboardOps'
import { can } from '../../lib/access'

type Period = 'Week' | 'Month' | 'Quarter'
const isOpen = (t: Ticket) => t.status !== 'Closed' && t.status !== 'Cancelled'

function bucketStart(d: Date, p: Period) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  if (p === 'Week') { const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow) }
  if (p === 'Month') x.setDate(1)
  if (p === 'Quarter') { x.setDate(1); x.setMonth(Math.floor(x.getMonth() / 3) * 3) }
  return x
}
function shift(d: Date, p: Period, k: number) {
  const x = new Date(d)
  if (p === 'Week') x.setDate(x.getDate() + 7 * k)
  if (p === 'Month') x.setMonth(x.getMonth() + k)
  if (p === 'Quarter') x.setMonth(x.getMonth() + 3 * k)
  return x
}
const LAYOUT: Record<Period, [number, number]> = { Week: [8, 3], Month: [5, 3], Quarter: [3, 2] }
const label = (d: Date, p: Period) =>
  p === 'Week' ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).replace(/(\d+) (\w+)/, '$2 $1')
  : p === 'Month' ? d.toLocaleDateString('en-IN', { month: 'short' })
  : `Q${Math.floor(d.getMonth() / 3) + 1} ’${String(d.getFullYear()).slice(2)}`
const PERIOD_WORD: Record<Period, string> = { Week: 'week', Month: 'month', Quarter: 'quarter' }

function lateText(t: Ticket) {
  const h = -hoursLeft(t.slaDueAt)
  return h < 24 ? `${Math.max(1, Math.round(h))}h late` : `${Math.round(h / 24)} days late`
}
function dueText(t: Ticket) {
  const d = new Date(t.appointment && !t.closedAt ? t.appointment.date : t.slaDueAt)
  const today = new Date().toDateString() === d.toDateString()
  return today ? `Today, ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}` : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ',')
}

function StatusPill({ t }: { t: Ticket }) {
  if (isOpen(t) && hoursLeft(t.slaDueAt) < 0) return <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[13px] font-medium text-rose-600"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />Late</span>
  const map: Record<string, [string, string]> = {
    'Order Created': ['bg-slate-400', 'New'], Scheduled: ['bg-brand-500', 'Scheduled'], 'Repair In Progress': ['bg-violet-500', 'In repair'],
    'Parts Not Available': ['bg-amber-500', 'Parts awaited'], 'Job Done': ['bg-teal-500', 'Code pending'], Closed: ['bg-emerald-500', 'Closed'],
    'Customer Not Reachable': ['bg-orange-500', 'Not reachable'], 'Door Locked': ['bg-orange-500', 'Door locked'], 'OTP Denied': ['bg-rose-400', 'OTP denied'],
    'Estimate Not Approved': ['bg-rose-400', 'Estimate declined'], 'Standby Provided': ['bg-sky-500', 'Standby'], Cancelled: ['bg-slate-300', 'Cancelled'],
  }
  const [dot, text] = map[t.status]
  return <span className="inline-flex items-center gap-2 px-1 text-[14px] text-slate-800"><span className={clsx('h-2 w-2 rounded-full', dot)} />{text}</span>
}

export default function Dashboard() {
  const all = useScopedTickets()
  const scope = useScope()
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const amc = useStore((s) => s.amcContracts)
  const navigate = useNavigate()
  const [period, setPeriod] = useState<Period>('Week')
  const [branch, setBranch] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [tab, setTab] = useState<'This week' | 'All'>('This week')
  const [selected, setSelected] = useState<string | null>(null)

  const tickets = useMemo(() => all.filter((t) => !branch || t.branchCode === branch), [all, branch])
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers])
  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets])

  const chart = useMemo(() => {
    const now = new Date()
    const cur = bucketStart(now, period)
    const [past, future] = LAYOUT[period]
    const bars = []
    for (let k = -past; k <= future; k++) {
      const start = shift(cur, period, k)
      const end = shift(cur, period, k + 1)
      const inB = (iso?: string) => !!iso && new Date(iso) >= start && new Date(iso) < end
      const closed = tickets.filter((t) => t.status === 'Closed' && inB(t.closedAt)).length
      const upcoming = tickets.filter((t) => isOpen(t) && (t.appointment ? inB(t.appointment.date) && new Date(t.appointment.date) >= now : inB(t.slaDueAt) && new Date(t.slaDueAt) >= now))
      const pms = branch ? 0 : amc.filter((c) => c.status === 'Active' && inB(c.nextPmsAt) && new Date(c.nextPmsAt!) >= now).length
      const confirmed = upcoming.filter((t) => t.appointment?.otpConfirmed).length
      bars.push({ k, start, label: label(start, period), closed, toCome: upcoming.length + pms, confirmed, forecast: 0 })
    }
    // booked work thins out further ahead, so future bars show booked + a tapering run-rate forecast
    const recent = bars.filter((b) => b.k < 0).slice(-4)
    const runRate = recent.reduce((s, b) => s + b.closed, 0) / Math.max(1, recent.length)
    for (const b of bars) if (b.k > 0) b.forecast = Math.max(b.toCome, Math.round(runRate * [0, 0.72, 0.6, 0.42][b.k]))
    const max = Math.max(...bars.map((b) => Math.max(b.closed + b.toCome, b.forecast)), 4)
    const step = Math.ceil(max / 3 / 5) * 5 || 5
    return { bars, top: step * 3, step }
  }, [tickets, period, amc, branch])

  const curBar = chart.bars.find((b) => b.k === 0)!

  const kpis = useMemo(() => {
    const open = tickets.filter(isOpen)
    const start = bucketStart(new Date(), period)
    const end = shift(start, period, 1)
    const prevStart = shift(start, period, -1)
    const scheduled = open.filter((t) => t.appointment && new Date(t.appointment.date) >= start && new Date(t.appointment.date) < end)
    const breached = open.filter((t) => hoursLeft(t.slaDueAt) < 0)
    const tat = (from: Date, to: Date) => {
      const c = tickets.filter((t) => t.status === 'Closed' && t.closedAt && new Date(t.closedAt) >= from && new Date(t.closedAt) < to)
      return c.length ? c.reduce((s, t) => s + (new Date(t.closedAt!).getTime() - new Date(t.createdAt).getTime()), 0) / c.length / 3_600_000 : 0
    }
    const tNow = tat(start, end) || tat(prevStart, start)
    const tPrev = tat(prevStart, start)
    return {
      scheduled: scheduled.length,
      confirmed: scheduled.filter((t) => t.appointment!.otpConfirmed).length,
      breached: breached.length,
      breached72: breached.filter((t) => hoursLeft(t.slaDueAt) < -72).length,
      tat: Math.round(tNow),
      tatDelta: Math.round(tNow - tPrev),
    }
  }, [tickets, period])

  const rows = useMemo(() => {
    const open = tickets.filter(isOpen)
    const weekEnd = shift(bucketStart(new Date(), 'Week'), 'Week', 1)
    const fortnight = Date.now() - 14 * DAY
    const pool = tab === 'This week' ? open.filter((t) => new Date(t.slaDueAt) < weekEnd && new Date(t.slaDueAt).getTime() > fortnight) : open
    const closedToday = tickets.filter((t) => t.status === 'Closed' && t.closedAt && Date.now() - new Date(t.closedAt).getTime() < DAY)
    const sorted = [...pool].sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt))
    return { list: [...sorted.slice(0, 5), ...(closedToday[0] ? [closedToday[0]] : sorted.slice(5, 6))], total: pool.length }
  }, [tickets, tab])

  // queue for the right-hand "visit confirmation" card
  const queue = useMemo(() => {
    const needs = tickets.filter((t) => isOpen(t) && (['Order Created', 'Customer Not Reachable', 'Door Locked'].includes(t.status) || (t.status === 'Scheduled' && !t.appointment?.otpConfirmed)))
    return needs.sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt)).slice(0, 3)
  }, [tickets])
  const [qi, setQi] = useState(0)
  useEffect(() => { if (qi >= queue.length) setQi(0) }, [queue.length, qi])
  const selTicket = selected ? tickets.find((t) => t.id === selected && isOpen(t)) : undefined
  const focus = selTicket ?? queue[qi]
  const activeRowId = selected ?? rows.list[0]?.id

  const legend = [['bg-ink', 'Closed'], ['bg-brand-500', 'Booked'], ['bg-brand-200', 'Forecast']] as const
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <div className="fade-in">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3 pb-6 pt-2">
        <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-slate-900">Service desk</h1>
        <span className="mt-2 text-[17px] text-slate-500">{today}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-full bg-mist p-1">
            {(['Week', 'Month', 'Quarter'] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={clsx('rounded-full px-4 py-1.5 text-[15px] transition', period === p ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}>{p}</button>
            ))}
          </div>
          {!scope.branch && !scope.scId && (
            <label className="relative">
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="appearance-none rounded-full bg-mist py-2.5 pl-4 pr-10 text-[15px] font-medium text-slate-900 outline-none hover:bg-[#e9edf3]">
                <option value="">All branches</option>
                {branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            </label>
          )}
          <button className="btn-secondary px-4 py-2.5 text-[15px]" onClick={() => downloadCsv(`service-desk-${period.toLowerCase()}.csv`, chart.bars.map((b) => ({ period: b.label, closed: b.closed, toCome: b.toCome, otpConfirmed: b.confirmed })))}><Download size={16} /> Export</button>
        </div>
      </div>

      {/* hero numbers */}
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="text-[15px] text-slate-500">Closed this {PERIOD_WORD[period]}</p>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="text-[64px] font-semibold leading-none tracking-[-0.04em] text-slate-900 tabular-nums">{curBar.closed.toLocaleString('en-IN')}</span>
            <span className="text-[18px] text-slate-500">of {(curBar.closed + curBar.toCome).toLocaleString('en-IN')} tickets</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-5 text-[15px] text-slate-600">
            {legend.map(([c, l]) => <span key={l} className="inline-flex items-center gap-2"><span className={clsx('h-2.5 w-2.5 rounded-full', c)} />{l}</span>)}
          </div>
        </div>
        <div className="grid w-full max-w-[730px] grid-cols-3 divide-x divide-[#e3e7ee] rounded-[22px] bg-mist px-1 py-4 sm:px-2 sm:py-5">
          {[
            { l: 'Scheduled', v: kpis.scheduled, s: `${kpis.confirmed} OTP-confirmed`, c: 'text-brand-600', to: '/app/appointments' },
            { l: 'SLA breached', v: kpis.breached, s: `${kpis.breached72} over 3 days`, c: 'text-rose-600', to: '/app/tickets?sla=breached' },
            { l: 'Avg. turnaround', v: `${kpis.tat}h`, s: `${kpis.tatDelta > 0 ? '+' : kpis.tatDelta < 0 ? '−' : '±'}${Math.abs(kpis.tatDelta)}h vs last ${PERIOD_WORD[period]}`, c: kpis.tatDelta <= 0 ? 'text-emerald-600' : 'text-rose-600', to: '/app/reports' },
          ].map((k) => (
            <Link key={k.l} to={k.to} className="group px-2 sm:px-5">
              <p className="flex items-center gap-1 text-xs text-slate-500 sm:text-[15px]">{k.l}<ArrowUpRight size={14} className="hidden opacity-0 transition group-hover:opacity-100 sm:block" /></p>
              <p className="mt-1.5 text-2xl font-semibold leading-none tracking-[-0.02em] text-slate-900 tabular-nums sm:text-[32px]">{k.v}</p>
              <p className={clsx('mt-2 text-xs sm:text-[15px]', k.c)}>{k.s}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* chart */}
      <div className="relative mt-8 h-[290px] pl-14" onMouseLeave={() => setHover(null)}>
        {[3, 2, 1, 0].map((i) => (
          <div key={i} className="absolute left-0 right-0 flex items-center" style={{ bottom: 34 + (i / 3) * 230 }}>
            <span className="w-9 text-xs text-slate-500 tabular-nums sm:w-14 sm:text-[14px]">{chart.step * i}</span>
            <span className={clsx('flex-1', i === 0 ? 'border-t border-slate-300' : 'border-t border-dashed border-[#e4e7ed]')} />
          </div>
        ))}
        <div className="absolute bottom-0 left-9 right-0 top-0 flex items-end gap-1 sm:left-14 sm:gap-3 lg:gap-5">
          {chart.bars.map((b, idx) => {
            const total = b.k > 0 ? b.forecast : b.closed + b.toCome
            const hTotal = (total / chart.top) * 230
            const hClosed = (b.closed / chart.top) * 230
            const isCur = b.k === 0
            const isFuture = b.k > 0
            const show = hover === idx || (hover === null && isCur)
            return (
              <div key={b.label + idx} className="relative flex h-full flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(idx)}>
                {isCur && <div className="absolute inset-x-[-6px] bottom-[34px] top-6 rounded-t-2xl bg-gradient-to-b from-brand-50 to-transparent" />}
                {show && (
                  <div className="fade-in absolute z-10 whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-[14px] font-medium text-white shadow-lg" style={{ bottom: 34 + hTotal + 14 }}>
                    {isCur ? `${b.toCome} visit${b.toCome === 1 ? '' : 's'} to come` : isFuture ? `${b.toCome} booked · ~${b.forecast} expected` : `${b.closed} closed`}
                  </div>
                )}
                <div className="relative mb-[34px] flex w-full max-w-[66px] flex-col justify-end" style={{ height: Math.max(hTotal, 4) }}>
                  {isFuture ? (
                    <div key={period} className="bar-grow flex h-full flex-col overflow-hidden rounded-t-[10px] bg-[#dbe6fb]" style={{ animationDelay: `${idx * 50}ms` }}>
                      <div className="bg-brand-500" style={{ height: Math.max(4, (b.toCome / Math.max(1, total)) * hTotal) }} />
                    </div>
                  ) : (
                    <div key={period} className="bar-grow flex h-full flex-col overflow-hidden rounded-t-[10px]" style={{ animationDelay: `${idx * 50}ms` }}>
                      {b.toCome > 0 && <div className="bg-brand-500" style={{ height: hTotal - hClosed }} />}
                      <div className={clsx('flex-1', isCur ? 'bg-gradient-to-b from-[#3a3f4a] to-ink' : 'bg-gradient-to-b from-[#d9dde4] to-[#e8ebf0]')} style={{ borderTop: b.toCome > 0 ? '2px solid #fff' : undefined }} />
                    </div>
                  )}
                </div>
                <span className={clsx('absolute bottom-0 whitespace-nowrap text-xs tabular-nums sm:text-[14px]', isCur ? 'font-semibold text-slate-900' : 'text-slate-500', !isCur && b.k % 3 !== 0 && 'hidden sm:inline')}>{b.label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="my-7 border-t border-[#eceef2]" />

      {/* bottom: table + action card */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_470px]">
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-[20px] font-semibold text-slate-900">Open tickets</h2>
            <span className="text-[15px] text-slate-500">{rows.list.length} of {rows.total}</span>
            <div className="flex rounded-full bg-mist p-1 sm:ml-auto">
              {(['This week', 'All'] as const).map((t) => (
                <button key={t} onClick={() => { setTab(t); setSelected(null) }} className={clsx('rounded-full px-3.5 py-1 text-[15px]', tab === t ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600')}>{t}</button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-[15px] text-slate-500">
                  <th className="rounded-l-2xl bg-mist px-4 py-3 font-normal">Customer</th>
                  <th className="bg-mist px-3 py-3 font-normal">Ticket</th>
                  <th className="hidden bg-mist px-3 py-3 font-normal 2xl:table-cell">Product</th>
                  <th className="bg-mist px-3 py-3 font-normal">Due</th>
                  <th className="rounded-r-2xl bg-mist px-3 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={5} className="h-1.5" /></tr>
                {rows.list.map((t) => {
                  const c = custMap[t.customerId]
                  const p = lookup.product(assetMap[t.assetId]?.productId ?? '')
                  const active = t.id === activeRowId
                  const late = isOpen(t) && hoursLeft(t.slaDueAt) < 0
                  const cell = clsx('border-b border-[#eef0f3] py-3.5', active && 'border-y border-brand-100 bg-[#f3f7ff]')
                  return (
                    <tr key={t.id} className="cursor-pointer transition hover:bg-[#f8f9fb]" onClick={() => setSelected(t.id)} onDoubleClick={() => navigate(`/app/tickets/${t.id}`)}>
                      <td className={clsx(cell, 'rounded-l-2xl px-4', active && 'border-l')}>
                        <div className="flex items-center gap-3"><Avatar name={c?.name ?? '?'} size={34} /><span className="text-[16px] font-medium text-slate-900">{c?.name}</span></div>
                      </td>
                      <td className={clsx(cell, 'px-3 text-[15px] text-slate-600')}><Link to={`/app/tickets/${t.id}`} onClick={(e) => e.stopPropagation()} className="hover:text-brand-600">{t.number}</Link></td>
                      <td className={clsx(cell, 'hidden max-w-[180px] truncate px-3 text-[15px] text-slate-800 2xl:table-cell')}>{p?.name.split(' ').slice(1, 3).join(' ')}</td>
                      <td className={clsx(cell, 'px-3 text-[15px]', late ? 'text-rose-600' : 'text-slate-600')}>{t.status === 'Closed' ? 'Closed today' : late ? lateText(t) : dueText(t)}</td>
                      <td className={clsx(cell, 'rounded-r-2xl px-3', active && 'border-r')}><StatusPill t={t} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.list.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Nothing due. Nice.</p>}
          </div>
        </section>

        <VisitCard ticket={focus} index={selTicket ? null : qi} total={queue.length} onPrev={() => { setSelected(null); setQi((qi - 1 + queue.length) % Math.max(1, queue.length)) }} onNext={() => { setSelected(null); setQi((qi + 1) % Math.max(1, queue.length)) }} />
      </div>

      <DashboardOps tickets={tickets} />
    </div>
  )
}

const SLOT_START = ['10:00', '12:00', '15:00', '18:00']
function VisitCard({ ticket, index, total, onPrev, onNext }: { ticket?: Ticket; index: number | null; total: number; onPrev: () => void; onNext: () => void }) {
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const propose = useStore((s) => s.proposeAppointment)
  const canSchedule = can(useStore((s) => s.role), 'schedule')
  const toast = useStore((s) => s.toast)
  const [tone, setTone] = useState<'Polite' | 'Firm'>('Polite')
  const [sent, setSent] = useState<string | null>(null)
  useEffect(() => setSent(null), [ticket?.id])

  if (!ticket) {
    return (
      <aside className="rounded-[26px] bg-mist p-2">
        <div className="flex items-center gap-2 px-4 py-3 text-[17px] font-semibold text-slate-900"><Sparkles size={18} className="text-brand-500" /> Next action</div>
        <div className="rounded-[20px] bg-white p-8 text-center text-sm text-slate-500">Every visit is confirmed. Nothing waiting on a customer.</div>
      </aside>
    )
  }
  const c = customers.find((x) => x.id === ticket.customerId)!
  const a = assets.find((x) => x.id === ticket.assetId)
  const p = lookup.product(a?.productId ?? '')
  const first = c.name.split(' ')[0]
  const h = [...c.id].reduce((s, ch) => s + ch.charCodeAt(0), 0)
  const slot = SLOT_START[h % SLOT_START.length]
  const day = new Date(Date.now() + DAY)
  if (day.getDay() === 0) day.setDate(day.getDate() + 1)
  const dayText = day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const late = hoursLeft(ticket.slaDueAt) < 0
  const lastTry = [...ticket.events].reverse().find((e) => e.to === 'Customer Not Reachable' || e.to === 'Door Locked')
  const picks = ['Weekdays 9–10 am', 'Evenings after 6 pm', 'Weekends 11 am–1 pm'][h % 3]
  const sendAt = new Date(Math.ceil(Date.now() / (15 * 60_000)) * 15 * 60_000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  const product = p?.name.split(' ').slice(1, 3).join(' ') ?? 'appliance'
  const message =
    tone === 'Polite'
      ? `Hi ${first}, our technician can look at your ${product} on ${dayText} at ${slot}. Share the OTP we’ve just sent to confirm, or reply with a time that suits you better.`
      : `Hi ${first}, request ${ticket.number} is still open. We’ve held ${dayText}, ${slot} for your visit. Please confirm with the OTP we’ve sent so the slot isn’t released.`

  const send = () => {
    const d = new Date(day); const [hh, mm] = slot.split(':').map(Number); d.setHours(hh, mm, 0, 0)
    const endH = String(hh + (hh === 18 ? 2 : 3)).padStart(2, '0')
    propose(ticket.id, d.toISOString(), `${slot}–${endH}:00`)
    setSent(sendAt)
    toast(`OTP + ${tone.toLowerCase()} message sent to ${c.name} for ${dayText}, ${slot}`)
  }

  return (
    <aside className="rounded-[26px] bg-mist p-2">
      <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
        <Sparkles size={18} className="text-brand-500" />
        <span className="text-[17px] font-semibold text-slate-900">Visit confirmation</span>
        <span className="ml-auto flex items-center gap-1 text-[15px] text-slate-500">
          {index !== null ? <>
            <button onClick={onPrev} className="rounded-full p-1 hover:bg-white" aria-label="Previous"><ChevronLeft size={15} /></button>
            {index + 1} of {total}
            <button onClick={onNext} className="rounded-full p-1 hover:bg-white" aria-label="Next"><ChevronRight size={15} /></button>
          </> : <button onClick={onNext} className="rounded-full px-2 py-0.5 text-[13px] hover:bg-white">Back to queue</button>}
        </span>
      </div>
      <div key={ticket.id} className="fade-in rounded-[20px] bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.05)] sm:p-5">
        <div className="flex items-start gap-3">
          <Avatar name={c.name} size={44} />
          <div className="min-w-0 flex-1">
            <Link to={`/app/tickets/${ticket.id}`} className="block truncate text-[18px] font-semibold text-slate-900 hover:text-brand-600">{c.name}</Link>
            <p className="truncate text-[15px] text-slate-500">{ticket.number} · {p?.name.split(' ').slice(1, 3).join(' ')}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[14px] font-medium text-white">
            <span className={clsx('h-1.5 w-1.5 rounded-full', late ? 'bg-rose-400' : 'bg-brand-300')} />
            {late ? lateText(ticket) : ticket.appointment ? 'OTP pending' : 'Not scheduled'}
          </span>
        </div>
        <div className="mt-4 rounded-2xl bg-mist px-4 py-3.5 text-[16px] leading-relaxed text-slate-800">{message}</div>
        <dl className="mt-4 space-y-2.5 text-[15px]">
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Last attempt</dt><dd className="font-medium text-slate-900">{lastTry ? `${new Date(lastTry.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${lastTry.to === 'Door Locked' ? 'door locked' : 'not reachable'}` : 'None yet'}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">Picks up</dt><dd className="font-medium text-slate-900">{picks}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full bg-mist p-1">
            {(['Polite', 'Firm'] as const).map((t) => (
              <button key={t} onClick={() => setTone(t)} className={clsx('rounded-full px-4 py-1.5 text-[15px]', tone === t ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600')}>{t}</button>
            ))}
          </div>
          {sent ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2.5 text-[15px] font-medium text-emerald-700">OTP sent · {sent}</span>
          ) : (
            <button onClick={send} disabled={!canSchedule} title={canSchedule ? undefined : 'Your role can’t schedule visits'} className="inline-flex items-center gap-2 rounded-full bg-ink disabled:cursor-not-allowed disabled:opacity-40 px-5 py-2.5 text-[16px] font-medium text-white shadow-[0_10px_20px_-10px_rgba(17,20,26,0.8)] ring-4 ring-[#e9ecf1] transition hover:bg-black">
              <Clock size={16} /> Send at {sendAt}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
