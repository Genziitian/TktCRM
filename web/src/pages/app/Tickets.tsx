import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Download, MessageSquare, SlidersHorizontal, Search, List, Columns3, Plus } from 'lucide-react'
import { clsx } from 'clsx'
import TicketBoard from '../../components/TicketBoard'
import { can } from '../../lib/access'
import { Avatar } from '../../components/visual'
import { useStore, lookup } from '../../store/store'
import { useScope, useScopedTickets } from '../../lib/scope'
import { Badge, Card, Empty, Modal, PageHeader, Pager, PriorityBadge, SlaBadge, StatusBadge, WarrantyBadge, usePaged, Tabs } from '../../components/ui'
import { downloadCsv, fmtDateTime, hoursLeft, timeAgo } from '../../lib/utils'
import { branches } from '../../data/seed'
import type { CallType, Source, TicketStatus, WarrantyStatus } from '../../data/types'

const STATUSES: TicketStatus[] = ['Order Created', 'Scheduled', 'Repair In Progress', 'Parts Not Available', 'Customer Not Reachable', 'Door Locked', 'OTP Denied', 'Estimate Not Approved', 'Standby Provided', 'Job Done', 'Closed', 'Cancelled']
const CALLTYPES: CallType[] = ['Installation', 'Complaint', 'PMS', 'Demo', 'Inspection']
const SOURCES: Source[] = ['Call Center', 'WhatsApp', 'Voice Bot', 'Website', 'Dealer Portal', 'Auto PMS']
type View = 'open' | 'all' | 'breached' | 'closed'

