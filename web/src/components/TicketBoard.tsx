import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { GripVertical, Maximize2, Plus } from 'lucide-react'
import { ALLOWED, lookup, useStore } from '../store/store'
import { hoursLeft } from '../lib/utils'
import { can } from '../lib/access'
import type { Ticket, TicketStatus } from '../data/types'
import { PriorityBadge, SlaBadge, STATUS_TONE, WarrantyBadge, Badge } from './ui'
import { Avatar } from './visual'

const COLUMNS: TicketStatus[] = ['Order Created', 'Scheduled', 'Repair In Progress', 'Parts Not Available', 'Customer Not Reachable', 'Door Locked', 'OTP Denied', 'Estimate Not Approved', 'Standby Provided', 'Job Done', 'Closed']
/** Moves that need extra input (a date + OTP, a closure code, a serial) finish on the ticket page. */
const NEEDS_DETAIL: TicketStatus[] = ['Scheduled', 'Closed', 'Cancelled']

export default function TicketBoard({ tickets, compact = false, hideEmpty = false }: { tickets: Ticket[]; compact?: boolean; hideEmpty?: boolean }) {
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const changeStatus = useStore((s) => s.changeStatus)
  const toast = useStore((s) => s.toast)
  const canMove = can(useStore((s) => s.role), 'moveStatus')
  const navigate = useNavigate()
  const [drag, setDrag] = useState<Ticket | null>(null)
  const [over, setOver] = useState<TicketStatus | null>(null)
  const [limit, setLimit] = useState<Record<string, number>>({})

  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers])
  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets])
  const cols = useMemo(() => {
    const by: Record<string, Ticket[]> = {}
    for (const t of tickets) (by[t.status] ??= []).push(t)
    for (const k in by) by[k].sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt))
    return COLUMNS.filter((s) => !compact || s !== 'Closed').map((s) => ({ status: s, list: by[s] ?? [] })).filter((c) => !hideEmpty || c.list.length)
  }, [tickets, hideEmpty, compact])

  const canDrop = (to: TicketStatus) => !!drag && drag.status !== to && ALLOWED[drag.status].includes(to)

  const drop = (to: TicketStatus) => {
    const t = drag
    setDrag(null); setOver(null)
    if (!t || t.status === to) return
    if (!ALLOWED[t.status].includes(to)) { toast(`${t.number} can't move from ${t.status} to ${to}`, 'error'); return }
    const asset = assetMap[t.assetId]
    if (NEEDS_DETAIL.includes(to) || (to === 'Job Done' && !asset?.serial)) {
      toast(to === 'Scheduled' ? 'Pick a date and send the OTP on the ticket' : to === 'Closed' ? 'Enter the customer’s closure code on the ticket' : 'Add the serial number on the ticket first', 'info')
      navigate(`/app/tickets/${t.id}`)
      return
    }
    const err = changeStatus(t.id, to, { remark: 'Moved on the board' })
    if (err) toast(err, 'error')
    else toast(`${t.number} moved to ${to}`)
  }

  return (
    <div className={clsx('flex gap-3 overflow-x-auto pb-2', !compact && 'h-[calc(100vh-290px)] min-h-[460px]')}>
      {cols.map(({ status, list }) => {
        const shown = list.slice(0, compact ? 3 : limit[status] ?? 20)
        const ok = canDrop(status)
        return (
          <section
            key={status}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(status) } }}
            onDragLeave={() => setOver((o) => (o === status ? null : o))}
            onDrop={(e) => { e.preventDefault(); drop(status) }}
            className={clsx(
              'flex shrink-0 flex-col rounded-2xl border bg-[#f7f8fb] transition',
              compact ? 'w-[264px]' : 'w-[296px]',
              drag && !ok && drag.status !== status && 'opacity-45',
              ok && over === status ? 'border-brand-400 bg-brand-50/70 ring-4 ring-brand-100' : ok ? 'border-dashed border-brand-300' : 'border-[#eceff4]',
            )}
          >
            <header className="flex items-center gap-2 px-3 pb-2 pt-3">
              <Badge tone={STATUS_TONE[status]} className="!rounded-full !px-2.5">{status}</Badge>
              <span className="text-[13px] tabular-nums text-slate-500">{list.length}</span>
              {!compact && (
                <span className="ml-auto flex items-center gap-0.5 text-slate-400">
                  {status === 'Order Created' && <button onClick={() => navigate('/app/tickets/new')} className="rounded-md p-1 hover:bg-white hover:text-slate-700" aria-label="Register ticket"><Plus size={15} /></button>}
                  <button onClick={() => navigate(`/app/tickets?status=${encodeURIComponent(status)}`)} className="rounded-md p-1 hover:bg-white hover:text-slate-700" aria-label={`Open ${status} as a list`}><Maximize2 size={14} /></button>
                </span>
              )}
            </header>
            <div className={clsx('flex flex-col gap-2 px-2 pb-2', !compact && 'min-h-0 flex-1 overflow-y-auto')}>
              {shown.map((t) => {
                const c = custMap[t.customerId]
                const a = assetMap[t.assetId]
                const p = lookup.product(a?.productId ?? '')
                const late = t.status !== 'Closed' && hoursLeft(t.slaDueAt) < 0
                return (
                  <article
                    key={t.id}
                    draggable={canMove && t.status !== 'Closed'}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDrag(t) }}
                    onDragEnd={() => { setDrag(null); setOver(null) }}
                    onClick={() => navigate(`/app/tickets/${t.id}`)}
                    className={clsx(
                      'group cursor-pointer rounded-xl border bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(30,60,130,0.4)]',
                      drag?.id === t.id ? 'border-brand-300 opacity-60' : 'border-[#eceff4]',
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <GripVertical size={14} className="-ml-1 shrink-0 text-slate-300 group-hover:text-slate-400" />
                      <span className="truncate text-[13.5px] font-medium text-slate-900">{t.number}</span>
                      {late && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" title="SLA breached" />}
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <Avatar name={c?.name ?? '?'} size={22} className="!ring-0" />
                      <span className="truncate text-[13.5px] text-slate-700">{c?.name}</span>
                    </div>
                    {!compact && (
                      <dl className="mt-2.5 grid gap-1.5 text-[12.5px]">
                        <div><dt className="text-slate-400">Product</dt><dd className="truncate text-slate-700">{p?.name}</dd></div>
                        <div><dt className="text-slate-400">Type</dt><dd className="text-slate-700">{t.callType} · {t.source}</dd></div>
                      </dl>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <SlaBadge due={t.slaDueAt} done={t.closedAt} />
                      {!compact && <WarrantyBadge s={t.warranty} />}
                      {!compact && t.priority !== 'Normal' && <PriorityBadge p={t.priority} />}
                    </div>
                  </article>
                )
              })}
              {list.length > shown.length && (
                compact
                  ? <button onClick={() => navigate(`/app/tickets?view=board`)} className="rounded-lg py-1.5 text-[12.5px] text-slate-500 hover:bg-white hover:text-slate-800">+{list.length - shown.length} more</button>
                  : <button onClick={() => setLimit({ ...limit, [status]: (limit[status] ?? 20) + 20 })} className="rounded-lg py-2 text-[13px] text-slate-500 hover:bg-white hover:text-slate-800">Show {Math.min(20, list.length - shown.length)} more</button>
              )}
              {list.length === 0 && <p className={clsx('rounded-xl border border-dashed border-[#e3e7ee] text-center text-[12.5px] text-slate-400', compact ? 'py-4' : 'py-8')}>{ok ? 'Drop here' : 'No tickets'}</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}
