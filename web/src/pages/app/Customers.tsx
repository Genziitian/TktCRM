import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Phone, Mail, MapPin, ShieldPlus, FileBadge } from 'lucide-react'
import { can } from '../../lib/access'
import { useStore, lookup, wctx } from '../../store/store'
import { ewPlans, branches } from '../../data/seed'
import { Badge, Card, Empty, Modal, PageHeader, Pager, StatusBadge, WarrantyBadge, usePaged } from '../../components/ui'
import { fmtDate, fmtINR, productWarranty } from '../../lib/utils'
import type { Asset } from '../../data/types'

export function Customers() {
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const tickets = useStore((s) => s.tickets)
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [branch, setBranch] = useState('')
  const stats = useMemo(() => {
    const a: Record<string, number> = {}
    const t: Record<string, number> = {}
    for (const x of assets) a[x.customerId] = (a[x.customerId] ?? 0) + 1
    for (const x of tickets) t[x.customerId] = (t[x.customerId] ?? 0) + 1
    return { a, t }
  }, [assets, tickets])
  const rows = useMemo(() => {
    const s = q.toLowerCase()
    return customers.filter((c) => (!branch || c.branchCode === branch) && (!s || c.name.toLowerCase().includes(s) || c.mobile.includes(s) || c.pincode.includes(s)))
  }, [customers, q, branch])
  const paged = usePaged(rows, 20)
  return (
    <div>
      <PageHeader title="Customers" subtitle={`${customers.length.toLocaleString('en-IN')} customers · each customer can own many products`} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
          <input className="input max-w-xs" placeholder="Search name, mobile, pincode…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input w-auto" value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All branches</option>{branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Customer</th><th className="th">Mobile</th><th className="th">Location</th><th className="th text-right">Products</th><th className="th text-right">Tickets</th><th className="th">Since</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {paged.rows.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-[#f8fafc]" onClick={() => navigate(`/app/customers/${c.id}`)}>
                  <td className="td font-medium text-slate-900">{c.name}<p className="text-xs font-normal text-slate-500">{c.email ?? '—'}</p></td>
                  <td className="td">{c.mobile}</td>
                  <td className="td">{c.city} · {c.pincode}</td>
                  <td className="td text-right">{stats.a[c.id] ?? 0}</td>
                  <td className="td text-right">{stats.t[c.id] ?? 0}</td>
                  <td className="td">{fmtDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty />}
        </div>
        <Pager {...paged} />
      </Card>
    </div>
  )
}

export function CustomerDetail() {
  const { id } = useParams()
  const c = useStore((s) => s.customers.find((x) => x.id === id))
  const assets = useStore((s) => s.assets)
  const tickets = useStore((s) => s.tickets)
  const amc = useStore((s) => s.amcContracts)
  const amcPlans = useStore((s) => s.amcPlans)
  const ew = useStore((s) => s.ewContracts)
  const [sellAmc, setSellAmc] = useState<Asset | null>(null)
  const canSell = can(useStore((s) => s.role), 'sellContract')
  const [sellEw, setSellEw] = useState<Asset | null>(null)
  const ctx = useMemo(() => wctx({ amcContracts: amc, amcPlans, ewContracts: ew }), [amc, amcPlans, ew])
  if (!c) return <Empty text="Customer not found" />
  const mine = assets.filter((a) => a.customerId === c.id)
  const myTickets = tickets.filter((t) => t.customerId === c.id)
  return (
    <div>
      <Link to="/app/customers" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> Customers</Link>
      <PageHeader title={c.name} subtitle={`Customer since ${fmtDate(c.createdAt)} · ${lookup.branch(c.branchCode)?.name} branch`} actions={<Link to="/app/tickets/new" className="btn-primary">+ New ticket</Link>} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Contact">
          <div className="space-y-2 text-sm text-slate-700">
            <p className="flex items-center gap-2"><Phone size={14} /> {c.mobile}{c.altMobile && ` / ${c.altMobile}`}</p>
            {c.email && <p className="flex items-center gap-2"><Mail size={14} /> {c.email}</p>}
            <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5" /> {c.address}, {c.city} – {c.pincode}</p>
          </div>
        </Card>
        <Card title={`Products (${mine.length})`} className="lg:col-span-2" pad={false}>
          <ul className="divide-y divide-slate-100">
            {mine.map((a) => {
              const p = lookup.product(a.productId)!
              const w = productWarranty(a, ctx)
              const amcC = a.amcId ? amc.find((x) => x.id === a.amcId) : undefined
              const ewC = a.ewId ? ew.find((x) => x.id === a.ewId) : undefined
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.code} · Serial {a.serial ?? '—'} · DOP {fmtDate(a.dop)} · {a.dealer}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <WarrantyBadge s={w.status} />
                      <Badge>until {fmtDate(w.until)}</Badge>
                      {amcC && <Badge tone="violet">{amcC.number} · {amcC.status}</Badge>}
                      {ewC && <Badge tone="teal">{ewC.number} till {fmtDate(ewC.end)}</Badge>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {canSell && !ewC && w.status === 'In Warranty' && <button className="btn-secondary py-1.5 text-xs" onClick={() => setSellEw(a)}><ShieldPlus size={14} /> Sell EW</button>}
                    {canSell && (!amcC || amcC.status !== 'Active') && w.status !== 'In Warranty' && <button className="btn-secondary py-1.5 text-xs" onClick={() => setSellAmc(a)}><FileBadge size={14} /> Sell AMC</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
      <Card title={`Ticket history (${myTickets.length}) — last 5 years`} className="mt-5" pad={false}>
        {myTickets.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Ticket</th><th className="th">Product</th><th className="th">Type</th><th className="th">Status</th><th className="th">Feedback</th><th className="th">Created</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {myTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#f8fafc]">
                    <td className="td"><Link className="font-medium text-brand-700 hover:underline" to={`/app/tickets/${t.id}`}>{t.number}</Link></td>
                    <td className="td">{lookup.product(assets.find((a) => a.id === t.assetId)?.productId ?? '')?.name}</td>
                    <td className="td">{t.callType}</td>
                    <td className="td"><StatusBadge s={t.status} /></td>
                    <td className="td">{t.closureCode ? <Badge tone={t.closureCode === 'Happy' ? 'emerald' : 'rose'}>{t.closureCode}</Badge> : '—'}</td>
                    <td className="td">{fmtDate(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {sellAmc && <SellAmcModal asset={sellAmc} onClose={() => setSellAmc(null)} />}
      {sellEw && <SellEwModal asset={sellEw} onClose={() => setSellEw(null)} />}
    </div>
  )
}

export function SellAmcModal({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const plans = useStore((s) => s.amcPlans)
  const scs = useStore((s) => s.serviceCenters)
  const customers = useStore((s) => s.customers)
  const sell = useStore((s) => s.sellAmc)
  const toast = useStore((s) => s.toast)
  const p = lookup.product(asset.productId)!
  const eligible = plans.filter((x) => x.active && x.categoryId === p.categoryId)
  const [planId, setPlanId] = useState(eligible[0]?.id ?? '')
  const plan = plans.find((x) => x.id === planId)
  const cust = customers.find((c) => c.id === asset.customerId)!
  const sc = scs.find((s) => s.pincodes.includes(cust.pincode) && s.categoryIds.includes(p.categoryId)) ?? scs[0]
  return (
    <Modal open onClose={onClose} title={`Sell AMC — ${p.name}`} footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!plan} onClick={() => { const c = sell(asset.id, planId, sc.id); toast(`AMC ${c.number} activated. PMS visits will be auto-generated.`); onClose() }}>Collect {plan && fmtINR(plan.customerPrice)} & activate</button></>}>
      {eligible.length === 0 ? <Empty text="No AMC plan configured for this category" /> : (
        <div className="space-y-2">
          <p className="text-xs text-slate-500">Only contracts mapped to <b>{lookup.category(p.categoryId)?.name}</b> are shown.</p>
          {eligible.map((x) => (
            <label key={x.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${planId === x.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
              <input type="radio" checked={planId === x.id} onChange={() => setPlanId(x.id)} className="mt-1" />
              <div className="flex-1">
                <div className="flex justify-between"><p className="text-sm font-medium">{x.name}</p><p className="text-sm font-semibold">{fmtINR(x.customerPrice)}</p></div>
                <p className="text-xs text-slate-500">{x.durationMonths} months · PMS every {x.pmsEveryMonths} months · ASC price {fmtINR(x.ascPrice)} · {x.slab}</p>
                <p className="text-xs text-slate-500">Covers: {x.coveredPartIds.map((id) => lookup.part(id)?.name.replace(/ \(.*\)$/, '')).join(', ') || 'labour only'} · {x.specialServices.join(', ')}</p>
              </div>
            </label>
          ))}
        </div>
      )}
    </Modal>
  )
}

function SellEwModal({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const sell = useStore((s) => s.sellEw)
  const toast = useStore((s) => s.toast)
  const p = lookup.product(asset.productId)!
  const eligible = ewPlans.filter((x) => x.categoryIds.includes(p.categoryId))
  const [planId, setPlanId] = useState(eligible[0].id)
  const plan = eligible.find((x) => x.id === planId)!
  return (
    <Modal open onClose={onClose} title={`Sell extended warranty — ${p.name}`} footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={() => { const c = sell(asset.id, planId); toast(`${c.number} sold — starts ${fmtDate(c.start)}`); onClose() }}>Collect {fmtINR(plan.price)}</button></>}>
      <div className="space-y-2">
        {eligible.map((x) => (
          <label key={x.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${planId === x.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
            <input type="radio" checked={planId === x.id} onChange={() => setPlanId(x.id)} />
            <div className="flex-1"><p className="text-sm font-medium">{x.name}</p><p className="text-xs text-slate-500">Starts when the {p.warrantyMonths}-month standard warranty ends{x.excludedPartIds.length ? ` · excludes ${x.excludedPartIds.length} glass part(s)` : ''}</p></div>
            <p className="font-semibold">{fmtINR(x.price)}</p>
          </label>
        ))}
        <p className="pt-2 text-xs text-slate-500">The comprehensive warranty is extended (no visit or labour charges, parts covered). Part warranties that are already longer, such as a 10-year glass panel, stay as they are.</p>
      </div>
    </Modal>
  )
}
