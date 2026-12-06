import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  ArrowLeft, CalendarClock, Paperclip, StickyNote, Phone, MapPin, Mail, Printer, Package, ShieldCheck, Bell, MessageSquare,
  Upload, KeyRound, CheckCircle2, Wrench, User as UserIcon,
} from 'lucide-react'
import { useStore, lookup, wctx, ALLOWED } from '../../store/store'
import { can } from '../../lib/access'
import { useScopedTickets } from '../../lib/scope'
import { technicians, partsForProduct } from '../../data/seed'
import { Badge, Card, Empty, Field, KV, Modal, POBadge, PriorityBadge, SlaBadge, StatusBadge, Tabs, WarrantyBadge } from '../../components/ui'
import { fmtDate, fmtDateTime, fmtINR, partWarranty, productWarranty, timeAgo } from '../../lib/utils'
import type { Attachment, Ticket, TicketStatus } from '../../data/types'

type Tab = 'overview' | 'timeline' | 'notes' | 'attachments' | 'history'
const SLOTS = ['09:00–12:00', '12:00–15:00', '15:00–18:00', '18:00–20:00']

export default function TicketDetail() {
  const { id } = useParams()
  const t = useStore((s) => s.tickets.find((x) => x.id === id))
  const [tab, setTab] = useState<Tab>('overview')
  const [action, setAction] = useState<TicketStatus | null>(null)
  const [apptOpen, setApptOpen] = useState(false)
  const [poOpen, setPoOpen] = useState(false)
  const [jobSheet, setJobSheet] = useState(false)
  const role = useStore((s) => s.role)
  const scoped = useScopedTickets()
  if (!t) return <Empty text="Ticket not found" />
  if (!scoped.some((x) => x.id === t.id)) return <Empty text={`${t.number} belongs to another ${role === 'Technician' ? 'technician' : role === 'Dealer' ? 'channel' : 'service center or branch'} and isn't visible to the ${role} role`} />
  const canMove = can(role, 'moveStatus')
  const next = canMove ? ALLOWED[t.status] : []

  return (
    <div>
      <Link to="/app/tickets" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> Tickets</Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{t.number}</h1>
            <StatusBadge s={t.status} />
            <PriorityBadge p={t.priority} />
            <SlaBadge due={t.slaDueAt} done={t.closedAt} />
            {t.closureCode && <Badge tone={t.closureCode === 'Happy' ? 'emerald' : 'rose'}>{t.closureCode} code</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {t.callType} · via {t.source} · created {fmtDateTime(t.createdAt)} · SLA due {fmtDateTime(t.slaDueAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => setJobSheet(true)}><Printer size={16} /> Job sheet</button>
          {!canMove && !['Closed', 'Cancelled'].includes(t.status) && <span className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-mist px-3 text-[13px] text-slate-500">View only for {role}</span>}
          {can(role, 'schedule') && ['Order Created', 'Scheduled', 'Customer Not Reachable', 'Door Locked'].includes(t.status) && <button className="btn-secondary" onClick={() => setApptOpen(true)}><CalendarClock size={16} /> {t.appointment ? 'Reschedule' : 'Schedule'} (OTP)</button>}
          {can(role, 'requestParts') && ['Repair In Progress', 'Standby Provided'].includes(t.status) && <button className="btn-secondary" onClick={() => setPoOpen(true)}><Package size={16} /> Request spare</button>}
        </div>
      </div>

      {next.length > 0 && (
        <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Move to</span>
          {next.filter((s) => s !== 'Scheduled' || t.status !== 'Scheduled').map((s) => (
            <button
              key={s}
              className={clsx('btn', s === 'Closed' || s === 'Job Done' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : s === 'Cancelled' ? 'border border-rose-200 bg-white text-rose-600 hover:bg-rose-50' : 'border border-slate-300 bg-white text-slate-700 hover:bg-[#f8fafc]')}
              onClick={() => (s === 'Scheduled' ? setApptOpen(true) : s === 'Parts Not Available' ? setPoOpen(true) : setAction(s))}
            >
              {s === 'Scheduled' ? 'Schedule (OTP)' : s}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'timeline', label: 'History', count: t.events.length },
              { id: 'notes', label: 'Notes', count: t.notes.length },
              { id: 'attachments', label: 'Attachments', count: t.attachments.length },
              { id: 'history', label: 'Customer tickets' },
            ]}
          />
          {tab === 'overview' && <Overview t={t} onPo={() => setPoOpen(true)} onAppt={() => setApptOpen(true)} />}
          {tab === 'timeline' && <Timeline t={t} />}
          {tab === 'notes' && <Notes t={t} />}
          {tab === 'attachments' && <Attachments t={t} />}
          {tab === 'history' && <CustomerTickets t={t} />}
        </div>
        <Sidebar t={t} />
      </div>

      {action && <StatusModal t={t} to={action} onClose={() => setAction(null)} />}
      {apptOpen && <AppointmentModal t={t} onClose={() => setApptOpen(false)} />}
      {poOpen && <SparePOModal t={t} onClose={() => setPoOpen(false)} />}
      {jobSheet && <JobSheet t={t} onClose={() => setJobSheet(false)} />}
    </div>
  )
}

function Overview({ t, onPo, onAppt }: { t: Ticket; onPo: () => void; onAppt: () => void }) {
  const allPos = useStore((s) => s.sparePOs)
  const role = useStore((s) => s.role)
  const pos = useMemo(() => allPos.filter((p) => p.ticketId === t.id), [allPos, t.id])
  return (
    <div className="space-y-4">
      <Card title="Problem reported">
        <p className="text-sm font-medium text-slate-800">{t.symptom}</p>
        {t.description && <p className="mt-1 text-sm text-slate-600">{t.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <WarrantyBadge s={t.warranty} />
          {t.estimate !== undefined && <Badge tone="amber">Estimate {fmtINR(t.estimate)}</Badge>}
          {t.cancelReason && <Badge tone="slate">Cancelled: {t.cancelReason}</Badge>}
        </div>
      </Card>

      <Card title="Appointment" actions={can(role, 'schedule') && !['Closed', 'Cancelled', 'Job Done'].includes(t.status) && <button className="text-xs font-medium text-brand-600 hover:underline" onClick={onAppt}>{t.appointment ? 'Reschedule' : 'Schedule'}</button>}>
        {t.appointment ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div><p className="label">Visit date</p><p className="text-sm font-medium">{fmtDate(t.appointment.date)} · {t.appointment.slot}</p></div>
            <div>
              <p className="label">Customer OTP</p>
              {t.appointment.otpConfirmed ? <Badge tone="emerald"><CheckCircle2 size={12} /> Confirmed {t.appointment.confirmedAt && timeAgo(t.appointment.confirmedAt)}</Badge> : <Badge tone="amber">Awaiting OTP</Badge>}
            </div>
            <div>
              <p className="label">Day-of-visit check</p>
              {t.appointment.dayOfVisitConfirmed ? <Badge tone={t.appointment.dayOfVisitConfirmed === 'Yes' ? 'emerald' : 'amber'}>{t.appointment.dayOfVisitConfirmed === 'Yes' ? 'Customer available' : t.appointment.dayOfVisitConfirmed}</Badge> : <span className="text-sm text-slate-400">Sent on visit day</span>}
            </div>
            {t.appointment.reschedules > 0 && <p className="text-xs text-slate-500 sm:col-span-3">Rescheduled {t.appointment.reschedules} time(s). Each reschedule requires fresh customer OTP.</p>}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Not scheduled yet. The ASC proposes a date and the customer confirms it with an OTP. This stops visit dates from being falsified.</p>
        )}
      </Card>

      <Card title="Spare parts" actions={can(role, 'requestParts') && ['Repair In Progress', 'Standby Provided'].includes(t.status) && <button className="text-xs font-medium text-brand-600 hover:underline" onClick={onPo}>+ Request spare</button>}>
        {pos.length === 0 ? (
          <p className="text-sm text-slate-500">No spare parts requested for this ticket.</p>
        ) : (
          <div className="space-y-4">
            {pos.map((po) => (
              <div key={po.id} className="rounded-lg border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{po.number}</span><POBadge s={po.status} /></div>
                  <span className="text-xs text-slate-500">Raised {fmtDateTime(po.createdAt)}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <tbody className="divide-y divide-slate-100">
                      {po.lines.map((l, i) => (
                        <tr key={i}><td className="td">{lookup.part(l.partId)?.name}<span className="ml-2 text-xs text-slate-400">{lookup.part(l.partId)?.code}</span></td><td className="td">×{l.qty}</td><td className="td"><Badge tone={l.warrantyStatus === 'In Warranty' ? 'emerald' : 'rose'}>{l.warrantyStatus}</Badge></td><td className="td text-right">{fmtINR(l.unitPrice * l.qty)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <POStepper po={po} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {t.standby && (
        <Card title="Standby product">
          <KV k="Product" v={t.standby.product} />
          <KV k="Standby serial" v={t.standby.serial} />
          <KV k="Given on" v={fmtDateTime(t.standby.givenAt)} />
        </Card>
      )}
    </div>
  )
}

export function POStepper({ po }: { po: ReturnType<typeof useStore.getState>['sparePOs'][number] }) {
  const steps = [
    { k: 'Raised', at: po.createdAt },
    { k: 'L1 Branch', at: po.approvals.find((a) => a.level === 'L1 Branch')?.at, rej: po.approvals.find((a) => a.level === 'L1 Branch')?.decision === 'Rejected' },
    { k: 'L2 Manager', at: po.approvals.find((a) => a.level === 'L2 Manager')?.at, rej: po.approvals.find((a) => a.level === 'L2 Manager')?.decision === 'Rejected' },
    { k: 'Dispatched', at: po.dispatch?.at },
    { k: 'GRN', at: po.grnAt },
    { k: 'Consumed', at: po.consumedAt },
  ]
  return (
    <div className="flex flex-wrap gap-y-2 px-3 py-3">
      {steps.map((s, i) => (
        <div key={s.k} className="flex min-w-[90px] flex-1 items-center">
          <div className="flex flex-col items-center text-center">
            <span className={clsx('flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold', s.rej ? 'bg-rose-500 text-white' : s.at ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500')}>{s.rej ? '✕' : s.at ? '✓' : i + 1}</span>
            <span className="mt-1 text-[11px] font-medium text-slate-600">{s.k}</span>
            <span className="text-[10px] text-slate-400">{s.at ? fmtDate(s.at) : ''}</span>
          </div>
          {i < steps.length - 1 && <div className={clsx('mx-1 mb-6 h-0.5 flex-1', steps[i + 1].at ? 'bg-emerald-400' : 'bg-slate-200')} />}
        </div>
      ))}
      {po.dispatch && <p className="w-full text-xs text-slate-500">Dispatched via {po.dispatch.courier} · docket {po.dispatch.docket} · {po.dispatch.sapInvoice}</p>}
    </div>
  )
}

const EV_ICON = { status: Wrench, note: StickyNote, notification: MessageSquare, appointment: CalendarClock, assignment: UserIcon, part: Package, system: Bell }
function Timeline({ t }: { t: Ticket }) {
  const events = [...t.events].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <Card>
      <ol className="relative space-y-4 border-l border-slate-200 pl-6">
        {events.map((e) => {
          const Icon = EV_ICON[e.kind]
          return (
            <li key={e.id} className="relative">
              <span className="absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full bg-white ring-1 ring-slate-200"><Icon size={12} className="text-slate-500" /></span>
              <p className="text-sm text-slate-800">{e.text}</p>
              <p className="text-xs text-slate-500">{e.by} · {fmtDateTime(e.at)}</p>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

function Notes({ t }: { t: Ticket }) {
  const addNote = useStore((s) => s.addNote)
  const role = useStore((s) => s.role)
  const [text, setText] = useState('')
  return (
    <Card>
      <div className={can(role, 'addNote') ? 'mb-4 flex gap-2' : 'hidden'}>
        <input className="input" placeholder="Add a note visible to every user who opens this ticket…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { addNote(t.id, text.trim()); setText('') } }} />
        <button className="btn-primary" disabled={!text.trim()} onClick={() => { addNote(t.id, text.trim()); setText('') }}>Add</button>
      </div>
      {t.notes.length === 0 ? <Empty text="No notes yet" /> : (
        <ul className="space-y-3">
          {[...t.notes].reverse().map((n) => (
            <li key={n.id} className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-100">
              <p className="text-sm text-slate-800">{n.text}</p>
              <p className="mt-1 text-xs text-slate-500">{n.by} · {fmtDateTime(n.at)}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Attachments({ t }: { t: Ticket }) {
  const add = useStore((s) => s.addAttachment)
  const [kind, setKind] = useState<Attachment['kind']>('Photo')
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value as Attachment['kind'])}>{(['Photo', 'Invoice', 'Warranty Card', 'Job Sheet', 'Escalation Form', 'Other'] as const).map((k) => <option key={k}>{k}</option>)}</select>
        <label className="btn-secondary cursor-pointer"><Upload size={16} /> Upload file<input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) add(t.id, f.name, kind) }} /></label>
      </div>
      {t.attachments.length === 0 ? <Empty text="No attachments" /> : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {t.attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <span className="rounded-lg bg-slate-100 p-2"><Paperclip size={16} className="text-slate-500" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.name}</p>
                <p className="text-xs text-slate-500">{a.kind} · {a.sizeKb} KB · {a.by} · {fmtDate(a.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function CustomerTickets({ t }: { t: Ticket }) {
  const tickets = useStore((s) => s.tickets)
  const assets = useStore((s) => s.assets)
  const list = tickets.filter((x) => x.customerId === t.customerId && x.id !== t.id)
  return (
    <Card pad={false}>
      {list.length === 0 ? <Empty text="No other tickets for this customer in the last 5 years" /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Ticket</th><th className="th">Product</th><th className="th">Type</th><th className="th">Status</th><th className="th">Created</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((x) => (
                <tr key={x.id} className="hover:bg-[#f8fafc]">
                  <td className="td"><Link className="font-medium text-brand-700 hover:underline" to={`/app/tickets/${x.id}`}>{x.number}</Link></td>
                  <td className="td">{lookup.product(assets.find((a) => a.id === x.assetId)?.productId ?? '')?.name}</td>
                  <td className="td">{x.callType}</td>
                  <td className="td"><StatusBadge s={x.status} /></td>
                  <td className="td">{fmtDate(x.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function Sidebar({ t }: { t: Ticket }) {
  const cust = useStore((s) => s.customers.find((c) => c.id === t.customerId))!
  const asset = useStore((s) => s.assets.find((a) => a.id === t.assetId))!
  const scs = useStore((s) => s.serviceCenters)
  const amc = useStore((s) => s.amcContracts)
  const amcPlans = useStore((s) => s.amcPlans)
  const ew = useStore((s) => s.ewContracts)
  const assign = useStore((s) => s.assignTechnician)
  const reassign = useStore((s) => s.reassignSC)
  const addReminder = useStore((s) => s.addReminder)
  const toast = useStore((s) => s.toast)
  const role = useStore((s) => s.role)
  const [showParts, setShowParts] = useState(false)
  const [remOpen, setRemOpen] = useState(false)
  const [remAt, setRemAt] = useState('')
  const [remText, setRemText] = useState('')
  const product = lookup.product(asset.productId)!
  const ctx = useMemo(() => wctx({ amcContracts: amc, amcPlans, ewContracts: ew }), [amc, amcPlans, ew])
  const w = productWarranty(asset, ctx)
  const sc = scs.find((s) => s.id === t.scId)!
  const techs = technicians.filter((x) => x.scId === t.scId && x.active)

  return (
    <div className="space-y-4">
      <Card title="Customer" actions={<Link to={`/app/customers/${cust.id}`} className="text-xs font-medium text-brand-600 hover:underline">Profile</Link>}>
        <p className="font-medium text-slate-900">{cust.name}</p>
        <div className="mt-2 space-y-1.5 text-sm text-slate-600">
          <p className="flex items-center gap-2"><Phone size={14} /> {cust.mobile}{cust.altMobile && <span className="text-slate-400">/ {cust.altMobile}</span>}</p>
          {cust.email && <p className="flex items-center gap-2"><Mail size={14} /> {cust.email}</p>}
          <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5 shrink-0" /> {cust.address}, {cust.city} – {cust.pincode}</p>
        </div>
        <div className="mt-3 flex gap-2">
          <button className="btn-secondary flex-1 py-1.5 text-xs" onClick={() => toast(`Calling ${cust.mobile} via cloud telephony…`, 'info')}><Phone size={14} /> Call</button>
          <button className="btn-secondary flex-1 py-1.5 text-xs" onClick={() => toast('WhatsApp status update sent')}><MessageSquare size={14} /> WhatsApp</button>
        </div>
      </Card>

      <Card title="Product & warranty">
        <p className="font-medium text-slate-900">{product.name}</p>
        <p className="text-xs text-slate-500">{product.code} · {lookup.category(product.categoryId)?.name}</p>
        <div className="mt-2 divide-y divide-slate-100">
          <KV k="Serial no." v={asset.serial ?? <Badge tone="amber">Capture at visit</Badge>} />
          <KV k="Purchased" v={fmtDate(asset.dop)} />
          <KV k="Dealer" v={asset.dealer} />
          <KV k="Status today" v={<WarrantyBadge s={w.status} />} />
          <KV k="Covered until" v={fmtDate(w.until)} />
          <KV k="At ticket creation" v={<WarrantyBadge s={t.warranty} />} />
        </div>
        <button className="mt-2 flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline" onClick={() => setShowParts(!showParts)}><ShieldCheck size={12} /> {showParts ? 'Hide' : 'Show'} part-level warranty</button>
        {showParts && (
          <ul className="mt-2 space-y-1.5">
            {partsForProduct(product.id).map((p) => {
              const pw = partWarranty(asset, p, ctx)
              return (
                <li key={p.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-700" title={pw.basis}>{p.name.replace(/ \(.*\)$/, '')}</span>
                  <Badge tone={pw.covered ? 'emerald' : 'rose'}>{pw.covered ? `till ${fmtDate(pw.until)}` : 'Out'}</Badge>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card title="Assignment">
        <Field label="Service center (auto-routed by pincode × product)">
          <select className="input" value={t.scId} disabled={!can(role, 'reassignCenter')} onChange={(e) => { reassign(t.id, e.target.value); toast('Ticket re-assigned') }}>
            {scs.filter((s) => s.branchCode === sc.branchCode).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <div className="mt-3">
          <Field label="Technician">
            <select className="input" value={t.technicianId ?? ''} disabled={!can(role, 'assignTechnician')} onChange={(e) => { assign(t.id, e.target.value); toast('Technician assigned') }}>
              <option value="">Unassigned</option>
              {techs.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.type})</option>)}
            </select>
          </Field>
        </div>
        <p className="mt-2 text-xs text-slate-500">ASC contact: {sc.owner} · {sc.phone}</p>
      </Card>

      <Card title="Reminders" actions={can(role, 'remind') && <button className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setRemOpen(true)}>+ Add</button>}>
        {t.reminders.length === 0 ? <p className="text-sm text-slate-500">No reminders</p> : t.reminders.map((r) => (
          <div key={r.id} className="flex items-start gap-2 text-sm"><Bell size={14} className="mt-0.5 text-amber-500" /><div><p>{r.text}</p><p className="text-xs text-slate-500">{fmtDateTime(r.at)}</p></div></div>
        ))}
      </Card>

      {!['Closed', 'Cancelled'].includes(t.status) && (
        <Card title={<span className="flex items-center gap-1.5"><KeyRound size={14} /> Closure codes (demo only)</span>}>
          <p className="text-xs text-slate-500">In production these are only sent to the customer by SMS. The technician cannot tell which code means happy.</p>
          <div className="mt-2 flex gap-2"><Badge tone="emerald">Happy {t.happyCode}</Badge><Badge tone="rose">Unhappy {t.unhappyCode}</Badge></div>
        </Card>
      )}

      <Modal open={remOpen} onClose={() => setRemOpen(false)} title="Add reminder" footer={<><button className="btn-secondary" onClick={() => setRemOpen(false)}>Cancel</button><button className="btn-primary" disabled={!remAt || !remText} onClick={() => { addReminder(t.id, new Date(remAt).toISOString(), remText); setRemOpen(false); toast('Reminder set — ASC will be notified') }}>Save</button></>}>
        <div className="space-y-3">
          <Field label="When"><input type="datetime-local" className="input" value={remAt} onChange={(e) => setRemAt(e.target.value)} /></Field>
          <Field label="Reminder"><input className="input" placeholder="e.g. Customer available only on Saturday" value={remText} onChange={(e) => setRemText(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  )
}

function StatusModal({ t, to, onClose }: { t: Ticket; to: TicketStatus; onClose: () => void }) {
  const change = useStore((s) => s.changeStatus)
  const toast = useStore((s) => s.toast)
  const addAttachment = useStore((s) => s.addAttachment)
  const asset = useStore((s) => s.assets.find((a) => a.id === t.assetId))!
  const [remark, setRemark] = useState('')
  const [estimate, setEstimate] = useState('')
  const [code, setCode] = useState('')
  const [serial, setSerial] = useState('')
  const [standby, setStandby] = useState('')
  const [photo, setPhoto] = useState(false)
  const [reason, setReason] = useState('Duplicate ticket')
  const [error, setError] = useState('')

  const submit = () => {
    if (to === 'Door Locked' && !photo) return setError('Photo of locked door is mandatory')
    if (to === 'Estimate Not Approved' && !estimate) return setError('Estimate amount is required')
    if (to === 'Standby Provided' && !standby) return setError('Standby serial is required')
    if (to === 'Door Locked') addAttachment(t.id, 'door_locked_photo.jpg', 'Photo')
    const err = change(t.id, to, {
      remark: remark || undefined,
      estimate: estimate ? Number(estimate) : undefined,
      closureCode: code || undefined,
      serial: serial || undefined,
      cancelReason: to === 'Cancelled' ? reason : undefined,
      standby: to === 'Standby Provided' ? { product: `${lookup.product(asset.productId)?.name} (standby)`, serial: standby, givenAt: new Date().toISOString() } : undefined,
    })
    if (err) return setError(err)
    toast(`Status changed to ${to}`)
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={`Move to "${to}"`} footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit}>Confirm</button></>}>
      <div className="space-y-3">
        {to === 'Job Done' && !asset.serial && <Field label="Serial number (mandatory — not captured at registration)"><input className="input" value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Scan or type serial" /></Field>}
        {to === 'Job Done' && <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">The customer will get the happy and unhappy closure codes by SMS. You need one of them to close the ticket.</p>}
        {to === 'Closed' && <Field label="Closure code from customer"><input className="input text-lg tracking-widest" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="____" /></Field>}
        {to === 'Estimate Not Approved' && <Field label="Estimate amount (₹)"><input type="number" className="input" value={estimate} onChange={(e) => setEstimate(e.target.value)} /></Field>}
        {to === 'Standby Provided' && <Field label="Standby unit serial"><input className="input" value={standby} onChange={(e) => setStandby(e.target.value)} /></Field>}
        {to === 'Door Locked' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} /> Photo of locked door captured (GPS-tagged)</label>}
        {to === 'Customer Not Reachable' && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">An SMS and WhatsApp with the service center's number will be sent to the customer automatically.</p>}
        {to === 'Cancelled' && <Field label="Cancellation reason"><select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{['Duplicate ticket', 'Customer resolved issue', 'Wrong product selected', 'Customer not interested', 'Out of service area'].map((r) => <option key={r}>{r}</option>)}</select></Field>}
        <Field label="Remarks"><textarea className="input h-20" value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
        {error && <p className="rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
      </div>
    </Modal>
  )
}

function AppointmentModal({ t, onClose }: { t: Ticket; onClose: () => void }) {
  const propose = useStore((s) => s.proposeAppointment)
  const confirm = useStore((s) => s.confirmAppointmentOtp)
  const toast = useStore((s) => s.toast)
  const cust = useStore((s) => s.customers.find((c) => c.id === t.customerId))!
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  const [date, setDate] = useState(tomorrow)
  const [slot, setSlot] = useState(SLOTS[0])
  const [otp, setOtp] = useState<string | null>(null)
  const [entered, setEntered] = useState('')
  const [error, setError] = useState('')
  return (
    <Modal open onClose={onClose} title="OTP-confirmed appointment">
      {!otp ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Visit date"><input type="date" min={new Date().toISOString().slice(0, 10)} className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Time slot"><select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>{SLOTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          </div>
          <p className="text-xs text-slate-500">An OTP is sent to <b>{cust.mobile}</b> with this date. The appointment is only confirmed when the customer shares the OTP, which means they agreed to the date.</p>
          <div className="flex justify-end"><button className="btn-primary" onClick={() => { setOtp(propose(t.id, new Date(date + 'T10:00:00').toISOString(), slot)); }}>Send OTP to customer</button></div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-900 p-4 text-sm text-slate-100">
            <p className="text-[11px] uppercase tracking-wide text-slate-400">SMS to {cust.mobile} (simulated)</p>
            <p className="mt-1">Throughline: Technician visit for {t.number} proposed on {new Date(date).toDateString()} {slot}. Share OTP <b className="text-brand-300">{otp}</b> with the service center ONLY if you agree.</p>
          </div>
          <Field label="Enter OTP shared by customer"><input className="input text-lg tracking-[0.4em]" maxLength={6} value={entered} onChange={(e) => setEntered(e.target.value.replace(/\D/g, ''))} /></Field>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={onClose}>Confirm later</button>
            <button className="btn-primary" onClick={() => { if (entered !== otp) return setError('OTP does not match'); confirm(t.id); toast('Appointment confirmed by customer OTP'); onClose() }}>Verify & confirm</button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function SparePOModal({ t, onClose }: { t: Ticket; onClose: () => void }) {
  const asset = useStore((s) => s.assets.find((a) => a.id === t.assetId))!
  const inventory = useStore((s) => s.inventory)
  const amc = useStore((s) => s.amcContracts)
  const amcPlans = useStore((s) => s.amcPlans)
  const ew = useStore((s) => s.ewContracts)
  const createPO = useStore((s) => s.createPO)
  const toast = useStore((s) => s.toast)
  const ctx = useMemo(() => wctx({ amcContracts: amc, amcPlans, ewContracts: ew }), [amc, amcPlans, ew])
  const parts = partsForProduct(asset.productId)
  const [sel, setSel] = useState<Record<string, number>>({})
  const [docs, setDocs] = useState({ invoice: true, warranty: false, defective: false })
  const chosen = Object.entries(sel).filter(([, q]) => q > 0)
  const submit = () => {
    const lines = chosen.map(([partId, qty]) => {
      const p = lookup.part(partId)!
      return { partId, qty, warrantyStatus: partWarranty(asset, p, ctx).covered ? ('In Warranty' as const) : ('Out of Warranty' as const), unitPrice: p.ascPrice }
    })
    const r = createPO(t.id, lines)
    toast(r.po ? `PO ${r.po.number} raised${r.fromStock.length ? ` · ${r.fromStock.length} part(s) from stock` : ''} — pending L1 approval` : 'All parts available in your stock — reserved, no PO needed')
    onClose()
  }
  return (
    <Modal open onClose={onClose} wide title="Request spare parts" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!chosen.length || !docs.defective} onClick={submit}>Check stock & raise PO</button></>}>
      <p className="mb-3 text-sm text-slate-500">Parts from the BOM of <b>{lookup.product(asset.productId)?.name}</b>. In-hand stock is used first. A PO is only created for the shortfall.</p>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Part</th><th className="th">Part warranty</th><th className="th text-right">In-hand</th><th className="th text-right">ASC price</th><th className="th w-24">Qty</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {parts.map((p) => {
              const pw = partWarranty(asset, p, ctx)
              const stock = inventory.find((i) => i.scId === t.scId && i.partId === p.id)
              const avail = stock ? stock.qty - stock.reserved : 0
              return (
                <tr key={p.id}>
                  <td className="td"><p className="font-medium">{p.name}</p><p className="text-xs text-slate-400">{p.code}</p></td>
                  <td className="td"><Badge tone={pw.covered ? 'emerald' : 'rose'}>{pw.covered ? 'Covered' : 'Chargeable'}</Badge><p className="mt-0.5 text-[11px] text-slate-400">{pw.basis}</p></td>
                  <td className="td text-right">{avail > 0 ? <Badge tone="emerald">{avail}</Badge> : <Badge tone="slate">0</Badge>}</td>
                  <td className="td text-right">{fmtINR(p.ascPrice)}</td>
                  <td className="td"><input type="number" min={0} max={5} className="input py-1" value={sel[p.id] ?? 0} onChange={(e) => setSel({ ...sel, [p.id]: Number(e.target.value) })} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 rounded-lg border border-slate-200 p-3">
        <p className="label">Mandatory evidence</p>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={docs.invoice} onChange={(e) => setDocs({ ...docs, invoice: e.target.checked })} /> Invoice</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={docs.warranty} onChange={(e) => setDocs({ ...docs, warranty: e.target.checked })} /> Warranty card</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={docs.defective} onChange={(e) => setDocs({ ...docs, defective: e.target.checked })} /> Defective part image *</label>
        </div>
      </div>
    </Modal>
  )
}

function JobSheet({ t, onClose }: { t: Ticket; onClose: () => void }) {
  const cust = useStore((s) => s.customers.find((c) => c.id === t.customerId))!
  const asset = useStore((s) => s.assets.find((a) => a.id === t.assetId))!
  const sc = useStore((s) => s.serviceCenters.find((x) => x.id === t.scId))!
  const p = lookup.product(asset.productId)!
  return (
    <Modal open onClose={onClose} wide title="Job sheet" footer={<><button className="btn-secondary" onClick={onClose}>Close</button><button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Print</button></>}>
      <div id="jobsheet" className="space-y-4 text-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2"><img src="/icon.svg" className="h-8 w-8" alt="" /><div><p className="font-semibold">Throughline Service Job Sheet</p><p className="text-xs text-slate-500">{sc.name} · {sc.code} · {sc.phone}</p></div></div>
          <div className="text-right"><p className="font-mono font-semibold">{t.number}</p><p className="text-xs text-slate-500">{fmtDateTime(t.createdAt)}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div><p className="label">Customer</p><p className="font-medium">{cust.name}</p><p>{cust.mobile}</p><p className="text-slate-600">{cust.address}, {cust.city} – {cust.pincode}</p></div>
          <div><p className="label">Product</p><p className="font-medium">{p.name}</p><p>Model / FG: {p.code}</p><p>Serial: {asset.serial ?? '________________'}</p><p>DOP: {fmtDate(asset.dop)} · {t.warranty}</p></div>
        </div>
        <div><p className="label">Call type / complaint</p><p>{t.callType} — {t.symptom}</p><p className="text-slate-600">{t.description}</p></div>
        <div className="grid grid-cols-2 gap-6">
          <div className="h-20 rounded border border-dashed p-2 text-xs text-slate-400">Work done / observations</div>
          <div className="h-20 rounded border border-dashed p-2 text-xs text-slate-400">Parts replaced</div>
        </div>
        <div className="grid grid-cols-3 gap-6 pt-6 text-xs text-slate-500">
          <div className="border-t pt-1">Technician: {lookup.tech(t.technicianId)?.name ?? ''}</div>
          <div className="border-t pt-1">Customer signature</div>
          <div className="border-t pt-1">Date & time</div>
        </div>
      </div>
    </Modal>
  )
}
