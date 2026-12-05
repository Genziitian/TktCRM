import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlayCircle, Download } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { ewPlans } from '../../data/seed'
import { Badge, Card, Empty, PageHeader, Pager, StatCard, Tabs, usePaged } from '../../components/ui'
import { downloadCsv, fmtDate, fmtINR, DAY } from '../../lib/utils'

export function Amc() {
  const contracts = useStore((s) => s.amcContracts)
  const plans = useStore((s) => s.amcPlans)
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const scs = useStore((s) => s.serviceCenters)
  const generate = useStore((s) => s.generatePms)
  const toast = useStore((s) => s.toast)
  const [tab, setTab] = useState<'contracts' | 'pms' | 'plans'>('contracts')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers])
  const rows = contracts.filter((c) => (!status || c.status === status) && (!q || c.number.toLowerCase().includes(q.toLowerCase()) || custMap[c.customerId]?.name.toLowerCase().includes(q.toLowerCase())))
  const upcoming = contracts.filter((c) => c.status === 'Active' && c.nextPmsAt).sort((a, b) => a.nextPmsAt!.localeCompare(b.nextPmsAt!))
  const pc = usePaged(rows, 15)
  const pu = usePaged(upcoming, 15)
  const pp = usePaged(plans, 15)
  const paged = tab === 'contracts' ? pc : tab === 'pms' ? pu : pp
  const active = contracts.filter((c) => c.status === 'Active')
  const expiring = active.filter((c) => new Date(c.end).getTime() - Date.now() < 30 * DAY)
  return (
    <div>
      <PageHeader title="AMC contracts" subtitle="Annual maintenance contracts. Covered parts and labour, with PMS visits generated on schedule." actions={<button className="btn-primary" onClick={() => { const n = generate(); toast(n ? `${n} PMS ticket(s) generated and routed to ASCs` : 'No PMS visits due in the next 2 weeks', n ? 'success' : 'info') }}><PlayCircle size={16} /> Run PMS scheduler</button>} />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Active contracts" value={active.length} tone="violet" />
        <StatCard label="AMC revenue (active)" value={fmtINR(active.reduce((s, c) => s + c.amountPaid, 0))} tone="emerald" />
        <StatCard label="Expiring in 30 days" value={expiring.length} hint="Renewal reminders queued" tone="amber" />
        <StatCard label="PMS due in 14 days" value={upcoming.filter((c) => new Date(c.nextPmsAt!).getTime() - Date.now() < 14 * DAY).length} tone="blue" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'contracts', label: 'Contracts', count: contracts.length }, { id: 'pms', label: 'PMS schedule', count: upcoming.length }, { id: 'plans', label: 'Contract master', count: plans.length }]} />
      <Card pad={false}>
        {tab === 'contracts' && (
          <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
            <input className="input max-w-xs" placeholder="Contract no. or customer" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option>Active</option><option>Expired</option><option>Cancelled</option></select>
            <button className="btn-secondary ml-auto" onClick={() => downloadCsv('amc_contracts.csv', rows.map((c) => ({ contract: c.number, plan: plans.find((p) => p.id === c.planId)?.name, customer: custMap[c.customerId]?.name, start: c.start, end: c.end, status: c.status, amount: c.amountPaid })))}><Download size={16} /> Export</button>
          </div>
        )}
        <div className="overflow-x-auto">
          {tab === 'contracts' && (
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Contract</th><th className="th">Customer</th><th className="th">Product</th><th className="th">Plan</th><th className="th">Period</th><th className="th text-right">PMS done</th><th className="th text-right">Paid</th><th className="th">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pc.rows.map((c) => {
                  const plan = plans.find((p) => p.id === c.planId)
                  return (
                    <tr key={c.id} className="hover:bg-[#f8fafc]">
                      <td className="td font-medium">{c.number}<p className="text-xs font-normal text-slate-400">{plan?.slab}</p></td>
                      <td className="td"><Link className="text-brand-700 hover:underline" to={`/app/customers/${c.customerId}`}>{custMap[c.customerId]?.name}</Link></td>
                      <td className="td max-w-[200px] truncate">{lookup.product(assets.find((a) => a.id === c.assetId)?.productId ?? '')?.name}</td>
                      <td className="td max-w-[220px] truncate">{plan?.name}</td>
                      <td className="td whitespace-nowrap">{fmtDate(c.start)} → {fmtDate(c.end)}</td>
                      <td className="td text-right">{c.pmsGenerated}</td>
                      <td className="td text-right">{fmtINR(c.amountPaid)}</td>
                      <td className="td"><Badge tone={c.status === 'Active' ? 'emerald' : c.status === 'Expired' ? 'slate' : 'rose'}>{c.status}</Badge></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {tab === 'pms' && (
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Next PMS</th><th className="th">Contract</th><th className="th">Customer</th><th className="th">Service center</th><th className="th">Frequency</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pu.rows.map((c) => {
                  const d = new Date(c.nextPmsAt!).getTime() - Date.now()
                  return (
                    <tr key={c.id}>
                      <td className="td"><Badge tone={d < 0 ? 'rose' : d < 14 * DAY ? 'amber' : 'slate'}>{fmtDate(c.nextPmsAt)}</Badge></td>
                      <td className="td">{c.number}</td>
                      <td className="td">{custMap[c.customerId]?.name}</td>
                      <td className="td">{scs.find((s) => s.id === c.scId)?.name}</td>
                      <td className="td">Every {plans.find((p) => p.id === c.planId)?.pmsEveryMonths} months</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {tab === 'plans' && (
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Slab</th><th className="th">Contract name</th><th className="th">Category</th><th className="th">Duration</th><th className="th">PMS</th><th className="th text-right">Customer price</th><th className="th text-right">ASC price</th><th className="th">Covered</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pp.rows.map((p) => (
                  <tr key={p.id}>
                    <td className="td font-mono text-xs">{p.slab}</td>
                    <td className="td font-medium">{p.name}</td>
                    <td className="td">{lookup.brand(lookup.category(p.categoryId)?.brandId ?? '')?.name} · {lookup.category(p.categoryId)?.name}</td>
                    <td className="td">{p.durationMonths}m</td>
                    <td className="td">Every {p.pmsEveryMonths}m</td>
                    <td className="td text-right">{fmtINR(p.customerPrice)}</td>
                    <td className="td text-right">{fmtINR(p.ascPrice)}</td>
                    <td className="td max-w-[220px] text-xs text-slate-500">{p.coveredPartIds.map((id) => lookup.part(id)?.name.replace(/ \(.*\)$/, '')).join(', ') || '—'}<br />{p.specialServices.join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {paged.total === 0 && <Empty />}
        </div>
        {tab === 'contracts' ? <Pager {...pc} /> : tab === 'pms' ? <Pager {...pu} /> : <Pager {...pp} />}
      </Card>
    </div>
  )
}

export function ExtendedWarranty() {
  const contracts = useStore((s) => s.ewContracts)
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const [tab, setTab] = useState<'contracts' | 'plans'>('contracts')
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers])
  const paged = usePaged(contracts, 15)
  const now = new Date().toISOString()
  const running = contracts.filter((c) => c.start <= now && c.end >= now)
  const upcoming = contracts.filter((c) => c.start > now)
  return (
    <div>
      <PageHeader title="Extended warranty" subtitle="Starts when the standard warranty ends. The comprehensive cover is extended. Part warranties that are already longer stay as they are." />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="EW contracts sold" value={contracts.length} tone="teal" />
        <StatCard label="Currently in EW period" value={running.length} tone="emerald" />
        <StatCard label="Starting later" value={upcoming.length} hint="Product still under standard warranty" tone="blue" />
        <StatCard label="EW revenue" value={fmtINR(contracts.reduce((s, c) => s + c.amountPaid, 0))} tone="violet" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'contracts', label: 'Contracts', count: contracts.length }, { id: 'plans', label: 'EW plans', count: ewPlans.length }]} />
      {tab === 'contracts' ? (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">EW no.</th><th className="th">Customer</th><th className="th">Product</th><th className="th">Plan</th><th className="th">EW period</th><th className="th">Sold by</th><th className="th">Phase</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {paged.rows.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f8fafc]">
                    <td className="td font-medium">{c.number}</td>
                    <td className="td"><Link className="text-brand-700 hover:underline" to={`/app/customers/${c.customerId}`}>{custMap[c.customerId]?.name}</Link></td>
                    <td className="td max-w-[220px] truncate">{lookup.product(assets.find((a) => a.id === c.assetId)?.productId ?? '')?.name}</td>
                    <td className="td">{ewPlans.find((p) => p.id === c.planId)?.name}</td>
                    <td className="td whitespace-nowrap">{fmtDate(c.start)} → {fmtDate(c.end)}</td>
                    <td className="td">{c.soldBy}</td>
                    <td className="td">{c.start > now ? <Badge tone="blue">Std. warranty</Badge> : c.end >= now ? <Badge tone="teal">Extended</Badge> : <Badge>Ended</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {ewPlans.map((p) => (
            <Card key={p.id}>
              <p className="font-semibold">{p.name}</p>
              <p className="mt-1 text-2xl font-semibold text-brand-700">{fmtINR(p.price)}</p>
              <p className="mt-2 text-sm text-slate-600">+{p.extraMonths} months comprehensive cover</p>
              <p className="mt-1 text-xs text-slate-500">{p.categoryIds.length} categories{p.excludedPartIds.length ? ` · ${p.excludedPartIds.length} parts excluded` : ''}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
