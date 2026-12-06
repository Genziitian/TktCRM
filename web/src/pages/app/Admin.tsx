import { useMemo, useState } from 'react'
import { Upload, Download, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, PlayCircle, Lock, Star, Plus } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { brands, categories, products, spareParts, technicians, roles, trainingVideos, templates, slaRules, rateCards, branches } from '../../data/seed'
import { Badge, Card, Field, Modal, PageHeader, Pager, StatCard, Tabs, usePaged } from '../../components/ui'
import { downloadCsv, fmtDateTime, fmtINR, timeAgo } from '../../lib/utils'
import type { RoleName } from '../../data/types'

// ---------------- Service centers ----------------
export function ServiceCenters() {
  const scs = useStore((s) => s.serviceCenters)
  const tickets = useStore((s) => s.tickets)
  const toggle = useStore((s) => s.toggleSC)
  const [sel, setSel] = useState(scs[0].id)
  const sc = scs.find((s) => s.id === sel)!
  const open = (id: string) => tickets.filter((t) => t.scId === id && t.status !== 'Closed' && t.status !== 'Cancelled').length
  return (
    <div>
      <PageHeader title="Service centers (ASC)" subtitle={`${scs.length} centers · ${technicians.length} technicians · routing is by pincode × product category`} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <Card pad={false} className="lg:col-span-3">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Center</th><th className="th">Branch</th><th className="th text-right">Techs</th><th className="th text-right">Open</th><th className="th">Rating</th><th className="th">Active</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {scs.map((s) => (
                  <tr key={s.id} className={`cursor-pointer hover:bg-[#f8fafc] ${sel === s.id ? 'bg-brand-50/50' : ''}`} onClick={() => setSel(s.id)}>
                    <td className="td font-medium">{s.name}<p className="text-xs font-normal text-slate-500">{s.code}</p></td>
                    <td className="td">{s.city}</td>
                    <td className="td text-right">{technicians.filter((t) => t.scId === s.id).length}</td>
                    <td className="td text-right">{open(s.id)}</td>
                    <td className="td"><span className="inline-flex items-center gap-1"><Star size={12} className="fill-amber-400 text-amber-400" />{s.rating}</span></td>
                    <td className="td" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={s.active} onChange={() => toggle(s.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card title={sc.name}>
            <div className="space-y-1 text-sm text-slate-600">
              <p>Owner: <b className="text-slate-800">{sc.owner}</b> · {sc.phone}</p>
              <p>{sc.email}</p>
              <p>GSTIN {sc.gstin}</p>
            </div>
            <p className="label mt-3">Categories served</p>
            <div className="flex flex-wrap gap-1">{sc.categoryIds.map((c) => <Badge key={c}>{lookup.brand(lookup.category(c)!.brandId)?.name} · {lookup.category(c)?.name}</Badge>)}</div>
            <p className="label mt-3">Pincodes ({sc.pincodes.length})</p>
            <div className="flex flex-wrap gap-1">{sc.pincodes.map((p) => <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">{p}</span>)}</div>
          </Card>
          <Card title="Technicians" pad={false}>
            <ul className="divide-y divide-slate-100">
              {technicians.filter((t) => t.scId === sc.id).map((t) => (
                <li key={t.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <div><p className="font-medium">{t.name}</p><p className="text-xs text-slate-500">{t.phone}</p></div>
                  <div className="flex gap-1"><Badge tone={t.type === 'Own' ? 'blue' : 'amber'}>{t.type}</Badge>{!t.active && <Badge tone="rose">Inactive</Badge>}</div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ---------------- Masters ----------------
type MTab = 'products' | 'parts' | 'routing' | 'sla' | 'rate' | 'templates' | 'hierarchy'
export function Masters() {
  const scs = useStore((s) => s.serviceCenters)
  const [tab, setTab] = useState<MTab>('products')
  const [q, setQ] = useState('')
  const filteredProducts = products.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.code.toLowerCase().includes(q.toLowerCase()))
  const filteredParts = spareParts.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.code.toLowerCase().includes(q.toLowerCase()))
  const routing = useMemo(() => scs.flatMap((s) => s.pincodes.flatMap((pin) => s.categoryIds.map((c) => ({ pin, c, sc: s })))).filter((r) => !q || r.pin.includes(q)).sort((a, b) => a.pin.localeCompare(b.pin)), [scs, q])
  const pp = usePaged(filteredProducts, 15)
  const sp = usePaged(filteredParts, 15)
  const rp = usePaged(routing, 15)
  return (
    <div>
      <PageHeader title="Masters" subtitle="Everything runs on these masters. Edit them here or in bulk through the Excel uploader." actions={<button className="btn-secondary" onClick={() => downloadCsv(`${tab}_master.csv`, tab === 'products' ? products.map((p) => ({ code: p.code, name: p.name, warrantyMonths: p.warrantyMonths, installChargeable: p.installChargeable, mrp: p.mrp })) : spareParts.map((p) => ({ code: p.code, name: p.name, warrantyMonths: p.warrantyMonths, mrp: p.mrp, ascPrice: p.ascPrice })))}><Download size={16} /> Download</button>} />
      <Tabs<MTab> value={tab} onChange={(t) => { setTab(t); setQ('') }} tabs={[{ id: 'hierarchy', label: 'Brand → Category' }, { id: 'products', label: 'Products (FG)', count: products.length }, { id: 'parts', label: 'Spare parts / BOM', count: spareParts.length }, { id: 'routing', label: 'Pincode routing', count: routing.length }, { id: 'sla', label: 'SLA rules' }, { id: 'rate', label: 'Claim rate card' }, { id: 'templates', label: 'Notification templates' }]} />
      {['products', 'parts', 'routing'].includes(tab) && <input className="input mb-3 max-w-xs" placeholder={tab === 'routing' ? 'Filter by pincode…' : 'Search…'} value={q} onChange={(e) => setQ(e.target.value)} />}
      {tab === 'hierarchy' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {brands.map((b) => (
            <Card key={b.id} title={<span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: b.color }} />{b.name}</span>}>
              {categories.filter((c) => c.brandId === b.id).map((c) => (
                <div key={c.id} className="mb-3">
                  <p className="text-sm font-medium">{c.name}</p>
                  <ul className="mt-1 space-y-0.5">{products.filter((p) => p.categoryId === c.id).map((p) => <li key={p.id} className="text-xs text-slate-500">• {p.name.replace(b.name + ' ', '')}</li>)}</ul>
                </div>
              ))}
            </Card>
          ))}
        </div>
      )}
      {tab === 'products' && (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">FG code</th><th className="th">Product</th><th className="th">Category</th><th className="th">Warranty</th><th className="th">Installation</th><th className="th text-right">MRP</th><th className="th text-right">BOM parts</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pp.rows.map((p) => (
                  <tr key={p.id}><td className="td font-mono text-xs">{p.code}</td><td className="td font-medium">{p.name}</td><td className="td">{lookup.category(p.categoryId)?.name}</td><td className="td">{p.warrantyMonths} months</td><td className="td">{p.installChargeable ? <Badge tone="amber">Chargeable</Badge> : <Badge tone="emerald">Free (claimable)</Badge>}</td><td className="td text-right">{fmtINR(p.mrp)}</td><td className="td text-right">{spareParts.filter((s) => s.productIds.includes(p.id)).length}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pp} />
        </Card>
      )}
      {tab === 'parts' && (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Part code</th><th className="th">Description</th><th className="th">Part warranty</th><th className="th text-right">MRP</th><th className="th text-right">ASC price</th><th className="th text-right">Models</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {sp.rows.map((p) => (
                  <tr key={p.id}><td className="td font-mono text-xs">{p.code}</td><td className="td font-medium">{p.name}</td><td className="td">{p.warrantyMonths === 0 ? <Badge tone="rose">0 days</Badge> : p.warrantyMonths >= 60 ? <Badge tone="emerald">{p.warrantyMonths / 12} years</Badge> : `${p.warrantyMonths} months`}</td><td className="td text-right">{fmtINR(p.mrp)}</td><td className="td text-right">{fmtINR(p.ascPrice)}</td><td className="td text-right">{p.productIds.length}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...sp} />
        </Card>
      )}
      {tab === 'routing' && (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Pincode</th><th className="th">Brand · Category</th><th className="th">Service center</th><th className="th">Branch</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rp.rows.map((r, i) => <tr key={i}><td className="td font-mono">{r.pin}</td><td className="td">{lookup.brand(lookup.category(r.c)!.brandId)?.name} · {lookup.category(r.c)?.name}</td><td className="td">{r.sc.name}</td><td className="td">{r.sc.branchCode}</td></tr>)}
              </tbody>
            </table>
          </div>
          <Pager {...rp} />
        </Card>
      )}
      {tab === 'sla' && (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Call type</th><th className="th">Metro</th><th className="th">Tier 2</th><th className="th">Rural</th><th className="th">Escalation</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {[...new Set(slaRules.map((r) => r.callType))].map((ct) => (
                  <tr key={ct}><td className="td font-medium">{ct}</td>{(['Metro', 'Tier 2', 'Rural'] as const).map((tier) => <td key={tier} className="td">{slaRules.find((r) => r.callType === ct && r.tier === tier)?.hours} h</td>)}<td className="td text-xs text-slate-500">75% → ASC owner · 100% → Branch · 150% → Service Manager</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {tab === 'rate' && (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">Category</th><th className="th">Call type</th><th className="th">Warranty</th><th className="th text-right">Payout to ASC</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rateCards.slice(0, 24).map((r) => <tr key={r.id}><td className="td">{lookup.brand(lookup.category(r.categoryId)!.brandId)?.name} · {lookup.category(r.categoryId)?.name}</td><td className="td">{r.callType}</td><td className="td">{r.warranty}</td><td className="td text-right">{fmtINR(r.amount)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {tab === 'templates' && (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id} title={t.event} actions={<div className="flex gap-1"><Badge tone={t.channel === 'WhatsApp' ? 'emerald' : t.channel === 'SMS' ? 'blue' : 'slate'}>{t.channel}</Badge>{!t.active && <Badge tone="rose">Off</Badge>}</div>}>
              <p className="rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">{t.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------- Excel & SAP bridge ----------------
const UPLOAD_TYPES = ['SAP PO status dump', 'Product master', 'Spare part master', 'Pincode routing', 'AMC contracts (bulk)', 'Customers (bulk)', 'Stock adjustment', 'Bulk WhatsApp list']
export function Imports() {
  const jobs = useStore((s) => s.importJobs)
  const add = useStore((s) => s.addImportJob)
  const toast = useStore((s) => s.toast)
  const pos = useStore((s) => s.sparePOs)
  const [type, setType] = useState(UPLOAD_TYPES[0])
  const [file, setFile] = useState<File | null>(null)
  const [stage, setStage] = useState<'idle' | 'validated'>('idle')
  const [result, setResult] = useState({ rows: 0, errors: 0 })
  const validate = () => {
    const rows = 40 + Math.floor(Math.random() * 400)
    const errors = Math.random() < 0.5 ? 0 : Math.floor(Math.random() * 8)
    setResult({ rows, errors })
    setStage('validated')
  }
  const commit = () => {
    add({ type, file: file!.name, rows: result.rows, errors: result.errors, status: result.errors ? 'Completed with errors' : 'Completed' })
    toast(`${result.rows - result.errors} rows imported${result.errors ? `, ${result.errors} skipped` : ''}`)
    setFile(null); setStage('idle')
  }
  return (
    <div>
      <PageHeader title="Excel uploader & SAP bridge" subtitle="There is no live SAP integration. Approved POs are exported in SAP format, and the SAP status dump is imported back with row-level checks." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="1 · Export to SAP">
          <p className="text-sm text-slate-600">{pos.filter((p) => p.status === 'Approved').length} approved POs are waiting to be sent to SAP.</p>
          <button className="btn-secondary mt-3 w-full" onClick={() => { downloadCsv('po_export_for_sap.csv', pos.filter((p) => p.status === 'Approved').flatMap((p) => p.lines.map((l) => ({ PO: p.number, Material: lookup.part(l.partId)?.code, Qty: l.qty, Type: l.warrantyStatus === 'In Warranty' ? 'FOC' : 'CHG' })))); add({ type: 'SAP PO export', file: 'po_export_for_sap.csv', rows: pos.filter((p) => p.status === 'Approved').length, errors: 0, status: 'Completed' }) }}><Download size={16} /> Download SAP upload file</button>
          <p className="mt-4 text-xs text-slate-500">Format: PO, ASC code, material, qty, FOC/chargeable, price. This matches the SAP LSMW template the warehouse team already uses.</p>
        </Card>
        <Card title="2 · Import an Excel file" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Upload type"><select className="input" value={type} onChange={(e) => { setType(e.target.value); setStage('idle') }}>{UPLOAD_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Template"><button className="btn-secondary w-full" onClick={() => downloadCsv(`${type.replace(/\W+/g, '_').toLowerCase()}_template.csv`, [{ column_a: 'example', column_b: 'example' }])}><FileSpreadsheet size={16} /> Download template</button></Field>
          </div>
          <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-500 hover:border-brand-400 hover:bg-brand-50/40">
            <Upload size={22} />
            {file ? <span className="font-medium text-slate-800">{file.name}</span> : <span>Drop an .xlsx / .csv file or click to browse</span>}
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setStage('idle') }} />
          </label>
          {stage === 'validated' && (
            <div className={`mt-3 rounded-lg p-3 text-sm ${result.errors ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
              Dry run: {result.rows} rows read · {result.rows - result.errors} valid · {result.errors} errors
              {result.errors > 0 && <ul className="mt-1 list-disc pl-5 text-xs"><li>Row 14: pincode "41100" must be 6 digits</li><li>Row 37: unknown part code SP-CHI-9999</li>{result.errors > 2 && <li>…and {result.errors - 2} more (download error file)</li>}</ul>}
            </div>
          )}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button className="btn-secondary" disabled={!file} onClick={validate}>Validate (dry run)</button>
            <button className="btn-primary" disabled={stage !== 'validated'} onClick={commit}>Import valid rows</button>
          </div>
        </Card>
      </div>
      <Card title="Upload history" className="mt-5" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">When</th><th className="th">Type</th><th className="th">File</th><th className="th text-right">Rows</th><th className="th text-right">Errors</th><th className="th">Status</th><th className="th">By</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="td whitespace-nowrap">{fmtDateTime(j.at)}</td><td className="td">{j.type}</td><td className="td font-mono text-xs">{j.file}</td><td className="td text-right">{j.rows}</td><td className="td text-right">{j.errors}</td>
                  <td className="td">{j.status === 'Completed' ? <Badge tone="emerald"><CheckCircle2 size={12} /> Completed</Badge> : j.status === 'Failed' ? <Badge tone="rose"><XCircle size={12} /> Failed</Badge> : <Badge tone="amber"><AlertTriangle size={12} /> {j.status}</Badge>}</td>
                  <td className="td">{j.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

// ---------------- Users & roles ----------------
export function Users() {
  const users = useStore((s) => s.users)
  const toggle = useStore((s) => s.toggleUser)
  const addUser = useStore((s) => s.addUser)
  const toast = useStore((s) => s.toast)
  const [tab, setTab] = useState<'users' | 'roles'>('users')
  const [role, setRole] = useState('')
  const [open, setOpen] = useState(false)
  const [nu, setNu] = useState({ name: '', email: '', role: 'Call Center' as RoleName, scope: 'All branches' })
  const rows = users.filter((u) => !role || u.role === role)
  const paged = usePaged(rows, 15)
  return (
    <div>
      <PageHeader title="Users & roles" subtitle="Role-based privileges, data scopes (brand / branch / ASC / pincode) and report entitlements" actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Add user</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'users', label: 'Users', count: users.length }, { id: 'roles', label: 'Roles & privileges', count: roles.length }]} />
      {tab === 'users' ? (
        <Card pad={false}>
          <div className="border-b border-slate-200 p-3"><select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{roles.map((r) => <option key={r.name}>{r.name}</option>)}</select></div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#eef0f4] bg-[#fafbfc]"><tr><th className="th">User</th><th className="th">Role</th><th className="th">Data scope</th><th className="th">Last login</th><th className="th">Active</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {paged.rows.map((u) => (
                  <tr key={u.id}>
                    <td className="td"><p className="font-medium">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                    <td className="td"><Badge tone="pink">{u.role}</Badge></td>
                    <td className="td">{u.scope}</td>
                    <td className="td">{timeAgo(u.lastLogin)}</td>
                    <td className="td"><button onClick={() => toggle(u.id)} className={`relative h-5 w-9 rounded-full transition ${u.active ? 'bg-emerald-500' : 'bg-slate-300'}`} aria-label="Toggle active"><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${u.active ? 'left-4' : 'left-0.5'}`} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...paged} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((r) => (
            <Card key={r.name} title={<span className="flex items-center gap-1.5"><Lock size={14} /> {r.name}</span>} actions={<Badge>{users.filter((u) => u.role === r.name).length} users</Badge>}>
              <p className="text-sm text-slate-600">{r.description}</p>
              <p className="label mt-3">Privileges</p>
              <div className="flex flex-wrap gap-1">{r.privileges.map((p) => <code key={p} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{p}</code>)}</div>
              <p className="label mt-3">Reports</p>
              <div className="flex flex-wrap gap-1">{r.reports.map((p) => <Badge key={p} tone="sky">{p}</Badge>)}</div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Add user" footer={<><button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" disabled={!nu.name || !nu.email} onClick={() => { addUser({ ...nu, active: true }); toast('User invited by email'); setOpen(false) }}>Invite</button></>}>
        <div className="space-y-3">
          <Field label="Name"><input className="input" value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} /></Field>
          <Field label="Email"><input className="input" value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} /></Field>
          <Field label="Role"><select className="input" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as RoleName })}>{roles.map((r) => <option key={r.name}>{r.name}</option>)}</select></Field>
          <Field label="Data scope"><select className="input" value={nu.scope} onChange={(e) => setNu({ ...nu, scope: e.target.value })}><option>All branches</option>{branches.map((b) => <option key={b.code}>{b.name} branch</option>)}</select></Field>
        </div>
      </Modal>
    </div>
  )
}

// ---------------- Training ----------------
export function Training() {
  const role = useStore((s) => s.role)
  const toast = useStore((s) => s.toast)
  const visible = trainingVideos.filter((v) => role === 'Admin' || v.roles.includes(role))
  const folders = [...new Set(visible.map((v) => v.folder))]
  return (
    <div>
      <PageHeader title="Training drive" subtitle={`CRM training videos for each role · showing ${visible.length} for ${role}`} actions={role === 'Admin' && <button className="btn-primary" onClick={() => toast('Upload started — video will be transcoded for mobile', 'info')}><Upload size={16} /> Upload video</button>} />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Videos" value={visible.length} />
        <StatCard label="Mandatory" value={visible.filter((v) => v.mandatory).length} tone="rose" />
        <StatCard label="Total views" value={visible.reduce((s, v) => s + v.views, 0).toLocaleString('en-IN')} tone="blue" />
        <StatCard label="Storage used" value="612 MB" hint="Unlimited plan" tone="emerald" />
      </div>
      {folders.map((f) => (
        <div key={f} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">{f}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {visible.filter((v) => v.folder === f).map((v) => (
              <button key={v.id} className="card group overflow-hidden text-left" onClick={() => toast(`Playing "${v.title}"`, 'info')}>
                <div className="relative flex aspect-video items-center justify-center bg-gradient-to-br from-slate-800 to-brand-900">
                  <PlayCircle size={40} className="text-white/80 transition group-hover:scale-110" />
                  <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 text-xs text-white">{v.durationMin}:00</span>
                  {v.mandatory && <span className="absolute left-2 top-2"><Badge tone="rose">Mandatory</Badge></span>}
                </div>
                <div className="p-3"><p className="text-sm font-medium">{v.title}</p><p className="mt-1 text-xs text-slate-500">{v.views} views · {v.roles.slice(0, 3).join(', ')}</p></div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