export default function Tickets() {
  const all = useScopedTickets()
  const scope = useScope()
  const customers = useStore((s) => s.customers)
  const scs = useStore((s) => s.serviceCenters)
  const assets = useStore((s) => s.assets)
  const toast = useStore((s) => s.toast)
  const role = useStore((s) => s.role)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [view, setView] = useState<View>(params.get('sla') ? 'breached' : 'open')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [callType, setCallType] = useState('')
  const [source, setSource] = useState('')
  const [branch, setBranch] = useState('')
  const [warranty, setWarranty] = useState('')
  const [sc, setSc] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [layout, setLayout] = useState<'list' | 'board'>(params.get('view') === 'board' ? 'board' : 'list')
  const [showFilters, setShowFilters] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkMsg, setBulkMsg] = useState('Dear customer, your service request {ticket} is being processed. Our technician will contact you shortly. -Throughline')

  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers])
  const scMap = useMemo(() => Object.fromEntries(scs.map((c) => [c.id, c])), [scs])
  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets])

  const isOpen = (s: TicketStatus) => s !== 'Closed' && s !== 'Cancelled'
  const counts = useMemo(() => ({
    open: all.filter((t) => isOpen(t.status)).length,
    breached: all.filter((t) => isOpen(t.status) && hoursLeft(t.slaDueAt) < 0).length,
    closed: all.filter((t) => !isOpen(t.status)).length,
    all: all.length,
  }), [all])

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return all.filter((t) => {
      if (view === 'open' && !isOpen(t.status)) return false
      if (view === 'closed' && isOpen(t.status)) return false
      if (view === 'breached' && !(isOpen(t.status) && hoursLeft(t.slaDueAt) < (params.get('sla') === 'risk' ? 8 : 0))) return false
      if (status && t.status !== status) return false
      if (callType && t.callType !== callType) return false
      if (source && t.source !== source) return false
      if (branch && t.branchCode !== branch) return false
      if (warranty && t.warranty !== warranty) return false
      if (sc && t.scId !== sc) return false
      if (s) {
        const c = custMap[t.customerId]
        const a = assetMap[t.assetId]
        if (!(t.number.toLowerCase().includes(s) || c?.name.toLowerCase().includes(s) || c?.mobile.includes(s) || a?.serial?.toLowerCase().includes(s))) return false
      }
      return true
    })
  }, [all, view, status, callType, source, branch, warranty, sc, q, custMap, assetMap, params])
  const paged = usePaged(rows, 20)

  const toggle = (id: string) => setSelected((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allOnPage = paged.rows.length > 0 && paged.rows.every((r) => selected.has(r.id))

  const exportCsv = () =>
    downloadCsv('tickets.csv', rows.map((t) => ({ ticket: t.number, created: t.createdAt, status: t.status, callType: t.callType, source: t.source, customer: custMap[t.customerId]?.name, mobile: custMap[t.customerId]?.mobile, product: lookup.product(assetMap[t.assetId]?.productId ?? '')?.name, serial: assetMap[t.assetId]?.serial ?? '', warranty: t.warranty, serviceCenter: scMap[t.scId]?.name, branch: t.branchCode, slaDue: t.slaDueAt, closedAt: t.closedAt ?? '' })))

  return (
    <div>
      <PageHeader
        title="Tickets"
        subtitle={`${scope.label} · search by ticket number, mobile, customer or serial`}
        actions={can(role, 'register') && <Link to="/app/tickets/new" className="btn-primary"><Plus size={16} /> Register ticket</Link>}
      />
      <Tabs<View> value={view} onChange={setView} tabs={[{ id: 'open', label: 'Open', count: counts.open }, { id: 'breached', label: 'SLA breached', count: counts.breached }, { id: 'closed', label: 'Closed / Cancelled', count: counts.closed }, { id: 'all', label: 'All', count: counts.all }]} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={clsx('btn-secondary', showFilters && '!bg-mist')} onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal size={15} /> {showFilters ? 'Hide filters' : 'Show filters'}
          {[status, callType, source, branch, warranty, sc].filter(Boolean).length > 0 && <span className="rounded-md bg-ink px-1.5 text-[11px] text-white">{[status, callType, source, branch, warranty, sc].filter(Boolean).length}</span>}
        </button>
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input h-9 rounded-xl pl-9" placeholder="Search tickets, mobile, customer or serial" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex h-9 items-center rounded-xl border border-[#e3e7ee] bg-white p-0.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
          {([['list', List, 'List'], ['board', Columns3, 'Board']] as const).map(([id, Icon, l]) => (
            <button key={id} onClick={() => setLayout(id)} className={clsx('flex h-full items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] transition', layout === id ? 'bg-mist font-medium text-slate-900' : 'text-slate-500 hover:text-slate-800')} aria-pressed={layout === id}><Icon size={15} />{l}</button>
          ))}
        </div>
        <button className="btn-secondary" onClick={exportCsv}><Download size={15} /> Export</button>
        {['Admin', 'Call Center', 'Branch', 'Service Center'].includes(role) && <button className="btn-secondary" disabled={!selected.size} onClick={() => setBulkOpen(true)}><MessageSquare size={15} /> Bulk WhatsApp{selected.size ? ` (${selected.size})` : ''}</button>}
      </div>

      {showFilters && (
        <div className="fade-in mb-3 grid gap-2 rounded-2xl border border-[#eceff4] bg-[#f7f8fb] p-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <select className="input" value={callType} onChange={(e) => setCallType(e.target.value)}><option value="">All call types</option>{CALLTYPES.map((s) => <option key={s}>{s}</option>)}</select>
          <select className="input" value={source} onChange={(e) => setSource(e.target.value)}><option value="">All sources</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          <select className="input" value={warranty} onChange={(e) => setWarranty(e.target.value)}><option value="">All warranty</option>{(['In Warranty', 'Extended Warranty', 'AMC', 'Out of Warranty'] as WarrantyStatus[]).map((s) => <option key={s}>{s}</option>)}</select>
          {!scope.branch && !scope.scId && <select className="input" value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select>}
          {!scope.scId && <select className="input" value={sc} onChange={(e) => setSc(e.target.value)}><option value="">All service centers</option>{scs.filter((s) => !branch || s.branchCode === branch).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        </div>
      )}

      {layout === 'board' ? <TicketBoard tickets={rows} hideEmpty={view !== 'open'} /> : (
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]">
              <tr>
                <th className="th w-8"><input type="checkbox" checked={allOnPage} onChange={() => setSelected((p) => { const n = new Set(p); paged.rows.forEach((r) => (allOnPage ? n.delete(r.id) : n.add(r.id))); return n })} /></th>
                <th className="th">Ticket</th><th className="th">Customer</th><th className="th">Product</th><th className="th">Type / Source</th><th className="th">Status</th><th className="th">SLA</th><th className="th">Service center</th><th className="th">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.rows.map((t) => {
                const c = custMap[t.customerId]
                const a = assetMap[t.assetId]
                const p = lookup.product(a?.productId ?? '')
                return (
                  <tr key={t.id} className="cursor-pointer hover:bg-[#f8fafc]" onClick={() => navigate(`/app/tickets/${t.id}`)}>
                    <td className="td" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} /></td>
                    <td className="td"><p className="font-medium text-slate-900">{t.number}</p><div className="mt-0.5 flex gap-1"><PriorityBadge p={t.priority} /></div></td>
                    <td className="td"><div className="flex items-center gap-2.5"><Avatar name={c?.name ?? '?'} size={30} className="!ring-0" /><div className="min-w-0"><p className="truncate font-medium text-slate-900">{c?.name}</p><p className="text-xs text-slate-500">{c?.mobile} · {c?.pincode}</p></div></div></td>
                    <td className="td max-w-[220px]"><p className="truncate">{p?.name}</p><div className="mt-0.5"><WarrantyBadge s={t.warranty} /></div></td>
                    <td className="td"><p>{t.callType}</p><p className="text-xs text-slate-500">{t.source}</p></td>
                    <td className="td"><StatusBadge s={t.status} />{t.appointment && t.status === 'Scheduled' && <p className="mt-1 text-xs text-slate-500">{t.appointment.otpConfirmed ? '✓ OTP confirmed' : '⏳ OTP pending'}</p>}</td>
                    <td className="td"><SlaBadge due={t.slaDueAt} done={t.closedAt} /></td>
                    <td className="td"><p className="max-w-[160px] truncate">{scMap[t.scId]?.name}</p><p className="text-xs text-slate-500">{lookup.tech(t.technicianId)?.name ?? 'Unassigned'}</p></td>
                    <td className="td whitespace-nowrap"><p>{timeAgo(t.createdAt)}</p><p className="text-xs text-slate-500">{fmtDateTime(t.createdAt)}</p></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty text="No tickets match these filters" />}
        </div>
        <Pager {...paged} />
      </Card>
      )}

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title={`Bulk WhatsApp — ${selected.size} customers`} footer={<><button className="btn-secondary" onClick={() => setBulkOpen(false)}>Cancel</button><button className="btn-primary" onClick={() => { toast(`WhatsApp queued for ${selected.size} customers`); setSelected(new Set()); setBulkOpen(false) }}>Send</button></>}>
        <label className="label">Template message</label>
        <textarea className="input h-28" value={bulkMsg} onChange={(e) => setBulkMsg(e.target.value)} />
        <p className="mt-2 text-xs text-slate-500">Placeholders like <code>{'{ticket}'}</code> are filled per customer. Messages go through the WhatsApp Business API provider configured in Settings.</p>
        <div className="mt-3 flex flex-wrap gap-1">{[...selected].slice(0, 12).map((id) => <Badge key={id}>{all.find((t) => t.id === id)?.number}</Badge>)}{selected.size > 12 && <Badge>+{selected.size - 12}</Badge>}</div>
      </Modal>
    </div>
  )
}
