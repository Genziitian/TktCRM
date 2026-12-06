import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { CheckCheck, Send, Bot, Play, CheckCircle2, Circle, Loader2, RotateCcw, Ticket as TicketIcon, BellRing, UserX, XCircle } from 'lucide-react'
import { useStore, lookup } from '../../store/store'
import { routeServiceCenter } from '../../data/seed'
import { Badge, PageHeader, Tabs } from '../../components/ui'
import type { CallType, Source } from '../../data/types'

type Msg = { from: 'bot' | 'user'; text: string; options?: string[] }
type Ctx = { step: string; mobile?: string; otp?: string; customerId?: string; assetId?: string; dupId?: string }
type Outcome =
  | { kind: 'ticket'; id: string; number: string; sc: string }
  | { kind: 'followup'; id: string; number: string }
  | { kind: 'declined'; id: string; number: string }
  | { kind: 'unregistered'; mobile: string }

const BOT_CALLTYPES: CallType[] = ['Installation', 'Complaint', 'Demo']

// ---------- scenario definitions ----------
type Params = { mobile: string; assetIndex: number; callType: CallType; customer?: string; product?: string }
interface Scenario {
  id: string
  title: string
  desc: string
  tone: 'emerald' | 'sky' | 'violet' | 'amber' | 'slate' | 'rose'
  pick: () => Params | null
  steps: { label: string; input: (p: Params, ctx: Ctx) => string }[]
}

const isOpen = (s: string) => s !== 'Closed' && s !== 'Cancelled'

function pickFresh(callType: CallType, filter?: (productId: string) => boolean): Params | null {
  const { customers, assets, tickets, serviceCenters } = useStore.getState()
  const open = new Set(tickets.filter((t) => isOpen(t.status) && t.callType === callType).map((t) => t.assetId))
  for (const c of [...customers].sort(() => Math.random() - 0.5)) {
    const mine = assets.filter((a) => a.customerId === c.id)
    const idx = mine.findIndex((a) => {
      const product = lookup.product(a.productId)
      return product && !open.has(a.id) && (!filter || filter(product.id))
        && routeServiceCenter(c.pincode, product.categoryId, serviceCenters)
    })
    if (idx >= 0) return { mobile: c.mobile, assetIndex: idx + 1, callType, customer: c.name, product: lookup.product(mine[idx].productId)?.name }
  }
  return null
}
function pickDuplicate(): Params | null {
  const { customers, assets, tickets } = useStore.getState()
  const t = tickets.find((x) => isOpen(x.status) && BOT_CALLTYPES.includes(x.callType))
  if (!t) return null
  const c = customers.find((x) => x.id === t.customerId)!
  const idx = assets.filter((a) => a.customerId === c.id).findIndex((a) => a.id === t.assetId)
  return { mobile: c.mobile, assetIndex: idx + 1, callType: t.callType, customer: c.name, product: lookup.product(assets.find((a) => a.id === t.assetId)!.productId)?.name }
}

