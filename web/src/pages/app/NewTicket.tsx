import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { Search, UserPlus, Plus, Check, MapPin, AlertTriangle, Building2 } from 'lucide-react'
import { useStore, lookup, wctx } from '../../store/store'
import { brands, categories, products, routeServiceCenter } from '../../data/seed'
import { Badge, Card, Field, PageHeader, WarrantyBadge } from '../../components/ui'
import { fmtDate, fmtDateTime, productWarranty } from '../../lib/utils'
import type { CallType, Priority, Source } from '../../data/types'

const SYMPTOMS: Record<CallType, string[]> = {
  Installation: ['New installation request', 'Re-installation after shifting', 'Demo + installation'],
  Complaint: ['Not working / dead', 'Noise / vibration', 'Low suction', 'Water leakage', 'Not heating', 'Error code on display', 'Bad taste / TDS high', 'Burner not igniting', 'Tripping MCB', 'Glass broken'],
  PMS: ['Scheduled preventive maintenance'],
  Demo: ['Product demo requested'],
  Inspection: ['Dealer stock inspection', 'Transit damage inspection'],
}

export default function NewTicket() {
  const customers = useStore((s) => s.customers)
  const assets = useStore((s) => s.assets)
  const scs = useStore((s) => s.serviceCenters)
  const amc = useStore((s) => s.amcContracts)
  const amcPlans = useStore((s) => s.amcPlans)
  const ew = useStore((s) => s.ewContracts)
  const createCustomer = useStore((s) => s.createCustomer)
  const addAsset = useStore((s) => s.addAsset)
  const createTicket = useStore((s) => s.createTicket)
  const toast = useStore((s) => s.toast)
  const role = useStore((s) => s.role)
  const callbacks = useStore((s) => s.callbacks)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [mobile, setMobile] = useState(() => (searchParams.get('mobile') ?? '').replace(/\D/g, '').slice(0, 10))
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [newCust, setNewCust] = useState(false)
  const [nc, setNc] = useState({ name: '', email: '', address: '', city: 'Pune', pincode: '411001' })
  const [assetId, setAssetId] = useState<string | null>(null)
  const [addingProduct, setAddingProduct] = useState(false)
  const [np, setNp] = useState({ brandId: 'b1', categoryId: 'c1', productId: '', serial: '', dop: new Date().toISOString().slice(0, 10), dealer: 'Croma' })
  const [callType, setCallType] = useState<CallType>('Complaint')
  const [symptom, setSymptom] = useState(SYMPTOMS.Complaint[0])
  const [priority, setPriority] = useState<Priority>('Normal')
  const [source, setSource] = useState<Source>(role === 'Dealer' ? 'Dealer Portal' : 'Call Center')
  const [description, setDescription] = useState('')
  const [dup, setDup] = useState<{ id: string; number: string } | null>(null)

  const matches = useMemo(() => (mobile.length >= 4 ? customers.filter((c) => c.mobile.includes(mobile) || c.altMobile?.includes(mobile)).slice(0, 8) : []), [mobile, customers])
  const customer = customers.find((c) => c.id === customerId)
  const custAssets = assets.filter((a) => a.customerId === customerId)
  const asset = assets.find((a) => a.id === assetId)
  const ctx = useMemo(() => wctx({ amcContracts: amc, amcPlans, ewContracts: ew }), [amc, amcPlans, ew])
  const product = asset ? lookup.product(asset.productId) : undefined
  const sc = customer && product ? routeServiceCenter(customer.pincode, product.categoryId, scs) : undefined

  const step = !customer ? 1 : !asset ? 2 : 3

  const saveCustomer = () => {
    const c = createCustomer({ name: nc.name, mobile, email: nc.email || undefined, address: nc.address, city: nc.city, pincode: nc.pincode })
    setCustomerId(c.id)
    setNewCust(false)
    setAddingProduct(true)
    toast('Customer created')
  }
  const saveProduct = () => {
    const a = addAsset({ customerId: customerId!, productId: np.productId, serial: np.serial || undefined, dop: new Date(np.dop).toISOString(), dealer: np.dealer })
    setAssetId(a.id)
    setAddingProduct(false)
    if (!np.serial) toast('Serial not captured — technician will record it at the visit', 'info')
  }
  const submit = () => {
    if (!sc) return
    const r = createTicket({ customerId: customerId!, assetId: assetId!, callType, source, priority, symptom, description, scId: sc.id })
    if ('duplicate' in r) { setDup({ id: r.duplicate.id, number: r.duplicate.number }); return }
    toast(`Ticket ${r.number} created and assigned to ${sc.name}`)
    navigate(`/app/tickets/${r.id}`)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Register ticket" subtitle="Find customer by mobile → select product → call details. The warranty and service center are worked out automatically." />
      <ol className="mb-6 grid grid-cols-3 gap-1.5 sm:gap-2">
        {['Customer', 'Product', 'Call details'].map((s, i) => (
          <li key={s} aria-current={step === i + 1 ? 'step' : undefined} className={clsx('flex items-center gap-1.5 rounded-lg border px-1.5 py-2 text-xs sm:gap-2 sm:px-3 sm:text-sm', step > i + 1 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : step === i + 1 ? 'border-brand-300 bg-brand-50 font-medium text-brand-700' : 'border-slate-200 bg-white text-slate-400')}>
            <span className={clsx('flex size-5 shrink-0 items-center justify-center rounded-full text-xs', step > i + 1 ? 'bg-emerald-500 text-white' : step === i + 1 ? 'bg-brand-600 text-white' : 'bg-slate-200')}>{step > i + 1 ? <Check size={12} /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <div className="space-y-4">
        {!customer && ['Admin', 'Call Center'].includes(role) && callbacks.length > 0 && (
          <Card title="Pending callbacks">
            <ul className="divide-y divide-slate-100">
              {callbacks.map((callback) => (
                <li key={callback.mobile} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{callback.mobile} · {callback.source} · {fmtDateTime(callback.requestedAt)}</span>
                  <button className="btn-secondary" onClick={() => { setMobile(callback.mobile); setNewCust(false) }}>Use number</button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {/* Step 1 */}
        <Card title="1 · Customer">
          {customer ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{customer.name}</p>
                <p className="text-sm text-slate-500">{customer.mobile} · {customer.address}, {customer.city} – {customer.pincode}</p>
              </div>
              <button className="btn-ghost text-xs" onClick={() => { setCustomerId(null); setAssetId(null) }}>Change</button>
            </div>
          ) : (
            <>
              <div className="relative max-w-md">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className="input pl-9" placeholder="Customer mobile number" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} autoFocus />
              </div>
              {matches.length > 0 && (
                <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[#f8fafc]" onClick={() => setCustomerId(c.id)}>
                        <div><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-slate-500">{c.mobile} · {c.city} {c.pincode}</p></div>
                        <Badge>{assets.filter((a) => a.customerId === c.id).length} products</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {mobile.length === 10 && matches.length === 0 && !newCust && (
                <div className="mt-3 flex items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                  No customer with this number.
                  <button className="btn-primary py-1.5" onClick={() => setNewCust(true)}><UserPlus size={14} /> Create customer</button>
                </div>
              )}
              {mobile.length < 10 && <p className="mt-2 text-xs text-slate-400">Try a number from the demo data, e.g. {customers[0].mobile}</p>}
              {newCust && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label="Full name"><input className="input" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} /></Field>
                  <Field label="Email (optional)"><input className="input" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} /></Field>
                  <Field label="Address"><input className="input" value={nc.address} onChange={(e) => setNc({ ...nc, address: e.target.value })} /></Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="City"><select className="input" value={nc.city} onChange={(e) => { const m: Record<string, string> = { Pune: '411001', Mumbai: '400001', 'Delhi NCR': '110001', Bengaluru: '560001', Hyderabad: '500001', Chennai: '600001' }; setNc({ ...nc, city: e.target.value, pincode: m[e.target.value] }) }}>{['Pune', 'Mumbai', 'Delhi NCR', 'Bengaluru', 'Hyderabad', 'Chennai'].map((c) => <option key={c}>{c}</option>)}</select></Field>
                    <Field label="Pincode"><input className="input" value={nc.pincode} onChange={(e) => setNc({ ...nc, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></Field>
                  </div>
                  <div className="sm:col-span-2"><button className="btn-primary" disabled={!nc.name || !nc.address || nc.pincode.length !== 6} onClick={saveCustomer}>Save customer</button></div>
                </div>
              )}
            </>
          )}
        </Card>

        {/* Step 2 */}
        {customer && (
          <Card title="2 · Product" actions={!addingProduct && <button className="btn-ghost text-xs" onClick={() => { setAddingProduct(true); setAssetId(null) }}><Plus size={14} /> Add new product</button>}>
            {!addingProduct && (
              <div className="grid gap-3 sm:grid-cols-2">
                {custAssets.length === 0 && <p className="text-sm text-slate-500">No products registered. Add one.</p>}
                {custAssets.map((a) => {
                  const p = lookup.product(a.productId)!
                  const w = productWarranty(a, ctx)
                  return (
                    <button key={a.id} onClick={() => setAssetId(a.id)} className={clsx('rounded-lg border p-3 text-left transition', assetId === a.id ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300')}>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.code} · Serial {a.serial ?? '—'} · DOP {fmtDate(a.dop)}</p>
                      <div className="mt-2"><WarrantyBadge s={w.status} /></div>
                    </button>
                  )
                })}
              </div>
            )}
            {addingProduct && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Brand"><select className="input" value={np.brandId} onChange={(e) => { const c = categories.find((x) => x.brandId === e.target.value)!; setNp({ ...np, brandId: e.target.value, categoryId: c.id, productId: '' }) }}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
                <Field label="Category"><select className="input" value={np.categoryId} onChange={(e) => setNp({ ...np, categoryId: e.target.value, productId: '' })}>{categories.filter((c) => c.brandId === np.brandId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                <Field label="Product / model"><select className="input" value={np.productId} onChange={(e) => setNp({ ...np, productId: e.target.value })}><option value="">Select…</option>{products.filter((p) => p.categoryId === np.categoryId).map((p) => <option key={p.id} value={p.id}>{p.name.replace(/^\S+ /, '')}</option>)}</select></Field>
                <Field label="Serial number (optional at registration)"><input className="input" value={np.serial} onChange={(e) => setNp({ ...np, serial: e.target.value })} /></Field>
                <Field label="Date of purchase"><input type="date" className="input" value={np.dop} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setNp({ ...np, dop: e.target.value })} /></Field>
                <Field label="Purchased from"><input className="input" value={np.dealer} onChange={(e) => setNp({ ...np, dealer: e.target.value })} /></Field>
                {np.productId && <p className="text-xs text-slate-500 sm:col-span-3">Standard warranty from the product master: <b>{lookup.product(np.productId)?.warrantyMonths} months</b>. Installation is {lookup.product(np.productId)?.installChargeable ? 'chargeable' : 'free (claimable by ASC)'}.</p>}
                <div className="flex gap-2 sm:col-span-3">
                  <button className="btn-primary" disabled={!np.productId} onClick={saveProduct}>Add product</button>
                  {custAssets.length > 0 && <button className="btn-secondary" onClick={() => setAddingProduct(false)}>Cancel</button>}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Step 3 */}
        {customer && asset && product && (
          <Card title="3 · Call details">
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Call type"><select className="input" value={callType} onChange={(e) => { const c = e.target.value as CallType; setCallType(c); setSymptom(SYMPTOMS[c][0]) }}>{(Object.keys(SYMPTOMS) as CallType[]).map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Symptom / request"><select className="input" value={symptom} onChange={(e) => setSymptom(e.target.value)}>{SYMPTOMS[callType].map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Priority"><select className="input" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{(['Low', 'Normal', 'High', 'Critical'] as Priority[]).map((p) => <option key={p}>{p}</option>)}</select></Field>
              <Field label="Source"><select className="input" value={source} onChange={(e) => setSource(e.target.value as Source)}>{(['Call Center', 'WhatsApp', 'Voice Bot', 'Website', 'Dealer Portal'] as Source[]).map((s) => <option key={s}>{s}</option>)}</select></Field>
              <div className="sm:col-span-4"><Field label="Description"><textarea className="input h-20" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Customer's words, preferred time, landmarks…" /></Field></div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="label">Warranty (auto)</p>
                <WarrantyBadge s={productWarranty(asset, ctx).status} />
                <p className="mt-1 text-xs text-slate-500">Covered until {fmtDate(productWarranty(asset, ctx).until)}</p>
              </div>
              <div className={clsx('rounded-lg border p-3', sc ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50')}>
                <p className="label">Service center (auto-routed)</p>
                {sc ? (
                  <><p className="flex items-center gap-1.5 text-sm font-medium"><Building2 size={14} /> {sc.name}</p><p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600"><MapPin size={12} /> Pincode {customer.pincode} × {lookup.category(product.categoryId)?.name} → {sc.code}</p></>
                ) : <p className="flex items-center gap-1.5 text-sm text-rose-700"><AlertTriangle size={14} /> No ASC mapped for this pincode × category</p>}
              </div>
            </div>
            {dup && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
                <span><AlertTriangle size={14} className="mr-1 inline" /> Duplicate check: open ticket <b>{dup.number}</b> already exists for this product and call type.</span>
                <Link to={`/app/tickets/${dup.id}`} className="btn-secondary py-1.5">Open existing</Link>
              </div>
            )}
            <div className="mt-4 flex justify-end"><button className="btn-primary px-5" disabled={!sc} onClick={submit}>Create ticket</button></div>
          </Card>
        )}
      </div>
    </div>
  )
}
