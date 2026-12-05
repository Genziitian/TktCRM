import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X, Truck, PackageCheck, Download, ChevronDown, ChevronRight } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { useScope } from '../../lib/scope'
import { Badge, Card, Empty, Field, Modal, PageHeader, Pager, POBadge, StatCard, Tabs, usePaged } from '../../components/ui'
import { downloadCsv, fmtDateTime, fmtINR, timeAgo } from '../../lib/utils'
import { POStepper } from './TicketDetail'
import type { POStatus, SparePO } from '../../data/types'

type Tab = POStatus | 'All'
const TABS: Tab[] = ['Pending L1', 'Pending L2', 'Approved', 'Dispatched', 'GRN Done', 'Consumed', 'Rejected', 'All']

export function Spares() {
  const all = useStore((s) => s.sparePOs)
  const tickets = useStore((s) => s.tickets)
  const scs = useStore((s) => s.serviceCenters)
  const role = useStore((s) => s.role)
  const approve = useStore((s) => s.approvePO)
  const grn = useStore((s) => s.grnPO)
  const toast = useStore((s) => s.toast)
  const scope = useScope()
  const defaultTab: Tab = role === 'Warehouse' ? 'Approved' : role === 'Manager' ? 'Pending L2' : role === 'Service Center' ? 'Dispatched' : 'Pending L1'
  const [tab, setTab] = useState<Tab>(defaultTab)
  const [open, setOpen] = useState<string | null>(null)
  const [dispatchPo, setDispatchPo] = useState<SparePO | null>(null)
  const [reject, setReject] = useState<SparePO | null>(null)
  const [remark, setRemark] = useState('')
  const pos = useMemo(() => all.filter((p) => (!scope.scId || p.scId === scope.scId) && (!scope.branch || p.number.includes(`-${scope.branch}-`))), [all, scope])
  const rows = useMemo(() => pos.filter((p) => tab === 'All' || p.status === tab).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [pos, tab])
  const paged = usePaged(rows, 15)
  const tMap = useMemo(() => Object.fromEntries(tickets.map((t) => [t.id, t])), [tickets])
  const scMap = useMemo(() => Object.fromEntries(scs.map((s) => [s.id, s])), [scs])
  const value = (p: SparePO) => p.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const can = {
    l1: ['Admin', 'Branch'].includes(role),
    l2: ['Admin', 'Manager'].includes(role),
    dispatch: ['Admin', 'Warehouse'].includes(role),
    grn: ['Admin', 'Service Center'].includes(role),
  }
  const sapExport = () => {
    const approved = pos.filter((p) => p.status === 'Approved')
    downloadCsv('po_export_for_sap.csv', approved.flatMap((p) => p.lines.map((l) => ({ PO: p.number, ASC: scMap[p.scId]?.code, Material: lookup.part(l.partId)?.code, Description: lookup.part(l.partId)?.name, Qty: l.qty, Warranty: l.warrantyStatus === 'In Warranty' ? 'FOC' : 'CHARGEABLE', Price: l.unitPrice }))))
    toast(`${approved.length} approved POs exported in SAP upload format`)
  }

  return (
    <div>
      <PageHeader title="Spare part orders" subtitle="Check in-hand stock → PO → L1 Branch → L2 Manager → warehouse dispatch → GRN at ASC → used at customer" actions={<button className="btn-secondary" onClick={sapExport}><Download size={16} /> Export approved for SAP</button>} />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Awaiting L1" value={pos.filter((p) => p.status === 'Pending L1').length} tone="amber" />
        <StatCard label="Awaiting L2" value={pos.filter((p) => p.status === 'Pending L2').length} tone="orange" />
        <StatCard label="To dispatch" value={pos.filter((p) => p.status === 'Approved').length} tone="blue" />
        <StatCard label="In transit" value={pos.filter((p) => p.status === 'Dispatched').length} hint={fmtINR(pos.filter((p) => p.status === 'Dispatched').reduce((s, p) => s + value(p), 0)) + ' value'} tone="indigo" />
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={TABS.map((t) => ({ id: t, label: t, count: t === 'All' ? pos.length : pos.filter((p) => p.status === t).length }))} />
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th w-8"></th><th className="th">PO</th><th className="th">Ticket</th><th className="th">Service center</th><th className="th">Parts</th><th className="th text-right">Value</th><th className="th">Status</th><th className="th">Raised</th><th className="th text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {paged.rows.map((p) => {
                const t = tMap[p.ticketId]
                const isOpen = open === p.id
                return (
                  <Fragment key={p.id}>
                    <tr className="hover:bg-[#f8fafc]">
                      <td className="td"><button onClick={() => setOpen(isOpen ? null : p.id)} aria-label="Expand">{isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button></td>
                      <td className="td font-medium">{p.number}</td>
                      <td className="td">{t && <Link to={`/app/tickets/${t.id}`} className="text-brand-700 hover:underline">{t.number}</Link>}</td>
                      <td className="td">{scMap[p.scId]?.name}</td>
                      <td className="td max-w-[240px]"><p className="truncate">{p.lines.map((l) => lookup.part(l.partId)?.name.replace(/ \(.*\)$/, '')).join(', ')}</p><div className="mt-0.5 flex gap-1">{[...new Set(p.lines.map((l) => l.warrantyStatus))].map((w) => <Badge key={w} tone={w === 'In Warranty' ? 'emerald' : 'rose'}>{w}</Badge>)}</div></td>
                      <td className="td text-right">{fmtINR(value(p))}</td>
                      <td className="td"><POBadge s={p.status} /></td>
                      <td className="td whitespace-nowrap">{timeAgo(p.createdAt)}</td>
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          {p.status === 'Pending L1' && can.l1 && <><button className="btn-primary py-1 text-xs" onClick={() => { approve(p.id, 'L1 Branch', true); toast(`${p.number} approved at L1`) }}><Check size={14} /> L1</button><button className="btn-secondary py-1 text-xs" onClick={() => setReject(p)}><X size={14} /></button></>}
                          {p.status === 'Pending L2' && can.l2 && <><button className="btn-primary py-1 text-xs" onClick={() => { approve(p.id, 'L2 Manager', true); toast(`${p.number} approved — sent to warehouse`) }}><Check size={14} /> L2</button><button className="btn-secondary py-1 text-xs" onClick={() => setReject(p)}><X size={14} /></button></>}
                          {p.status === 'Approved' && can.dispatch && <button className="btn-primary py-1 text-xs" onClick={() => setDispatchPo(p)}><Truck size={14} /> Dispatch</button>}
                          {p.status === 'Dispatched' && can.grn && <button className="btn-primary py-1 text-xs" onClick={() => { grn(p.id); toast(`GRN done — stock added to ${scMap[p.scId]?.name}`) }}><PackageCheck size={14} /> GRN</button>}
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/50">
                        <td colSpan={9} className="px-6 py-3">
                          <div className="grid gap-4 lg:grid-cols-2">
                            <table className="w-full rounded-lg bg-white ring-1 ring-slate-200">
                              <tbody className="divide-y divide-slate-100">{p.lines.map((l, i) => <tr key={i}><td className="td">{lookup.part(l.partId)?.code}</td><td className="td">{lookup.part(l.partId)?.name}</td><td className="td">×{l.qty}</td><td className="td text-right">{fmtINR(l.unitPrice)}</td></tr>)}</tbody>
                            </table>
                            <div className="rounded-lg bg-white ring-1 ring-slate-200">
                              <POStepper po={p} />
                              {p.approvals.map((a, i) => <p key={i} className="px-3 pb-1 text-xs text-slate-500">{a.level}: {a.decision} by {a.by} · {fmtDateTime(a.at)}{a.remark && ` — ${a.remark}`}</p>)}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty text="No purchase orders in this stage" />}
        </div>
        <Pager {...paged} />
      </Card>
      {dispatchPo && <DispatchModal po={dispatchPo} onClose={() => setDispatchPo(null)} />}
      <Modal open={!!reject} onClose={() => setReject(null)} title={`Reject ${reject?.number}`} footer={<><button className="btn-secondary" onClick={() => setReject(null)}>Cancel</button><button className="btn-danger" disabled={!remark} onClick={() => { approve(reject!.id, reject!.status === 'Pending L1' ? 'L1 Branch' : 'L2 Manager', false, remark); toast(`${reject!.number} rejected`, 'info'); setReject(null); setRemark('') }}>Reject</button></>}>
        <Field label="Reason"><textarea className="input h-24" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="e.g. Part not covered, raise chargeable estimate" /></Field>
      </Modal>
    </div>
  )
}

function DispatchModal({ po, onClose }: { po: SparePO; onClose: () => void }) {
  const dispatch = useStore((s) => s.dispatchPO)
  const toast = useStore((s) => s.toast)
  const [courier, setCourier] = useState('Blue Dart')
  const [docket, setDocket] = useState('')
  return (
    <Modal open onClose={onClose} title={`Dispatch ${po.number}`} footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!docket} onClick={() => { dispatch(po.id, courier, docket); toast(`${po.number} dispatched`); onClose() }}>Mark dispatched</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Courier"><select className="input" value={courier} onChange={(e) => setCourier(e.target.value)}>{['Blue Dart', 'DTDC', 'Delhivery', 'Own vehicle'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Docket / AWB no."><input className="input" value={docket} onChange={(e) => setDocket(e.target.value)} /></Field>
      </div>
      <p className="mt-3 text-xs text-slate-500">You can also update dispatches in bulk by importing the SAP dispatch dump on the Excel & SAP Bridge page.</p>
    </Modal>
  )
}

export function Inventory() {
  const inventory = useStore((s) => s.inventory)
  const ledger = useStore((s) => s.ledger)
  const scs = useStore((s) => s.serviceCenters)
  const adjust = useStore((s) => s.adjustStock)
  const toast = useStore((s) => s.toast)
  const scope = useScope()
  const [scId, setScId] = useState(scope.scId ?? scs[0].id)
  const [tab, setTab] = useState<'stock' | 'ledger'>('stock')
  const [q, setQ] = useState('')
  const [adj, setAdj] = useState<{ partId: string; delta: number } | null>(null)
  const items = inventory.filter((i) => i.scId === scId).filter((i) => !q || lookup.part(i.partId)?.name.toLowerCase().includes(q.toLowerCase()) || lookup.part(i.partId)?.code.toLowerCase().includes(q.toLowerCase()))
  const led = ledger.filter((l) => l.scId === scId)
  const pi = usePaged(items, 20)
  const pl = usePaged(led, 20)
  const paged = tab === 'stock' ? pi : pl
  const totalValue = items.reduce((s, i) => s + i.qty * (lookup.part(i.partId)?.ascPrice ?? 0), 0)
  return (
    <div>
      <PageHeader title="ASC inventory" subtitle="Stock = sum of ledger entries (opening + GRN − consumption ± adjustments)" actions={!scope.scId && <select className="input w-auto" value={scId} onChange={(e) => setScId(e.target.value)}>{scs.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.city}</option>)}</select>} />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="SKUs stocked" value={items.filter((i) => i.qty > 0).length} />
        <StatCard label="Units on hand" value={items.reduce((s, i) => s + i.qty, 0)} tone="blue" />
        <StatCard label="Reserved for tickets" value={items.reduce((s, i) => s + i.reserved, 0)} tone="amber" />
        <StatCard label="Stock value (ASC price)" value={fmtINR(totalValue)} tone="emerald" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'stock', label: 'Stock on hand', count: items.length }, { id: 'ledger', label: 'Movement ledger', count: led.length }]} />
      <Card pad={false}>
        {tab === 'stock' && <div className="border-b border-slate-200 p-3"><input className="input max-w-xs" placeholder="Search part…" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        <div className="overflow-x-auto">
          {tab === 'stock' ? (
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Part code</th><th className="th">Description</th><th className="th">Part warranty</th><th className="th text-right">On hand</th><th className="th text-right">Reserved</th><th className="th text-right">Available</th><th className="th text-right">Value</th><th className="th"></th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pi.rows.map((i) => {
                  const p = lookup.part(i.partId)!
                  return (
                    <tr key={i.partId} className="hover:bg-[#f8fafc]">
                      <td className="td font-mono text-xs">{p.code}</td>
                      <td className="td">{p.name}</td>
                      <td className="td">{p.warrantyMonths ? `${p.warrantyMonths} months` : <Badge>None</Badge>}</td>
                      <td className="td text-right">{i.qty}</td>
                      <td className="td text-right">{i.reserved || '—'}</td>
                      <td className="td text-right">{i.qty - i.reserved <= 0 ? <Badge tone="rose">0</Badge> : i.qty - i.reserved}</td>
                      <td className="td text-right">{fmtINR(i.qty * p.ascPrice)}</td>
                      <td className="td text-right"><button className="text-xs text-brand-600 hover:underline" onClick={() => setAdj({ partId: i.partId, delta: 1 })}>Adjust</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Date</th><th className="th">Part</th><th className="th">Reason</th><th className="th">Reference</th><th className="th text-right">Qty</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pl.rows.map((l) => (
                  <tr key={l.id}><td className="td">{fmtDateTime(l.at)}</td><td className="td">{lookup.part(l.partId)?.name}</td><td className="td"><Badge tone={l.reason === 'GRN' ? 'emerald' : l.reason === 'Consumption' ? 'violet' : 'slate'}>{l.reason}</Badge></td><td className="td">{l.ref ?? '—'}</td><td className={`td text-right font-medium ${l.delta < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{l.delta > 0 ? '+' : ''}{l.delta}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {paged.total === 0 && <Empty />}
        </div>
        {tab === 'stock' ? <Pager {...pi} /> : <Pager {...pl} />}
      </Card>
      <Modal open={!!adj} onClose={() => setAdj(null)} title="Stock adjustment" footer={<><button className="btn-secondary" onClick={() => setAdj(null)}>Cancel</button><button className="btn-primary" onClick={() => { adjust(scId, adj!.partId, adj!.delta); toast('Stock adjusted — ledger entry recorded'); setAdj(null) }}>Save</button></>}>
        {adj && <><p className="mb-3 text-sm">{lookup.part(adj.partId)?.name}</p><Field label="Quantity change (+/−)"><input type="number" className="input" value={adj.delta} onChange={(e) => setAdj({ ...adj, delta: Number(e.target.value) })} /></Field></>}
      </Modal>
    </div>
  )
}