const verifySteps = [
  { label: 'Customer shares registered mobile number', input: (p: Params) => p.mobile },
  { label: 'Customer enters the demo OTP', input: (_: Params, c: Ctx) => c.otp ?? '' },
]
const SCENARIOS: Scenario[] = [
  {
    id: 'complaint', title: 'New complaint', tone: 'emerald',
    desc: 'Registered customer reports a fault. A ticket is created and auto-routed by pincode × category.',
    pick: () => pickFresh('Complaint'),
    steps: [...verifySteps, { label: 'Selects product from registered assets', input: (p) => String(p.assetIndex) }, { label: 'Chooses "Complaint" → ticket created & routed', input: () => 'Complaint' }],
  },
  {
    id: 'install', title: 'Installation request', tone: 'sky',
    desc: 'New water purifier installation. Installation is free, so the closed ticket becomes a service-center claim.',
    pick: () => pickFresh('Installation', (pid) => {
      const product = lookup.product(pid)
      return product?.categoryId === 'c4' && !product.installChargeable
    }),
    steps: [...verifySteps, { label: 'Selects the new purifier', input: (p) => String(p.assetIndex) }, { label: 'Chooses "Installation" → ticket created', input: () => 'Installation' }],
  },
  {
    id: 'demo', title: 'Product demo', tone: 'violet',
    desc: 'Customer asks for a demo of an appliance they already own.',
    pick: () => pickFresh('Demo'),
    steps: [...verifySteps, { label: 'Selects product', input: (p) => String(p.assetIndex) }, { label: 'Chooses "Demo" → ticket created', input: () => 'Demo' }],
  },
  {
    id: 'dup-yes', title: 'Duplicate → follow-up', tone: 'amber',
    desc: 'Customer chases a request that is already open. No duplicate ticket. A follow-up reminder goes to the ASC instead.',
    pick: pickDuplicate,
    steps: [...verifySteps, { label: 'Selects same product', input: (p) => String(p.assetIndex) }, { label: 'Same call type → duplicate check hits', input: (p) => p.callType }, { label: 'Customer says "Yes" → reminder raised on existing ticket', input: () => 'Yes' }],
  },
  {
    id: 'dup-no', title: 'Duplicate → declines', tone: 'slate',
    desc: 'Customer finds the request is already open and declines a reminder. The chat closes with no change.',
    pick: pickDuplicate,
    steps: [...verifySteps, { label: 'Selects same product', input: (p) => String(p.assetIndex) }, { label: 'Same call type → duplicate check hits', input: (p) => p.callType }, { label: 'Customer says "No" → chat closed', input: () => 'No' }],
  },
  {
    id: 'wrong-otp', title: 'Wrong OTP, then retry', tone: 'rose',
    desc: 'Customer mistypes the OTP. The bot refuses, then accepts the correct OTP and registers the complaint.',
    pick: () => pickFresh('Complaint'),
    steps: [
      verifySteps[0],
      { label: 'Enters wrong OTP → rejected', input: () => '0000' },
      { label: 'Re-enters correct OTP → verified', input: (_, c) => c.otp ?? '' },
      { label: 'Selects product', input: (p) => String(p.assetIndex) },
      { label: 'Chooses "Complaint" → ticket created', input: () => 'Complaint' },
    ],
  },
  {
    id: 'unregistered', title: 'Unregistered number', tone: 'slate',
    desc: 'Mobile number not found in the CRM. The bot hands off to the call center to register the customer.',
    pick: () => {
      const { customers, callbacks } = useStore.getState()
      const known = new Set([...customers.flatMap((c) => [c.mobile, c.altMobile]), ...callbacks.map((c) => c.mobile)])
      let m = ''
      do m = `90000${Math.floor(10000 + Math.random() * 89999)}`
      while (known.has(m))
      return { mobile: m, assetIndex: 1, callType: 'Complaint' }
    },
    steps: [
      { ...verifySteps[0], label: 'Customer shares their mobile number' },
      { ...verifySteps[1], label: 'OTP verified → callback added to the call-center queue' },
    ],
  },
]

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function ChannelSimulator() {
  const createTicket = useStore((s) => s.createTicket)
  const addReminder = useStore((s) => s.addReminder)
  const requestCallback = useStore((s) => s.requestCallback)
  const [channel, setChannel] = useState<Source>('WhatsApp')
  const welcome = (ch: Source): Msg => ({ from: 'bot', text: `👋 Welcome to Throughline Care${ch === 'Voice Bot' ? ' (IVR)' : ''}! Please share your registered 10-digit mobile number.` })
  const [msgs, setMsgs] = useState<Msg[]>([welcome('WhatsApp')])
  const [input, setInput] = useState('')
  const ctxRef = useRef<Ctx>({ step: 'mobile' })
  const [active, setActive] = useState<{ id: string; params: Params; done: number } | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [playing, setPlaying] = useState(false)
  const runId = useRef(0)
  const chatRef = useRef<HTMLDivElement>(null)
  useEffect(() => () => { runId.current++ }, [])

  const push = (...m: Msg[]) => {
    setMsgs((p) => [...p, ...m])
    setTimeout(() => chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' }), 30)
  }
  const setCtx = (c: Ctx) => { ctxRef.current = c }
  const restart = (ch: Source) => {
    runId.current++
    setPlaying(false)
    setChannel(ch)
    setMsgs([welcome(ch)])
    setCtx({ step: 'mobile' })
    setActive(null)
    setOutcome(null)
    setInput('')
  }

  const handle = (text: string) => {
    const ctx = ctxRef.current
    const { customers, assets, serviceCenters, tickets } = useStore.getState()
    push({ from: 'user', text })
    setInput('')
    if (ctx.step === 'mobile') {
      if (!/^\d{10}$/.test(text)) return push({ from: 'bot', text: 'Please enter a valid 10-digit mobile number.' })
      const otp = String(1000 + Math.floor(Math.random() * 9000))
      setCtx({ step: 'otp', mobile: text, otp })
      return push({ from: 'bot', text: `🔐 We've sent an OTP to ${text}. Please enter it here.\n(Demo OTP: ${otp})` })
    }
    if (ctx.step === 'otp') {
      if (text !== ctx.otp) return push({ from: 'bot', text: '❌ Incorrect OTP, please try again.' })
      const c = customers.find((x) => x.mobile === ctx.mobile || x.altMobile === ctx.mobile)
      if (!c) {
        requestCallback(ctx.mobile!, channel)
        setCtx({ step: 'done' })
        setOutcome({ kind: 'unregistered', mobile: ctx.mobile! })
        return push({ from: 'bot', text: '🙏 We could not find this number in our records. A callback request has been added to the call-center queue.' })
      }
      const mine = assets.filter((a) => a.customerId === c.id)
      setCtx({ ...ctx, step: 'asset', customerId: c.id })
      return push({ from: 'bot', text: `✅ Verified. Hi ${c.name.split(' ')[0]}! Which product do you need help with?`, options: mine.map((a, i) => `${i + 1}. ${lookup.product(a.productId)?.name}`) })
    }
    if (ctx.step === 'asset') {
      const mine = assets.filter((a) => a.customerId === ctx.customerId)
      const a = mine[Number(text.split('.')[0]) - 1]
      if (!a) return push({ from: 'bot', text: 'Please choose a number from the list.' })
      setCtx({ ...ctx, step: 'type', assetId: a.id })
      return push({ from: 'bot', text: 'What service do you need?', options: BOT_CALLTYPES })
    }
    if (ctx.step === 'type') {
      const ct = BOT_CALLTYPES.find((x) => text.toLowerCase() === x.toLowerCase())
      if (!ct) return push({ from: 'bot', text: 'Please choose Installation, Complaint or Demo.' })
      const c = customers.find((x) => x.id === ctx.customerId)!
      const a = assets.find((x) => x.id === ctx.assetId)!
      const p = lookup.product(a.productId)!
      const duplicate = tickets.find((t) => t.assetId === a.id && t.callType === ct && isOpen(t.status))
      if (duplicate) {
        setCtx({ ...ctx, step: 'followup', dupId: duplicate.id })
        return push({ from: 'bot', text: `ℹ️ You already have an open request ${duplicate.number} (${duplicate.status}). Shall we send a follow-up reminder to the service center?`, options: ['Yes', 'No'] })
      }
      const sc = routeServiceCenter(c.pincode, p.categoryId, serviceCenters)
      if (!sc) return push({ from: 'bot', text: 'We could not find a service center for this product at your pincode. Please contact the call center.', options: BOT_CALLTYPES })
      const r = createTicket({ customerId: c.id, assetId: a.id, callType: ct, source: channel, priority: 'Normal', symptom: ct === 'Complaint' ? 'Not working / dead' : ct === 'Installation' ? 'New installation request' : 'Product demo requested', description: `Registered via ${channel} bot`, scId: sc.id })
      if ('duplicate' in r) return
      setCtx({ step: 'done' })
      setOutcome({ kind: 'ticket', id: r.id, number: r.number, sc: sc.name })
      return push({ from: 'bot', text: `🎫 Request ${r.number} registered! ${sc.name} will contact you to fix an appointment. You'll receive an OTP to confirm the visit date.` })
    }
    if (ctx.step === 'followup') {
      const dup = useStore.getState().tickets.find((t) => t.id === ctx.dupId)!
      const reply = text.toLowerCase()
      if (reply !== 'yes' && reply !== 'no') return push({ from: 'bot', text: 'Please choose Yes or No.', options: ['Yes', 'No'] })
      if (reply === 'yes') {
        addReminder(dup.id, new Date(Date.now() + 3_600_000).toISOString(), `Customer follow-up via ${channel}`)
        setOutcome({ kind: 'followup', id: dup.id, number: dup.number })
        push({ from: 'bot', text: '🔔 Follow-up reminder raised to the service center. Thank you!' })
      } else {
        setOutcome({ kind: 'declined', id: dup.id, number: dup.number })
        push({ from: 'bot', text: 'Okay! Chat closed. Type anything to start again.' })
      }
      return setCtx({ step: 'done' })
    }
    if (ctx.step === 'done') restart(channel)
  }

  const play = async (s: Scenario) => {
    restart(channel)
    const params = s.pick()
    if (!params) return push({ from: 'bot', text: 'No matching demo data is available for this scenario.' })
    const id = ++runId.current
    setActive({ id: s.id, params, done: 0 })
    setPlaying(true)
    await sleep(700)
    for (let i = 0; i < s.steps.length; i++) {
      if (runId.current !== id) return
      const text = s.steps[i].input(params, ctxRef.current)
      // "type" the message into the composer
      for (let k = 1; k <= text.length; k++) {
        if (runId.current !== id) return
        setInput(text.slice(0, k))
        await sleep(Math.max(18, 220 / text.length))
      }
      await sleep(250)
      if (runId.current !== id) return
      handle(text)
      setActive({ id: s.id, params, done: i + 1 })
      await sleep(1100)
    }
    if (runId.current === id) setPlaying(false)
  }

  const scenario = SCENARIOS.find((s) => s.id === active?.id)

  return (
    <div>
      <PageHeader title="Channel simulator" subtitle="Play a dummy flow for each use case, or chat manually" actions={<button className="btn-secondary" onClick={() => restart(channel)}><RotateCcw size={16} /> Reset chat</button>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div>
          <Tabs<Source> value={channel} onChange={restart} tabs={[{ id: 'WhatsApp', label: 'WhatsApp' }, { id: 'Website', label: 'Website bot' }, { id: 'Voice Bot', label: 'Voice bot (IVR)' }]} />
          <div className="mx-auto flex h-[600px] w-full max-w-[380px] flex-col overflow-hidden rounded-[2rem] border-8 border-slate-800 bg-[#efeae2] shadow-xl">
            <div className={clsx('flex items-center gap-2 px-4 py-3 text-white', channel === 'WhatsApp' ? 'bg-[#075e54]' : channel === 'Website' ? 'bg-brand-600' : 'bg-slate-700')}>
              <Bot size={20} /><div><p className="text-sm font-semibold">Throughline Care</p><p className="text-[11px] opacity-80">{channel === 'Voice Bot' ? 'IVR speech-to-text transcript' : playing ? 'typing…' : 'online'}</p></div>
            </div>
            <div ref={chatRef} className="flex-1 space-y-2 overflow-y-auto p-3">
              {msgs.map((m, i) => (
                <div key={i} className={clsx('flex', m.from === 'user' ? 'justify-end' : 'justify-start')}>
                  <div className={clsx('max-w-[85%] rounded-lg px-3 py-2 text-sm wrap-anywhere shadow-sm', m.from === 'user' ? 'bg-[#d9fdd3]' : 'bg-white')}>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.options && <div className="mt-2 flex flex-col gap-1">{m.options.map((o) => <button key={o} disabled={playing} className="rounded border border-sky-200 px-2 py-1 text-left text-xs text-sky-700 hover:bg-sky-50 disabled:opacity-60" onClick={() => handle(o)}>{o}</button>)}</div>}
                    {m.from === 'user' && <CheckCheck size={12} className="ml-auto mt-0.5 text-sky-500" />}
                  </div>
                </div>
              ))}
            </div>
            <form className="flex gap-2 bg-white p-2" onSubmit={(e) => { e.preventDefault(); if (input.trim() && !playing) handle(input.trim()) }}>
              <input className="input rounded-full" value={input} disabled={playing} onChange={(e) => setInput(e.target.value)} placeholder="Type a message" />
              <button disabled={playing} className="rounded-full bg-[#075e54] p-2.5 text-white disabled:opacity-60" aria-label="Send"><Send size={16} /></button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                onClick={() => play(s)}
                className={clsx('card group p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md', active?.id === s.id && 'ring-2 ring-brand-400')}
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={s.tone}>{s.title}</Badge>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition group-hover:scale-110">
                    {active?.id === s.id && playing ? <Loader2 size={14} className="animate-spin" /> : <Play size={13} className="ml-0.5" />}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{s.desc}</p>
              </button>
            ))}
          </div>

          {scenario && active && (
            <div className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">{scenario.title} <span className="font-normal text-slate-500">· via {channel}</span></p>
                <p className="text-xs text-slate-500">{active.params.customer ? `${active.params.customer} · ${active.params.mobile}` : active.params.mobile}{active.params.product && ` · ${active.params.product}`}</p>
              </div>
              <ol className="mt-4 space-y-3">
                {scenario.steps.map((st, i) => {
                  const state = i < active.done ? 'done' : i === active.done && playing ? 'active' : 'todo'
                  return (
                    <li key={i} className="flex items-center gap-3 text-sm">
                      {state === 'done' ? <CheckCircle2 size={18} className="text-emerald-500" /> : state === 'active' ? <Loader2 size={18} className="animate-spin text-brand-600" /> : <Circle size={18} className="text-slate-300" />}
                      <span className={clsx(state === 'todo' ? 'text-slate-400' : 'text-slate-800', state === 'active' && 'font-medium')}>{st.label}</span>
                    </li>
                  )
                })}
              </ol>
              {outcome && !playing && <OutcomeCard o={outcome} />}
            </div>
          )}

          {!scenario && outcome && <div className="card p-5"><OutcomeCard o={outcome} /></div>}
        </div>
      </div>
    </div>
  )
}

