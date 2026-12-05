import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './landing.css'
import { FeatureGrid, ProductStage } from './LandingShowcase'
import { AsciiField } from '../components/visual'
import DotWordmark from '../components/DotWordmark'
import FieldApp from './FieldApp'
import { Inbox, MapPin, CalendarCheck, Wrench, Package, ShieldCheck, Smile } from 'lucide-react'

/* ------------------------------------------------------------------ */
/* small building blocks                                               */
/* ------------------------------------------------------------------ */

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="13" fill="#0E1116" />
      <path className="tl-mark-line" d="M4.5 15.5c2.6-5 5-5 7.2-1.6 2.2 3.4 4.6 3.4 7.4-2.4" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="4.5" cy="15.5" r="1.6" fill="#94B9FB" />
      <circle cx="21.5" cy="10.2" r="1.6" fill="#94B9FB" />
    </svg>
  )
}

const Arrow = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
const Check = ({ color = '#2B66E3' }: { color?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
const Icon = ({ d: path, color = '#2B66E3', size = 22 }: { d: string; color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
)
const FileIcon = () => <Icon d="M7 3h7l4 4v14H7zM14 3v4h4" color="#94B9FB" size={16} />

const ICONS = {
  calendar: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  phone: 'M7 3h10v18H7zM11 18h2',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  shield: 'M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6z',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 13h5M10 17h5',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M17 9v6',
  wifi: 'M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M12 19h.01',
}

/** Adds `is-in` to [data-reveal] and [data-io] elements as they scroll into view. */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }),
      { threshold: 0.16, rootMargin: '0px 0px -6% 0px' },
    )
    el.querySelectorAll('[data-reveal],[data-io]').forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [root])
}

function CountUp({ to, prefix = '', suffix = '', duration = 1600 }: { to: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [v, setV] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration)
        setV(Math.round(to * (1 - Math.pow(1 - p, 4))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to, duration])
  return <span ref={ref}>{prefix}{v.toLocaleString('en-IN')}{suffix}</span>
}

function useCycle(length: number, ms: number) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % length), ms)
    return () => clearInterval(t)
  }, [length, ms])
  return i
}

function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <p className={`tl-eyebrow${dark ? ' on-dark' : ''}`}>{children}</p>
}

/* ------------------------------------------------------------------ */
/* content                                                             */
/* ------------------------------------------------------------------ */

