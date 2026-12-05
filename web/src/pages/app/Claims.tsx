import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X, FileText, IndianRupee } from 'lucide-react'
import { useStore } from '../../store/store'
import { useScope } from '../../lib/scope'
import { Badge, Card, ClaimBadge, Empty, Field, Modal, PageHeader, Pager, StatCard, Tabs, usePaged } from '../../components/ui'
import { fmtDate, fmtDateTime, fmtINR } from '../../lib/utils'
import type { ClaimStatus, Escalation } from '../../data/types'

type Tab = ClaimStatus | 'Bills'
export function Claims() {
  const all = useStore((s) => s.claims)
  const tickets = useStore((s) => s.tickets)
  const scs = useStore((s) => s.serviceCenters)
  const role = useStore((s) => s.role)
  const audit = useStore((s) => s.auditClaim)
  const bill = useStore((s) => s.billClaims)
  const pay = useStore((s) => s.payClaims)
  const toast = useStore((s) => s.toast)
  const scope = useScope()
  const claims = useMemo(() => all.filter((c) => !scope.scId || c.scId === scope.scId), [all, scope])
  const [tab, setTab] = useState<Tab>(role === 'Claims' ? 'Approved' : 'Pending Audit')
  const [reject, setReject] = useState<string | null>(null)
  const [remark, setRemark] = useState('Job sheet signature missing')
  const tMap = useMemo(() => Object.fromEntries(tickets.map((t) => [t.id, t])), [tickets])
  const scMap = useMemo(() => Object.fromEntries(scs.map((s) => [s.id, s])), [scs])
  const rows = claims.filter((c) => c.status === tab).sort((a, b) => b.month.localeCompare(a.month))
  const paged = usePaged(rows, 15)
  const bills = useMemo(() => {
    const g: Record<string, { scId: string; month: string; approved: number; billed: number; paid: number; n: number; ids: string[] }> = {}
    for (const c of claims) {
      if (!['Approved', 'Billed', 'Paid'].includes(c.status)) continue
      const k = c.scId + c.month
      g[k] ??= { scId: c.scId, month: c.month, approved: 0, billed: 0, paid: 0, n: 0, ids: [] }
      g[k].n++
      if (c.status === 'Approved') g[k].approved += c.amount
      if (c.status === 'Billed') { g[k].billed += c.amount; g[k].ids.push(c.id) }
      if (c.status === 'Paid') g[k].paid += c.amount
    }
    return Object.values(g).sort((a, b) => b.month.localeCompare(a.month) || a.scId.localeCompare(b.scId))
  }, [claims])
  const pagedBills = usePaged(bills, 15)
  const canAudit = ['Admin', 'Auditor'].includes(role)
  const canBill = ['Admin', 'Claims'].includes(role)
  const sum = (s: ClaimStatus) => claims.filter((c) => c.status === s).reduce((a, c) => a + c.amount, 0)

  return (
    <div>
      <PageHeader title="Claims & ASC payouts" subtitle="Closed warranty, free-installation and AMC calls → audit → claim → monthly ASC bill → payout" />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending audit" value={fmtINR(sum('Pending Audit'))} hint={`${claims.filter((c) => c.status === 'Pending Audit').length} claims`} tone="amber" />
        <StatCard label="Approved, not billed" value={fmtINR(sum('Approved'))} tone="blue" />
        <StatCard label="Billed, unpaid" value={fmtINR(sum('Billed'))} tone="violet" />
        <StatCard label="Paid (all time)" value={fmtINR(sum('Paid'))} hint={`Rejection rate ${Math.round((claims.filter((c) => c.status === 'Rejected').length / Math.max(1, claims.length)) * 100)}%`} tone="emerald" icon={<IndianRupee size={16} />} />
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[...(['Pending Audit', 'Approved', 'Billed', 'Paid', 'Rejected'] as ClaimStatus[]).map((s) => ({ id: s as Tab, label: s as string, count: claims.filter((c) => c.status === s).length })), { id: 'Bills' as Tab, label: 'ASC monthly bills', count: bills.length }]} />
      {tab !== 'Bills' ? (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Ticket</th><th className="th">Service center</th><th className="th">Claim type</th><th className="th">Month</th><th className="th text-right">Amount</th><th className="th">Audit</th><th className="th">Status</th>{tab === 'Pending Audit' && canAudit && <th className="th text-right">Audit</th>}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {paged.rows.map((c) => {
                  const t = tMap[c.ticketId]
                  return (
                    <tr key={c.id} className="hover:bg-[#f8fafc]">
                      <td className="td">{t ? <Link className="font-medium text-brand-700 hover:underline" to={`/app/tickets/${t.id}`}>{t.number}</Link> : '—'}<p className="text-xs text-slate-500">{t && `Closed ${fmtDate(t.closedAt)} · ${t.closureCode ?? ''}`}</p></td>
                      <td className="td">{scMap[c.scId]?.name}</td>
                      <td className="td"><Badge tone={c.type === 'Free Installation' ? 'sky' : c.type === 'AMC PMS' ? 'violet' : 'emerald'}>{c.type}</Badge></td>
                      <td className="td">{c.month}</td>
                      <td className="td text-right font-medium">{fmtINR(c.amount)}</td>
                      <td className="td text-xs text-slate-500">{c.auditor ?? '—'}{c.auditRemark && <p className="text-rose-600">{c.auditRemark}</p>}</td>
                      <td className="td"><ClaimBadge s={c.status} /></td>
                      {tab === 'Pending Audit' && canAudit && (
                        <td className="td"><div className="flex justify-end gap-1">
                          <button className="btn-primary py-1 text-xs" onClick={() => { audit(c.id, true); toast('Claim approved') }}><Check size={14} /> Verify</button>
                          <button className="btn-secondary py-1 text-xs" onClick={() => setReject(c.id)}><X size={14} /></button>
                        </div></td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rows.length && <Empty />}
          </div>
          <Pager {...paged} />
        </Card>
      ) : (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Month</th><th className="th">Service center</th><th className="th">GSTIN</th><th className="th text-right">Claims</th><th className="th text-right">Approved</th><th className="th text-right">Billed</th><th className="th text-right">Paid</th><th className="th text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pagedBills.rows.map((b) => (
                  <tr key={b.scId + b.month}>
                    <td className="td font-medium">{b.month}</td>
                    <td className="td">{scMap[b.scId]?.name}</td>
                    <td className="td font-mono text-xs">{scMap[b.scId]?.gstin}</td>
                    <td className="td text-right">{b.n}</td>
                    <td className="td text-right">{b.approved ? fmtINR(b.approved) : '—'}</td>
                    <td className="td text-right">{b.billed ? fmtINR(b.billed) : '—'}</td>
                    <td className="td text-right">{b.paid ? fmtINR(b.paid) : '—'}</td>
                    <td className="td"><div className="flex justify-end gap-1">
                      {canBill && b.approved > 0 && <button className="btn-secondary py-1 text-xs" onClick={() => toast(`Bill generated: ${bill(b.scId, b.month)} claim lines`)}><FileText size={14} /> Generate bill</button>}
                      {canBill && b.billed > 0 && <button className="btn-primary py-1 text-xs" onClick={() => { pay(b.ids); toast(`Payout of ${fmtINR(b.billed)} marked paid`) }}><IndianRupee size={14} /> Mark paid</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pagedBills} />
        </Card>
      )}
      <Modal open={!!reject} onClose={() => setReject(null)} title="Reject claim" footer={<><button className="btn-secondary" onClick={() => setReject(null)}>Cancel</button><button className="btn-danger" onClick={() => { audit(reject!, false, remark); toast('Claim rejected', 'info'); setReject(null) }}>Reject</button></>}>
        <Field label="Audit finding"><select className="input" value={remark} onChange={(e) => setRemark(e.target.value)}>{['Job sheet signature missing', 'Serial number mismatch', 'Photo evidence missing', 'Duplicate claim for same asset', 'Installation is chargeable for this product'].map((r) => <option key={r}>{r}</option>)}</select></Field>
      </Modal>
    </div>
  )
}

export function Escalations() {
  const escalations = useStore((s) => s.escalations)
  const tickets = useStore((s) => s.tickets)
  const customers = useStore((s) => s.customers)
  const update = useStore((s) => s.updateEscalation)
  const toast = useStore((s) => s.toast)
  const [tab, setTab] = useState<Escalation['status'] | 'All'>('Open')
  const [edit, setEdit] = useState<Escalation | null>(null)
  const rows = escalations.filter((e) => tab === 'All' || e.status === tab).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const paged = usePaged(rows, 15)
  const resolved = escalations.filter((e) => e.npsAfter !== undefined)
  return (
    <div>
      <PageHeader title="Unhappy-code escalations" subtitle="Tickets stay closed (the job is done). HO calls the customer, fixes the root cause and re-checks NPS." />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open" value={escalations.filter((e) => e.status === 'Open').length} tone="rose" />
        <StatCard label="In progress" value={escalations.filter((e) => e.status === 'Contacted' || e.status === 'Action Taken').length} tone="amber" />
        <StatCard label="Resolved" value={escalations.filter((e) => e.status === 'Resolved').length} tone="emerald" />
        <StatCard label="Avg NPS after recovery" value={resolved.length ? (resolved.reduce((s, e) => s + e.npsAfter!, 0) / resolved.length).toFixed(1) : '—'} tone="teal" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={(['Open', 'Contacted', 'Action Taken', 'Resolved', 'All'] as const).map((s) => ({ id: s, label: s, count: s === 'All' ? escalations.length : escalations.filter((e) => e.status === s).length }))} />
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Case</th><th className="th">Ticket</th><th className="th">Customer</th><th className="th">Reason</th><th className="th">Action</th><th className="th">Owner</th><th className="th">NPS</th><th className="th">Status</th><th className="th"></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {paged.rows.map((e) => {
                const t = tickets.find((x) => x.id === e.ticketId)
                const c = customers.find((x) => x.id === e.customerId)
                return (
                  <tr key={e.id} className="hover:bg-[#f8fafc]">
                    <td className="td font-medium">{e.number}<p className="text-xs font-normal text-slate-500">{fmtDateTime(e.createdAt)}</p></td>
                    <td className="td">{t && <Link className="text-brand-700 hover:underline" to={`/app/tickets/${t.id}`}>{t.number}</Link>}</td>
                    <td className="td">{c?.name}<p className="text-xs text-slate-500">{c?.mobile}</p></td>
                    <td className="td max-w-[180px]">{e.reason ?? <span className="text-slate-400">Not yet contacted</span>}</td>
                    <td className="td max-w-[200px]">{e.action ?? '—'}</td>
                    <td className="td">{e.owner}</td>
                    <td className="td">{e.npsAfter ?? '—'}</td>
                    <td className="td"><Badge tone={e.status === 'Open' ? 'rose' : e.status === 'Resolved' ? 'emerald' : 'amber'}>{e.status}</Badge></td>
                    <td className="td text-right">{e.status !== 'Resolved' && <button className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setEdit(e)}>Update</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty text="No escalations here" />}
        </div>
        <Pager {...paged} />
      </Card>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={`Update ${edit.number}`} footer={<><button className="btn-secondary" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" onClick={() => { update(edit.id, edit); toast('Escalation updated'); setEdit(null) }}>Save</button></>}>
          <div className="space-y-3">
            <Field label="Status"><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as Escalation['status'] })}>{['Open', 'Contacted', 'Action Taken', 'Resolved'].map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Customer's reason"><input className="input" value={edit.reason ?? ''} onChange={(e) => setEdit({ ...edit, reason: e.target.value })} /></Field>
            <Field label="Corrective action"><input className="input" value={edit.action ?? ''} onChange={(e) => setEdit({ ...edit, action: e.target.value })} /></Field>
            {edit.status === 'Resolved' && <Field label="NPS after recovery (0–10)"><input type="number" min={0} max={10} className="input" value={edit.npsAfter ?? ''} onChange={(e) => setEdit({ ...edit, npsAfter: Number(e.target.value) })} /></Field>}
          </div>
        </Modal>
      )}
    </div>
  )
}
