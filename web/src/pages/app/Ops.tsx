import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, CalendarDays } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { useScopedTickets } from '../../lib/scope'
import { brands, categories, technicians } from '../../data/seed'
import { Badge, Card, Empty, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui'
import { DAY, downloadCsv, fmtINR } from '../../lib/utils'

// ---------------- Appointments ----------------
export function Appointments() {
  const tickets = useScopedTickets()
  const customers = useStore((s) => s.customers)
  const [day, setDay] = useState(0)
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() + (i - 1) * DAY); d.setHours(0, 0, 0, 0); return d })
  const sel = days[day + 1] ?? days[1]
  const list = tickets.filter((t) => t.appointment && ['Scheduled', 'Repair In Progress'].includes(t.status) && new Date(t.appointment.date).toDateString() === sel.toDateString())
  const pending = tickets.filter((t) => t.appointment && !t.appointment.otpConfirmed && t.status === 'Scheduled')
  const byTech = useMemo(() => {
    const g: Record<string, typeof list> = {}
    for (const t of list) (g[t.technicianId ?? 'none'] ??= []).push(t)
    return g
  }, [list])
  return (
    <div>
      <PageHeader title="Appointments" subtitle="Visits confirmed by customer OTP, plus a WhatsApp check on the day of the visit" />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Visits on selected day" value={list.length} icon={<CalendarDays size={16} />} />
        <StatCard label="OTP confirmed" value={list.filter((t) => t.appointment!.otpConfirmed).length} tone="emerald" />
        <StatCard label="Awaiting OTP (all days)" value={pending.length} tone="amber" />
        <StatCard label="Customer said reschedule" value={tickets.filter((t) => t.appointment?.dayOfVisitConfirmed === 'Reschedule' && t.status !== 'Closed').length} tone="rose" />
      </div>
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {days.map((d, i) => (
          <button key={i} onClick={() => setDay(i - 1)} className={clsx('min-w-[88px] rounded-lg border px-3 py-2 text-center text-sm', i - 1 === day ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-[#f8fafc]')}>
            <p className="text-xs">{i === 1 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}</p>
            <p className="font-semibold">{d.getDate()} {d.toLocaleDateString('en-IN', { month: 'short' })}</p>
          </button>
        ))}
      </div>
      {list.length === 0 ? <Card><Empty text="No visits scheduled for this day" /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(byTech).map(([techId, ts]) => (
            <Card key={techId} title={lookup.tech(techId)?.name ?? 'Unassigned'} actions={<Badge>{ts.length} visits</Badge>} pad={false}>
              <ul className="divide-y divide-slate-100">
                {ts.sort((a, b) => a.appointment!.slot.localeCompare(b.appointment!.slot)).map((t) => {
                  const c = customers.find((x) => x.id === t.customerId)
                  return (
                    <li key={t.id}>
                      <Link to={`/app/tickets/${t.id}`} className="block px-4 py-3 hover:bg-[#f8fafc]">
                        <div className="flex items-center justify-between"><span className="text-sm font-medium">{t.appointment!.slot}</span><StatusBadge s={t.status} /></div>
                        <p className="mt-1 text-sm text-slate-700">{c?.name} · {c?.pincode}</p>
                        <p className="text-xs text-slate-500">{t.number} · {t.callType} · {t.symptom}</p>
                        <div className="mt-1.5 flex gap-1">
                          {t.appointment!.otpConfirmed ? <Badge tone="emerald">OTP ✓</Badge> : <Badge tone="amber">OTP pending</Badge>}
                          {t.appointment!.dayOfVisitConfirmed && <Badge tone={t.appointment!.dayOfVisitConfirmed === 'Yes' ? 'emerald' : 'rose'}>Day-of: {t.appointment!.dayOfVisitConfirmed}</Badge>}
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------- Reports ----------------
export function Reports() {
  const tickets = useScopedTickets()
  const claims = useStore((s) => s.claims)
  const amc = useStore((s) => s.amcContracts)
  const ew = useStore((s) => s.ewContracts)
  const scs = useStore((s) => s.serviceCenters)
  const assets = useStore((s) => s.assets)
  const [tab, setTab] = useState<'mis' | 'tat' | 'revenue' | 'tech'>('mis')
  const months = useMemo(() => {
    const out: { m: string; created: number; closed: number; happy: number; unhappy: number; tat: number; amc: number; ew: number; claims: number }[] = []
    for (let i = 4; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const inM = (iso?: string) => !!iso && iso.slice(0, 7) === key
      const closed = tickets.filter((t) => t.status === 'Closed' && inM(t.closedAt))
      out.push({
        m: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        created: tickets.filter((t) => inM(t.createdAt)).length,
        closed: closed.length,
        happy: closed.filter((t) => t.closureCode === 'Happy').length,
        unhappy: closed.filter((t) => t.closureCode === 'Unhappy').length,
        tat: closed.length ? Math.round(closed.reduce((s, t) => s + (new Date(t.closedAt!).getTime() - new Date(t.createdAt).getTime()), 0) / closed.length / 3_600_000) : 0,
        amc: amc.filter((c) => inM(c.start)).reduce((s, c) => s + c.amountPaid, 0),
        ew: ew.filter((c) => inM(c.start)).reduce((s, c) => s + c.amountPaid, 0),
        claims: claims.filter((c) => c.month === key && c.status !== 'Rejected').reduce((s, c) => s + c.amount, 0),
      })
    }
    return out
  }, [tickets, amc, ew, claims])
  const byCategory = useMemo(() => {
    const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]))
    return categories.map((c) => {
      const ts = tickets.filter((t) => lookup.product(assetMap[t.assetId]?.productId ?? '')?.categoryId === c.id)
      return { name: `${brands.find((b) => b.id === c.brandId)!.name} ${c.name}`, Installation: ts.filter((t) => t.callType === 'Installation').length, Complaint: ts.filter((t) => t.callType === 'Complaint').length, PMS: ts.filter((t) => t.callType === 'PMS').length }
    })
  }, [tickets, assets])
  const techRows = useMemo(() => technicians.map((t) => {
    const ts = tickets.filter((x) => x.technicianId === t.id)
    const closed = ts.filter((x) => x.status === 'Closed')
    return { t, total: ts.length, closed: closed.length, happy: closed.filter((x) => x.closureCode === 'Happy').length, ftf: closed.filter((x) => !x.events.some((e) => e.to === 'Parts Not Available')).length }
  }).filter((r) => r.total).sort((a, b) => b.closed - a.closed).slice(0, 15), [tickets])

  return (
    <div>
      <PageHeader title="Reports" subtitle="Standard reports. Each one can be scheduled by email or exported, and access is set per role." actions={<button className="btn-secondary" onClick={() => downloadCsv('monthly_mis.csv', months)}><Download size={16} /> Export MIS</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'mis', label: 'Ticket MIS' }, { id: 'tat', label: 'TAT & feedback' }, { id: 'revenue', label: 'AMC / EW / Claims' }, { id: 'tech', label: 'Technician productivity' }]} />
      {tab === 'mis' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Created vs closed by month"><div className="h-72"><ResponsiveContainer><BarChart data={months} margin={{ left: -15 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Legend /><Bar dataKey="created" name="Created" fill="#db2777" radius={[4, 4, 0, 0]} /><Bar dataKey="closed" name="Closed" fill="#10b981" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
          <Card title="Call type by category"><div className="h-72"><ResponsiveContainer><BarChart data={byCategory} layout="vertical" margin={{ left: 60 }}><XAxis type="number" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} /><Tooltip /><Legend /><Bar dataKey="Installation" stackId="a" fill="#0ea5e9" /><Bar dataKey="Complaint" stackId="a" fill="#db2777" /><Bar dataKey="PMS" stackId="a" fill="#8b5cf6" /></BarChart></ResponsiveContainer></div></Card>
        </div>
      )}
      {tab === 'tat' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Average TAT (hours) by month"><div className="h-72"><ResponsiveContainer><LineChart data={months} margin={{ left: -15 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Line type="monotone" dataKey="tat" name="Avg TAT (h)" stroke="#db2777" strokeWidth={2} /></LineChart></ResponsiveContainer></div></Card>
          <Card title="Happy vs unhappy closures"><div className="h-72"><ResponsiveContainer><BarChart data={months} margin={{ left: -15 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /><Legend /><Bar dataKey="happy" name="Happy" stackId="a" fill="#10b981" /><Bar dataKey="unhappy" name="Unhappy" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
          <Card title="SLA compliance by service center" className="lg:col-span-2" pad={false}>
            <table className="w-full"><thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Service center</th><th className="th text-right">Closed</th><th className="th text-right">Within SLA</th><th className="th">Compliance</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{scs.map((s) => { const c = tickets.filter((t) => t.scId === s.id && t.status === 'Closed'); const met = c.filter((t) => t.closedAt! <= t.slaDueAt).length; const pct = c.length ? Math.round((met / c.length) * 100) : 0; return c.length ? <tr key={s.id}><td className="td">{s.name}</td><td className="td text-right">{c.length}</td><td className="td text-right">{met}</td><td className="td"><div className="flex items-center gap-2"><div className="h-2 w-40 rounded-full bg-slate-100"><div className={clsx('h-2 rounded-full', pct > 80 ? 'bg-emerald-500' : pct > 60 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${pct}%` }} /></div><span className="text-xs">{pct}%</span></div></td></tr> : null })}</tbody>
            </table>
          </Card>
        </div>
      )}
      {tab === 'revenue' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <StatCard label="AMC sold (5 months)" value={fmtINR(months.reduce((s, m) => s + m.amc, 0))} tone="violet" />
          <StatCard label="EW sold (5 months)" value={fmtINR(months.reduce((s, m) => s + m.ew, 0))} tone="teal" />
          <StatCard label="Claims payable (5 months)" value={fmtINR(months.reduce((s, m) => s + m.claims, 0))} tone="amber" />
          <Card title="Contract revenue vs ASC claims" className="lg:col-span-3"><div className="h-72"><ResponsiveContainer><BarChart data={months} margin={{ left: 10 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} /><Tooltip formatter={(v) => fmtINR(Number(v))} /><Legend /><Bar dataKey="amc" name="AMC" fill="#8b5cf6" radius={[4, 4, 0, 0]} /><Bar dataKey="ew" name="EW" fill="#14b8a6" radius={[4, 4, 0, 0]} /><Bar dataKey="claims" name="Claims" fill="#f59e0b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        </div>
      )}
      {tab === 'tech' && (
        <Card pad={false}>
          <table className="w-full"><thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Technician</th><th className="th">Service center</th><th className="th">Type</th><th className="th text-right">Assigned</th><th className="th text-right">Closed</th><th className="th text-right">First-time fix</th><th className="th text-right">Happy %</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{techRows.map((r) => <tr key={r.t.id}><td className="td font-medium">{r.t.name}</td><td className="td">{scs.find((s) => s.id === r.t.scId)?.name}</td><td className="td"><Badge tone={r.t.type === 'Own' ? 'blue' : 'amber'}>{r.t.type}</Badge></td><td className="td text-right">{r.total}</td><td className="td text-right">{r.closed}</td><td className="td text-right">{r.closed ? Math.round((r.ftf / r.closed) * 100) : 0}%</td><td className="td text-right">{r.closed ? Math.round((r.happy / r.closed) * 100) : 0}%</td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
