import { useEffect, useRef, useState, type CSSProperties } from 'react'

const STEPS = [
  { t: 'See the day', x: 'Every slot on the route was already confirmed by the customer with an OTP.' },
  { t: 'Scan the serial', x: 'If the call center couldn’t capture it, the camera reads it and matches the model.' },
  { t: 'Prove the visit', x: 'Photos carry the place and time, so a door-locked visit is never just a claim.' },
  { t: 'Ask for the part', x: 'Only that model’s parts are listed. Stock at the center is reserved first.' },
  { t: 'Close on their code', x: 'The job closes only when the customer reads out the code we sent them.' },
]
const STEP_MS = 3800

export default function FieldApp() {
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { threshold: 0.4 })
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!running || paused) return
    const id = window.setTimeout(() => setActive((a) => (a + 1) % STEPS.length), STEP_MS)
    return () => window.clearTimeout(id)
  }, [active, running, paused])

  return (
    <section ref={ref} className="tl-wrap tl-fa" aria-labelledby="fa-title">
      <div className="tl-fa-grid">
        <div className="tl-fa-copy">
          <p className="tl-eyebrow">Technician app</p>
          <h2 id="fa-title" className="tl-serif tl-h2">Everything in their pocket.</h2>
          <p className="tl-lede">Five things happen at the door. Each one is a tap, each one leaves proof on the ticket, and all of it works without signal.</p>

          <ol className="tl-fa-steps" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <button type="button" className={i === active ? 'on' : ''} onClick={() => setActive(i)} aria-current={i === active ? 'step' : undefined}>
                  <span className="n">{String(i + 1).padStart(2, '0')}</span>
                  <span className="b">
                    <span className="t">{s.t}</span>
                    <span className="x"><span>{s.x}</span></span>
                  </span>
                  {i === active && running && !paused && <span key={`bar${active}`} className="bar" style={{ animationDuration: `${STEP_MS}ms` } as CSSProperties} />}
                </button>
              </li>
            ))}
          </ol>

          <div className="tl-fa-get">
            <a href="#demo" className="tl-store" aria-label="Download on the App Store">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9ZM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4Z" /></svg>
              <span><small>Download on the</small>App Store</span>
            </a>
            <a href="#demo" className="tl-store" aria-label="Get it on Google Play">
              <svg width="18" height="20" viewBox="0 0 24 26" aria-hidden="true"><path d="M1.2.6 13.6 13 1.2 25.4c-.4-.2-.7-.7-.7-1.3V1.9c0-.6.3-1.1.7-1.3Z" fill="#3d7bf0" /><path d="m17.6 9-4 4 4 4 4.6-2.6c1.3-.8 1.3-2 0-2.8L17.6 9Z" fill="#94b9fb" /><path d="M13.6 13 1.2.6c.4-.2.9-.2 1.4.1L17.6 9l-4 4Z" fill="#6497f6" /><path d="m13.6 13 4 4-15 8.3c-.5.3-1 .3-1.4.1L13.6 13Z" fill="#2252c4" /></svg>
              <span><small>Get it on</small>Google Play</span>
            </a>
            <p>Android and iOS · Works offline · Hindi, Marathi, Tamil and 6 more</p>
          </div>
        </div>

        <div className="tl-fa-visual">
          <div className="tl-fa-phone">
            <div className="tl-fa-screen">
              <div className="tl-fa-status"><span>10:14</span><span className="island" /><span className="off"><i />Offline · 3 queued</span></div>
              <div className="tl-fa-app">
                <Screen show={active === 0}><Route /></Screen>
                <Screen show={active === 1}><Serial /></Screen>
                <Screen show={active === 2}><Photo /></Screen>
                <Screen show={active === 3}><Parts /></Screen>
                <Screen show={active === 4}><Close /></Screen>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Screen({ show, children }: { show: boolean; children: React.ReactNode }) {
  return <div className={`tl-fa-view${show ? ' on' : ''}`} aria-hidden={!show}>{children}</div>
}

function Head({ k, t }: { k: string; t: string }) {
  return <div className="tl-fa-head"><small>{k}</small><b>{t}</b></div>
}

function Route() {
  const rows = [['10:00', 'Chimney · low suction', 'Kothrud 411038', true], ['12:30', 'RO purifier · high TDS', 'Baner 411045', false], ['15:00', 'Hob installation', 'Aundh 411007', false], ['17:30', 'Microwave · no heating', 'Pashan 411021', false]] as const
  return (
    <>
      <Head k="Rahul · Skill Services" t="Today, 4 visits" />
      <div className="tl-fa-list">
        {rows.map(([time, job, area, next], i) => (
          <div key={time} className={`tl-fa-row${next ? ' next' : ''}`} style={{ '--i': i } as CSSProperties}>
            <span className="time">{time}</span>
            <span className="what"><b>{job}</b><small>{area}</small></span>
            <span className="otp">OTP</span>
          </div>
        ))}
      </div>
      <div className="tl-fa-cta">Start 10:00 visit</div>
    </>
  )
}

function Serial() {
  return (
    <>
      <Head k="MUM2612051007 · Chimney" t="Scan serial" />
      <div className="tl-fa-cam">
        <span className="c k1" /><span className="c k2" /><span className="c k3" /><span className="c k4" />
        <div className="code">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ width: [1, 2, 1, 3, 1, 2][i % 6] }} />)}</div>
        <span className="scan" />
      </div>
      <div className="tl-fa-result">
        <small>Read</small>
        <b>AUCH2648 772910</b>
        <span>Matches Aurelia Chimney Hood Pro 90</span>
      </div>
      <div className="tl-fa-cta">Save serial to ticket</div>
    </>
  )
}

function Photo() {
  return (
    <>
      <Head k="MUM2612051007 · Chimney" t="Door locked" />
      <div className="tl-fa-photo">
        <div className="door"><i /></div>
        <div className="stamp">
          <b>Kothrud 411038</b>
          <span>5 Dec 2026 · 10:14</span>
          <span>18.5074° N, 73.8077° E</span>
        </div>
      </div>
      <p className="tl-fa-note">The customer gets an SMS to pick a new slot. The ticket keeps the photo.</p>
      <div className="tl-fa-cta">Mark door locked</div>
    </>
  )
}

function Parts() {
  const parts = [['Suction motor', 'In stock at center', true], ['Baffle filter', 'In stock at center', false], ['Control PCB', 'Order on spare PO', false]] as const
  return (
    <>
      <Head k="Aurelia Chimney Hood Pro 90" t="Request a part" />
      <div className="tl-fa-list">
        {parts.map(([name, where, on]) => (
          <div key={name} className={`tl-fa-part${on ? ' on' : ''}`}>
            <span className="box" />
            <span className="what"><b>{name}</b><small>{where}</small></span>
          </div>
        ))}
      </div>
      <div className="tl-fa-cta">Reserve 1 from stock</div>
    </>
  )
}

function Close() {
  return (
    <>
      <Head k="MUM2612051007 · Chimney" t="Customer’s code" />
      <p className="tl-fa-note" style={{ marginTop: 6 }}>Ask the customer to read the code from their SMS.</p>
      <div className="tl-fa-code">{['4', '8', '2', '6'].map((n, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{n}</span>)}</div>
      <div className="tl-fa-done"><i />Code matched. Job closed.</div>
    </>
  )
}