function OutcomeCard({ o }: { o: Outcome }) {
  const base = 'mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ring-1'
  if (o.kind === 'ticket')
    return (
      <div className={clsx(base, 'bg-emerald-50 ring-emerald-200')}>
        <div className="flex items-center gap-3"><TicketIcon className="text-emerald-600" size={22} /><div><p className="text-sm font-semibold text-emerald-900">Ticket {o.number} created</p><p className="text-xs text-emerald-700">Auto-assigned to {o.sc} · SMS sent to customer</p></div></div>
        <Link to={`/app/tickets/${o.id}`} className="btn-primary py-1.5">Open ticket</Link>
      </div>
    )
  if (o.kind === 'followup')
    return (
      <div className={clsx(base, 'bg-amber-50 ring-amber-200')}>
        <div className="flex items-center gap-3"><BellRing className="text-amber-600" size={22} /><div><p className="text-sm font-semibold text-amber-900">No duplicate created. Reminder added to {o.number}</p><p className="text-xs text-amber-700">The service center is notified to call the customer back</p></div></div>
        <Link to={`/app/tickets/${o.id}`} className="btn-secondary py-1.5">View ticket</Link>
      </div>
    )
  if (o.kind === 'declined')
    return (
      <div className={clsx(base, 'bg-slate-50 ring-slate-200')}>
        <div className="flex items-center gap-3"><XCircle className="text-slate-500" size={22} /><div><p className="text-sm font-semibold text-slate-800">No duplicate created. Chat closed</p><p className="text-xs text-slate-500">Existing ticket {o.number} is unchanged</p></div></div>
        <Link to={`/app/tickets/${o.id}`} className="btn-secondary py-1.5">View ticket</Link>
      </div>
    )
  return (
    <div className={clsx(base, 'bg-rose-50 ring-rose-200')}>
      <div className="flex items-center gap-3"><UserX className="text-rose-600" size={22} /><div><p className="text-sm font-semibold text-rose-900">{o.mobile} not registered</p><p className="text-xs text-rose-700">Callback lead created for the call center to register the customer</p></div></div>
        <Link to={`/app/tickets/new?mobile=${o.mobile}`} className="btn-secondary py-1.5">Register in CRM</Link>
    </div>
  )
}