const CHANNELS = [
  { label: 'Call center', path: 'M4 14v-2a8 8 0 0 1 16 0v2M3 14h4v6H3zM17 14h4v6h-4z' },
  { label: 'Chatbot', path: 'M4 5h16v11H9l-5 4z' },
  { label: 'WhatsApp', path: 'M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.2A8 8 0 1 1 20 11.5z' },
  { label: 'Voice bot', path: 'M9 3h6v11H9zM5 11a7 7 0 0 0 14 0M12 18v3' },
  { label: 'Dealers', path: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6' },
]

const HEADLINE: { w: string; em?: boolean }[] = [
  { w: 'Every' }, { w: 'service' }, { w: 'call,' }, { w: 'on' }, { w: 'one' }, { w: 'unbroken', em: true }, { w: 'line.' },
]

const STEP_META = [
  { icon: Inbox, tag: 'Duplicate check' },
  { icon: MapPin, tag: 'Pincode × product' },
  { icon: CalendarCheck, tag: 'OTP confirmed' },
  { icon: Wrench, tag: 'Works offline' },
  { icon: Package, tag: 'Stock first' },
  { icon: ShieldCheck, tag: 'Code checked' },
  { icon: Smile, tag: 'Happy or recovery' },
]
const STEPS = [
  ['Register', 'Five channels, one ticket. A repeat request folds into the open case instead of becoming a second one.'],
  ['Route', 'Pincode and product pick the service center, straight from your routing master. Gaps get flagged, never guessed.'],
  ['Schedule', 'The customer approves the visit date with an OTP. Move the date and they approve it again.'],
  ['Attend', 'The technician runs the job from the app: serial scan, photos, notes. It keeps working without signal.'],
  ['Resolve', 'Stock on hand goes first. Otherwise the job waits, in plain sight, at Parts Not Available.'],
  ['Validate', 'The customer’s closure code is checked. A wrong code means the job is not done.'],
  ['Close', 'Happy closes clean. Unhappy closes too, and opens a recovery case for head office.'],
]

const FOOTER_COLS: [string, [string, string][]][] = [
  ['Product', [['Omnichannel intake', '#platform'], ['Pincode routing', '#platform'], ['OTP appointments', '#lifecycle'], ['Spare parts & POs', '#inventory'], ['AMC & extended warranty', '#coverage'], ['Claims & payouts', '#coverage'], ['Pricing', '#pricing']]],
  ['Platform', [['Live CRM demo', '/signin'], ['Technician app', '#platform'], ['Channel simulator', '/signin?next=/app/channels'], ['Excel & SAP files', '#inventory'], ['Roles & access', '#control'], ['Training videos', '/signin?next=/app/training']]],
  ['Resources', [['The lifecycle', '#lifecycle'], ['Questions', '#faq'], ['Implementation guide', '#demo'], ['Closure codes explained', '#lifecycle'], ['Service glossary', '#faq'], ['Changelog', '#demo']]],
  ['Company', [['Book a demo', '#demo'], ['Contact', '#demo'], ['Careers', '#demo'], ['Partners', '#demo'], ['Trust & security', '#control'], ['Cookie preferences', '#demo']]],
]

const STATEMENT = 'When the call center, the service center and finance read the same ticket, the argument about what happened never starts.'

const ROLES = [
  ['Call center', 'Registers requests from every channel and follows each one to closure.'],
  ['Service center', 'Confirms visits, assigns technicians, spends stock and raises spare POs.'],
  ['Technician', 'Works the job in the app: parts used, photos, the customer’s code.'],
  ['Warehouse', 'Clears approved POs, records dispatch and trades files with SAP.'],
  ['Finance & audit', 'Checks company-funded work and moves claims through to payout.'],
  ['Administrator', 'Keeps masters, roles and policies current, with every change on record.'],
]

const CONFIG = [
  ['A new mandatory field at Job Done', '6 weeks'],
  ['A third approval level for costly spares', '1 quarter'],
  ['Tighter SLA for metro installations', '4 weeks'],
  ['A WhatsApp template for door-locked visits', '3 weeks'],
  ['Branch users see only two ticket types', '“Next release”'],
  ['A new column in the TAT report', '5 weeks'],
]

const PRICING_ITEMS = [
  'Every module: intake, routing, appointments, parts, AMC, extended warranty and claims',
  'All channels: call center, WhatsApp, IVR, web, app and partner API',
  'Technician app, offline-ready',
  'Excel and SAP file exchange',
  'Report builder and custom workflows',
  'Every user included: agents, service centers, technicians, dealers, auditors',
  'Cloud or private deployment',
  'Named success manager and on-site go-live support',
]

const FAQ = [
  ['Do we have to connect Throughline to SAP?', 'No. Plenty of companies don’t allow third-party systems near SAP, and you don’t need to. Throughline exports approved spare POs in your SAP upload format and imports the SAP status file back. Every row is checked, bad rows are rejected with a reason, and importing the same file twice changes nothing.'],
  ['How long does a configuration change take?', 'Most changes are a settings screen, not a release: statuses, mandatory fields, SLA rules, approval levels, message templates, report columns and role access. Anything that genuinely needs code comes with a turnaround we commit to in writing.'],
  ['Can we bring five years of ticket history?', 'Yes. We map your current statuses and call types, keep your old ticket numbers searchable, and run at least two rehearsal migrations with reconciliation reports before cutover.'],
  ['What stops a service center from faking a visit date?', 'The customer does. A visit only counts once the customer enters the OTP sent with that date. Every reschedule needs a fresh OTP, and on the morning of the visit the customer gets a one-tap “Are you home today?” message.'],
  ['Does the technician app need a signal?', 'No. Jobs, parts lists and closure steps are stored on the phone and sync as soon as there is a connection. Basements and rural routes are covered.'],
  ['Where is our data kept?', 'In India, encrypted at rest and in transit, following DPDP Act 2023 practice. SMS templates follow TRAI DLT rules.'],
]

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

/* Seven-step lifecycle: a rail that fills as each step takes its turn. */
function Lifecycle() {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const STEP_MS = 3200
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setActive(6); return }
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!running || paused) return
    const t = window.setTimeout(() => setActive((a) => (a + 1) % 7), active === 6 ? STEP_MS + 1400 : STEP_MS)
    return () => window.clearTimeout(t)
  }, [active, running, paused])
  const go = (i: number) => setActive(i)
  return (
    <div ref={ref} className="tl-lc" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} style={{ '--p': active / 6 } as CSSProperties}>
      <div className="tl-lc-rail" aria-hidden="true">
        <div className="tl-lc-line"><span /></div>
        {STEPS.map(([t], i) => (
          <span key={t} className={`tl-lc-node${i < active ? ' done' : ''}${i === active ? ' on' : ''}`}>
            {i < active ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : i + 1}
          </span>
        ))}
      </div>
      <ol className="tl-lc-steps">
        {STEPS.map(([t, x], i) => {
          const M = STEP_META[i]
          const state = i === active ? ' on' : i < active ? ' done' : ''
          return (
            <li key={t} className={`tl-lc-step${state}`} data-reveal style={d(120 + i * 80)}>
              <button type="button" onClick={() => go(i)} onFocus={() => go(i)} aria-current={i === active ? 'step' : undefined}>
                <span className="tl-lc-top">
                  <span className="tl-serif tl-lc-num">0{i + 1}</span>
                  <span className="tl-lc-icon"><M.icon size={17} strokeWidth={1.8} /></span>
                </span>
                <span className="tl-lc-title">{t}</span>
                <span className="tl-lc-text">{x}</span>
                <span className="tl-lc-tag">{M.tag}</span>
                {i === active && running && !paused && <span key={`p${active}`} className="tl-lc-progress" style={{ animationDuration: `${STEP_MS}ms` }} />}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLDivElement>(null)
  useReveal(root)
  const channel = useCycle(CHANNELS.length, 1700)
  const scan = useCycle(4, 1300)
  const [faq, setFaq] = useState<number | null>(0)

  useEffect(() => {
    document.title = 'Throughline · Field service CRM for appliance brands'
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,500&family=Inter:wght@400;500;600&display=swap'
    document.head.appendChild(link)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => art.current?.style.setProperty('--parallax', `${Math.min(window.scrollY, 1200) * 0.18}px`))
    }
    if (!reduce) window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); link.remove() }
  }, [])

  return (
    <div className="tl" ref={root}>
      {/* ============================ HERO ============================ */}
      <section id="top" aria-label="Hero" className="tl-hero">
        <div className="tl-hero-art" ref={art} aria-hidden="true">
          <img src="/landing/valley.jpg" alt="" className="tl-hero-img" />
        </div>
        <header className="tl-nav-wrap">
          <div className="tl-nav">
            <a href="#top" aria-label="Throughline home" className="tl-logo"><Mark /><span className="tl-logo-word">Throughline</span></a>
            <nav aria-label="Primary" className="tl-nav-links">
              <a href="#platform">Platform</a>
              <a href="#lifecycle">Lifecycle</a>
              <a href="#inventory">Inventory</a>
              <a href="#coverage">Coverage</a>
            </nav>
            <Link to="/signin" className="tl-nav-signin">Sign in</Link>
            <a href="#demo" className="tl-nav-cta">Book a demo</a>
          </div>
        </header>
        <div className="tl-hero-body">
          <h1 className="tl-serif tl-h1">
            {HEADLINE.map((h, i) => (
              <span key={i}>
                <span className="tl-word"><span style={d(120 + i * 70)}>{h.em ? <em>{h.w}</em> : h.w}</span></span>
                {i < HEADLINE.length - 1 && ' '}
              </span>
            ))}
          </h1>
          <p className="tl-hero-sub">
            Routed by pincode, confirmed by the customer, closed on their code. The service CRM for appliance brands and every service center behind them.
          </p>
          <div className="tl-hero-cta">
            <a href="#demo" className="tl-btn">Book a demo <Arrow /></a>
          </div>
          <div aria-label="Intake channels" className="tl-channels">
            {CHANNELS.map((c, i) => (
              <span key={c.label} className={`tl-channel${i === channel ? ' active' : ''}`}>
                <span className="tl-ping" />
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={c.path} /></svg>
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ PROOF ============================ */}
      <section className="tl-proof" aria-label="At a glance" data-io>
        <div className="tl-proof-grid">
          {[
            { k: 'Volume', n: <><CountUp to={50000} /><em>+</em></>, l: 'tickets a month on one brand’s line' },
            { k: 'Intake', n: <><CountUp to={5} duration={900} /><em className="arrow">→</em>1</>, l: 'channels landing in one ticket workspace' },
            { k: 'Approvals', n: <CountUp to={2} duration={900} />, l: 'sign-offs before any spare part ships' },
            { k: 'SAP', n: <CountUp to={0} duration={600} />, l: 'live connections needed. Files do the job.' },
          ].map((p, i) => (
            <div key={i} className="tl-proof-item" data-reveal style={d(i * 110)}>
              <span className="tl-proof-kicker"><i />{p.k}</span>
              <span className="tl-serif tl-proof-num">{p.n}</span>
              <span className="tl-proof-label">{p.l}</span>
            </div>
          ))}
        </div>
      </section>

      <ProductStage />

      {/* ============================ LIFECYCLE ============================ */}
      <section id="lifecycle" className="tl-life" data-io>
        <div className="tl-head" style={{ marginBottom: 0 }}>
          <div style={{ maxWidth: 680 }} data-reveal>
            <Eyebrow>The lifecycle</Eyebrow>
            <h2 className="tl-serif tl-h2" style={{ fontSize: 'clamp(40px, 4.8vw, 68px)', lineHeight: 1 }}>Seven steps. Not one of them taken on trust.</h2>
          </div>
          <p className="tl-lede" style={{ maxWidth: 430 }} data-reveal>
            Register, route, schedule, attend, resolve, validate, close. Each step writes to the ticket with a name and a time, so nobody rebuilds the story from screenshots.
          </p>
        </div>
        <Lifecycle />
      </section>

      {/* ============================ STATEMENT ============================ */}
      <section aria-label="Statement" className="tl-statement" data-io>
        <div className="tl-blue-bg" aria-hidden="true"><AsciiField variant="blobs" rows={60} cols={300} seed={23} className="tl-blue-ascii" /></div>
        <div className="tl-statement-body">
          <p className="tl-eyebrow tl-statement-eyebrow">One record</p>
          <h2 className="tl-serif">
            {STATEMENT.split(' ').map((w, i) => <span key={i}><span className="w" style={d(200 + i * 45)}>{w}</span> </span>)}
          </h2>
        </div>
      </section>

      {/* ============================ INTAKE & ROUTING ============================ */}
      <section id="platform" className="tl-wrap">
        <div className="tl-split">
          <div className="tl-split-copy" data-io>
            <Eyebrow>Intake &amp; routing</Eyebrow>
            <h2 className="tl-serif tl-h2" style={{ fontSize: 'clamp(38px, 4.2vw, 58px)' }}>The right service center, before anyone picks up a phone.</h2>
            <p className="tl-lede">Throughline reads pincode and product together. The same street can send a chimney to one partner and a water purifier to another, exactly as your routing master says.</p>
            <ul className="tl-list">
              {['Five channels land in one ticket workspace, each tagged with its source', 'Customers verify by OTP before a request is raised', 'An open case is matched first, so a reminder replaces a duplicate', 'Unmapped pincodes are flagged for a decision, never guessed'].map((t, i) => (
                <li key={t} className="tl-check" style={d(300 + i * 120)}><Check />{t}</li>
              ))}
            </ul>
          </div>
          <div className="tl-split-visual" data-reveal="right">
            <div className="tl-frame" data-io>
              <div className="tl-frame-head">
                <span>Routing master</span>
                <span className="tl-pill outline">Effective from 1 Dec 2026</span>
              </div>
              <div className="tl-inset" style={{ overflowX: 'auto', borderRadius: 16 }}>
                <table className="tl-table" style={{ minWidth: 520 }}>
                  <thead><tr><th>Pincode</th><th>Product</th><th>Service center</th><th>Status</th></tr></thead>
                  <tbody>
                    {[
                      ['560034', 'Chimney', 'Koramangala Chimney Care', 'Mapped'],
                      ['560034', 'Water purifier', 'HSR Aqua Service', 'Mapped'],
                      ['560034', 'Hob', 'Koramangala Chimney Care', 'Mapped'],
                      ['562125', 'Chimney', '—', 'Needs a rule'],
                    ].map((r, i) => (
                      <tr key={i} className={`tl-route-row${scan === i ? ' scan' : ''}`}>
                        <td className="tl-num" style={d(250 + i * 140)}>{r[0]}</td>
                        <td style={{ ...d(250 + i * 140), fontWeight: 500 }}>{r[1]}</td>
                        <td className="tl-route-sc" style={{ ...d(250 + i * 140), color: r[2] === '—' ? '#4A4F5C' : undefined }}>{r[2]}</td>
                        <td style={d(250 + i * 140)}><span className={`tl-pill ${r[3] === 'Mapped' ? 'neutral' : 'warn tl-pulse'}`}>{r[3]}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tl-route-foot"><span className="tl-ticker-dot" /> Checking each new request against 2,380 rules</div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ FEATURE GRID ============================ */}
      <FeatureGrid />

      {/* ============================ TECHNICIAN APP ============================ */}
      <FieldApp />

      {/* ============================ INVENTORY & SAP ============================ */}
      <section id="inventory" className="tl-dark tl-blue">
        <div className="tl-blue-bg" aria-hidden="true"><AsciiField variant="band" rows={90} cols={300} seed={31} className="tl-blue-ascii" /></div>
        <div className="tl-dark-inner">
          <div className="tl-head" style={{ marginBottom: 0 }}>
            <div style={{ maxWidth: 700 }} data-reveal>
              <Eyebrow dark>Spare parts &amp; SAP</Eyebrow>
              <h2 className="tl-serif tl-h2" style={{ fontSize: 'clamp(38px, 4.6vw, 64px)', lineHeight: 1 }}>Every part accounted for. Every file SAP accepts.</h2>
            </div>
            <p className="tl-lede tl-blue-lede" style={{ maxWidth: 420 }} data-reveal>Service centers spend stock on hand first. The shortfall goes on a spare PO, and every approval, receipt and use is its own audit entry.</p>
          </div>

          <div className="tl-grid-2">
            <article className="tl-night" data-reveal style={d(0)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}><h3>Reconciliation</h3><span className="tl-night-pill">Koramangala Chimney Care</span></div>
              <div style={{ overflowX: 'auto' }}>
                <table className="tl-night-table" style={{ minWidth: 360 }}>
                  <thead><tr><th>Part</th><th className="r">On hand</th><th className="r">Reserved</th><th className="r">Available</th></tr></thead>
                  <tbody>
                    <tr><td>Motor assembly</td><td className="r"><CountUp to={3} /></td><td className="r"><CountUp to={1} /></td><td className="r tl-avail"><CountUp to={2} /></td></tr>
                    <tr><td>Baffle filter</td><td className="r"><CountUp to={12} /></td><td className="r"><CountUp to={4} /></td><td className="r tl-avail"><CountUp to={8} /></td></tr>
                    <tr><td>Suction blower</td><td className="r"><CountUp to={1} /></td><td className="r"><CountUp to={1} /></td><td className="r tl-avail">0</td></tr>
                    <tr><td>Control PCB</td><td className="r">0</td><td className="r">0</td><td className="r"><span className="tl-pill" style={{ color: '#fff', background: '#2B66E3' }}>On PO-3318</span></td></tr>
                  </tbody>
                </table>
              </div>
            </article>
            <article className="tl-night" data-reveal style={d(120)}>
              <h3>One job, two units</h3>
              <ol className="tl-ledger" data-io>
                {[
                  <>Technician requests <strong>2</strong> motor assemblies</>,
                  <><strong>1</strong> reserved from stock, <strong>1</strong> ordered on a spare PO</>,
                  <>PO approved, goods receipt recorded once</>,
                  <>Both used: <strong>2</strong> consumed, <strong>0</strong> left reserved for the job</>,
                ].map((t, i) => <li key={i} style={d(300 + i * 350)}><span className="n">0{i + 1}</span><span style={{ flex: 1 }}>{t}</span></li>)}
              </ol>
            </article>
          </div>

          <article className="tl-night" data-reveal>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h3>Two signatures before a part ships</h3>
              <span className="tl-night-pill">PO-BLR-03318 · Control PCB</span>
            </div>
            <div className="tl-chain" data-io>
              <div className="tl-chain-line"><span /></div>
              {[['Raised', 'Service center'], ['L1', 'Branch'], ['L2', 'Manager'], ['Dispatched', 'Warehouse'], ['GRN', 'Service center']].map(([a, b], i) => (
                <div key={a} className="tl-chain-step"><span className="c" style={d(300 + i * 380)}>{i + 1}</span><b>{a}</b>{b}</div>
              ))}
            </div>
          </article>

          <article className="tl-night" data-reveal style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 28, alignItems: 'center' }}>
            <div style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3>SAP, by approved file</h3>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--muted)' }}>Authorized staff download and upload files. No fragile live link, no IT exception to fight for. Importing the same file twice leaves recorded movements untouched.</p>
            </div>
            <div className="tl-files" style={{ flex: '2 1 520px', minWidth: 0 }}>
              <span className="tl-file"><FileIcon />spare_po_2026-12-04.csv</span>
              <svg className="tl-flow-arrow" width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="#6497F6" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M2 10h22" /><path d="M18 4l6 6-6 6" style={{ strokeDasharray: 'none', animation: 'none' }} /></svg>
              <span className="tl-file sap">SAP</span>
              <svg className="tl-flow-arrow" width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="#6497F6" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M2 10h22" /><path d="M18 4l6 6-6 6" style={{ strokeDasharray: 'none', animation: 'none' }} /></svg>
              <span className="tl-file"><FileIcon />goods_receipt_2026-12-05.csv</span>
              <span className="tl-file err">Row 14 rejected · PO-3321 unchanged</span>
            </div>
          </article>
        </div>
      </section>

      {/* ============================ COVERAGE ============================ */}
      <section id="coverage" className="tl-wrap" style={{ paddingTop: 112 }}>
        <div className="tl-head">
          <div style={{ maxWidth: 720 }} data-reveal>
            <Eyebrow>Coverage &amp; reimbursement</Eyebrow>
            <h2 className="tl-serif tl-h2" style={{ fontSize: 'clamp(38px, 4.6vw, 64px)', lineHeight: 1 }}>Every layer of cover, on its own clock.</h2>
          </div>
          <p className="tl-lede" style={{ maxWidth: 420 }} data-reveal>Product warranty, part warranty, AMC and extended warranty each keep their own master and dates. One expiry never hides another, and payouts follow the audit.</p>
        </div>
        <div className="tl-grid-2">
          <article className="tl-card" data-reveal data-io style={{ gap: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Chimney · installed Dec 2023</h3><span style={{ fontSize: 12, color: '#4A4F5C' }}>Today: Dec 2026</span></div>
            <div className="tl-bars" style={{ marginTop: 14 }}>
              <div className="tl-today" aria-hidden="true" />
              {[
                { l: 'Comprehensive warranty · 2 years · ended', w: '40%', cls: 'ended', bold: false },
                { l: 'Motor warranty · 5 years · active', w: '100%', cls: '', bold: true },
                { l: 'Extended warranty · +1 year · ended', w: '20%', left: '40%', cls: 'ended', bold: false },
                { l: 'AMC · Jan 2026 to Jan 2027 · active', w: '20%', left: '41.7%', cls: 'rust', bold: true },
              ].map((b, i) => (
                <div key={i} className="tl-bar">
                  <span className="tl-bar-label" style={{ fontWeight: b.bold ? 500 : 400, color: b.bold ? undefined : '#4A4F5C' }}>{b.l}</span>
                  <div className="tl-bar-track"><span className={`tl-bar-fill ${b.cls}`} style={{ '--w': b.w, '--l': b.left ?? '0', ...d(300 + i * 250) } as CSSProperties} /></div>
                </div>
              ))}
              <div className="tl-years"><span>2023</span><span>2024</span><span>2025</span><span>2026</span><span>2027</span><span>2028</span></div>
            </div>
            <div className="tl-inset tl-check" style={{ padding: '14px 16px', fontSize: 15 }}><Check /><span>A motor fault today is still free. The 5-year motor warranty outlives the 2-year comprehensive cover, and the AMC covers the visit.</span></div>
          </article>
          <article className="tl-card" data-reveal style={{ gap: 18, ...d(120) }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Service-center payout</h3>
            <div className="tl-inset" data-io>
              {[
                ['Water purifier installation', 'Free to the customer', 'Eligible after audit', 'ink'],
                ['Chimney installation', 'Paid by the customer', 'No company payout', 'neutral'],
                ['Motor replacement', 'Under motor warranty', 'Claim after closure', 'rust'],
                ['AMC maintenance visit', 'Scheduled every 6 months', 'Billed monthly', 'neutral'],
              ].map(([a, b, c, t], i) => (
                <div key={a} className="tl-payout-row" style={d(250 + i * 160)}><div><div style={{ fontWeight: 500 }}>{a}</div><small>{b}</small></div><span className={`tl-pill ${t}`} style={{ padding: '5px 12px' }}>{c}</span></div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: 14, color: '#4A4F5C' }}>Closed, company-funded jobs are audited, turned into claim lines from your rate card, and rolled into one monthly bill per service center.</p>
          </article>
        </div>
        <div className="tl-amc">
          {[
            { b: 'AMC that schedules itself', s: 'Pick 2, 4 or 6 visits a year. Each maintenance visit appears on the right service center’s board on time.', dots: [1, 1, 0, 0] },
            { b: 'Extended warranty, done right', s: 'Starts the day standard cover ends. Longer part warranties are kept, never cut short.', dots: [1, 1, 1, 0] },
            { b: 'Renewals that don’t slip', s: 'Customers hear about expiring contracts 30 days ahead, on WhatsApp or SMS.', dots: [1, 1, 1, 1] },
          ].map((x, i) => (
            <div key={x.b} className="tl-amc-item" data-reveal data-io style={d(i * 120)}>
              <b>{x.b}</b><span>{x.s}</span>
              <div className="tl-amc-dots">{x.dots.map((on, k) => <i key={k} className={on ? 'on' : ''} style={d(400 + k * 200)} />)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================ ROLES ============================ */}
      <section aria-labelledby="roles-title" className="tl-wrap">
        <h2 id="roles-title" className="tl-serif tl-h2" style={{ fontSize: 'clamp(36px, 4vw, 54px)', maxWidth: 720, marginBottom: 40 }} data-reveal>One workspace. A clear lane for every desk.</h2>
        <div className="tl-roles" data-io>
          {ROLES.map(([t, x], i) => (
            <div key={t} className="tl-role" data-reveal style={d(i * 110)}><b>{t}</b><span>{x}</span></div>
          ))}
        </div>
      </section>

      {/* ============================ BUILT TO CHANGE ============================ */}
      <section id="change" className="tl-wrap">
        <div className="tl-head">
          <div style={{ maxWidth: 760 }} data-reveal>
            <Eyebrow>Built to change</Eyebrow>
            <h2 className="tl-serif tl-h2">The change your last vendor quoted a quarter for is a settings screen here.</h2>
          </div>
          <p className="tl-lede" style={{ maxWidth: 420 }} data-reveal>Your process will keep moving. Statuses, mandatory fields, SLAs, approval levels, templates, report columns and role access are yours to change, and every change is logged.</p>
        </div>
        <div className="tl-config">
          <div className="tl-config-col before" data-reveal="left">
            <h3>The usual way <span className="tl-pill outline">Raise a ticket with the vendor</span></h3>
            {CONFIG.map(([a, b]) => <div key={a} className="tl-config-row"><span>{a}</span><span className="tl-wait">{b}</span></div>)}
          </div>
          <div className="tl-config-col after" data-reveal="right" data-io>
            <h3>With Throughline <span className="tl-pill rust">Admin settings</span></h3>
            {CONFIG.map(([a], i) => <div key={a} className="tl-config-row"><span>{a}</span><span className="tl-toggle" style={d(500 + i * 180)} /></div>)}
          </div>
        </div>
      </section>

      {/* ============================ CONTROL ============================ */}
      <section id="control" aria-label="Control and audit" className="tl-wrap">
        <div className="tl-control" data-reveal>
          {[
            [ICONS.shield, 'Access by role', 'Each person sees and changes only what their role, branch and pincodes allow.'],
            [ICONS.clock, 'History that stays', 'Change operating policy any time. The audit trail stays intact.'],
            [ICONS.doc, 'Reports & training', 'Configurable reports and role-wise training videos sit beside the work.'],
            [ICONS.pin, 'Hosted in India', 'Encrypted, DPDP-ready, with DLT-registered SMS templates.'],
          ].map(([ic, t, x]) => (
            <div key={t}><Icon d={ic} size={24} /><b>{t}</b><span>{x}</span></div>
          ))}
        </div>
      </section>

      {/* ============================ PRICING ============================ */}
      <section id="pricing" className="tl-wrap">
        <div className="tl-head">
          <div style={{ maxWidth: 700 }} data-reveal>
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="tl-serif tl-h2">Custom pricing, built around your volume.</h2>
          </div>
          <p className="tl-lede" style={{ maxWidth: 420 }} data-reveal>Tell us your brands, channels and monthly tickets. We’ll send a quote that fits.</p>
        </div>
        <div className="tl-price feature tl-price-single" data-reveal>
          <div className="tl-price-single-main">
            <span style={{ fontWeight: 600, fontSize: 18 }}>Throughline</span>
            <div className="tl-price-amount"><span className="tl-serif">Custom</span></div>
            <span className="muted">One plan, shaped to your service network.</span>
            <a href="#demo" className="tl-btn">Contact us <Arrow /></a>
          </div>
          <ul>{PRICING_ITEMS.map((it) => <li key={it} className="tl-check"><Check color="#94B9FB" />{it}</li>)}</ul>
        </div>
      </section>

      {/* ============================ FAQ ============================ */}
      <section id="faq" className="tl-wrap">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 48 }}>
          <div data-reveal>
            <Eyebrow>Questions</Eyebrow>
            <h2 className="tl-serif tl-h2" style={{ fontSize: 'clamp(36px, 4vw, 54px)' }}>What service heads ask us first.</h2>
          </div>
          <div className="tl-faq" style={{ gridColumn: 'span 2' }} data-reveal>
            {FAQ.map(([q, a], i) => (
              <div key={q} className={`tl-faq-item${faq === i ? ' open' : ''}`}>
                <button className="tl-faq-q" onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i}>
                  {q}
                  <span className="tl-faq-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></span>
                </button>
                <div className="tl-faq-a"><div><p>{a}</p></div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ CTA ============================ */}
      <section id="demo" className="tl-cta" data-io>
        <div className="tl-cta-body">
          <h2 className="tl-serif" data-reveal>Put every service call on one line.</h2>
          <p data-reveal style={d(120)}>See Throughline running on your own masters: your pincodes, your products, your service centers.</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }} data-reveal>
            <a href="#demo" className="tl-btn">Book a demo <Arrow /></a>
            <Link to="/signin" className="tl-btn ghost">Explore the live CRM</Link>
          </div>
        </div>
        <div className="tl-cta-img"><img src="/landing/valley.jpg" alt="" aria-hidden="true" /></div>
      </section>

      {/* ============================ FOOTER ============================ */}
      <footer className="tl-foot">
        <div className="tl-foot-frame">
          <div className="tl-foot-head">
            <Link to="/" className="tl-foot-brand"><Mark size={28} /><span>Throughline</span></Link>
            <p>After-sales service for appliance brands. One unbroken line from the first request to the final payout.</p>
          </div>
          <div className="tl-foot-cols">
            {FOOTER_COLS.map(([title, links]) => (
              <div key={title}>
                <span className="tl-foot-title">{title}</span>
                {links.map(([label, href]) => href.startsWith('/') ? <Link key={label} to={href}>{label}</Link> : <a key={label} href={href}>{label}</a>)}
              </div>
            ))}
          </div>
        </div>
        <div className="tl-foot-bar">
          <div className="tl-foot-bar-inner">
            <i className="dot k1" /><i className="dot k2" /><i className="dot k3" /><i className="dot k4" />
            <span>© 2026 Throughline</span>
            <span className="tl-foot-love">Built with <svg width="15" height="14" viewBox="0 0 24 22" aria-label="love"><path d="M12 21.6 10.3 20C4.2 14.5.2 10.9.2 6.5.2 2.9 3 .1 6.6.1c2 0 4 .9 5.4 2.4C13.4 1 15.4.1 17.4.1c3.6 0 6.4 2.8 6.4 6.4 0 4.4-4 8-10.1 13.5L12 21.6Z" fill="#3d7bf0" /></svg> in India</span>
            <span className="tl-foot-legal"><a href="#terms">Terms</a><a href="#dpa">DPA</a><a href="#privacy">Privacy</a></span>
          </div>
        </div>
        <div className="tl-foot-mark">
          <DotWordmark text="throughline" />
        </div>
      </footer>
    </div>
  )
}
