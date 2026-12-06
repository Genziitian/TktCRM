import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { Sparkles, Clock, Mail, CheckCircle2, RotateCcw, CornerDownRight, ChevronRight } from 'lucide-react'
import { AsciiField, Avatar, Mark } from '../components/visual'

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
const glass = 'rounded-[22px] border border-white/70 bg-white/85 shadow-[0_30px_60px_-30px_rgba(20,50,120,0.55)] backdrop-blur-xl'

/* ---------------------------------------------------------------- */
/* tiny UI atoms used inside the mock screens                        */
/* ---------------------------------------------------------------- */

function Seg({ items, active = 0 }: { items: string[]; active?: number }) {
  return (
    <span className="inline-flex rounded-full bg-[#eef2f8] p-0.5 text-xs sm:text-[13px]">
      {items.map((t, i) => <span key={t} className={clsx('rounded-full px-2 py-1 sm:px-3', i === active ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500')}>{t}</span>)}
    </span>
  )
}
function SendBtn({ time = '09:12' }: { time?: string }) {
  return <span className="tl-send inline-flex items-center gap-1.5 rounded-full bg-[#1c1f26] px-3.5 py-2 text-[13px] font-medium text-white shadow-[0_8px_18px_-8px_rgba(17,20,26,0.8)]"><Clock size={13} /> Send {time}</span>
}
function LatePill({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1c1f26] px-2.5 py-1 text-[12px] font-medium text-white"><span className="h-1.5 w-1.5 rounded-full bg-rose-400" />{children}</span>
}

function MiniChart({ heights, current = 3, tooltip }: { heights: number[]; current?: number; tooltip: string }) {
  const labels = ['Nov 9', 'Nov 16', 'Nov 23', 'Nov 30', 'Dec 7', 'Dec 14', 'Dec 21', 'Dec 28']
  return (
    <div className="relative mt-4 h-[170px] pl-9">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="absolute left-0 right-0 flex items-center text-[11px] text-slate-400" style={{ bottom: 22 + i * 44 }}>
          <span className="w-9">{[0, 30, 60, 90][i]}</span><span className={clsx('flex-1 border-t', i === 0 ? 'border-slate-300' : 'border-dashed border-[#e4e8ef]')} />
        </div>
      ))}
      <div className="absolute bottom-0 left-9 right-0 top-0 flex items-end gap-1 sm:gap-2.5">
        {heights.map((h, i) => {
          const cur = i === current
          const fut = i > current
          return (
            <div key={i} className="relative flex h-full flex-1 flex-col items-center justify-end">
              {cur && <span className="tl-tip absolute z-10 whitespace-nowrap rounded-full bg-[#1c1f26] px-2.5 py-1 text-[11px] font-medium text-white" style={{ bottom: 22 + h + 8 }}>{tooltip}</span>}
              <div className="tl-mbar mb-[22px] flex w-full max-w-[38px] flex-col overflow-hidden rounded-t-[7px]" style={{ height: h, ...d(150 + i * 70) }}>
                {cur ? <><div className="h-[22%] bg-[#3d7bf0]" /><div className="flex-1 border-t-2 border-white bg-gradient-to-b from-[#3a3f4a] to-[#1c1f26]" /></>
                  : fut ? <><div className="h-[7px] bg-[#3d7bf0]" /><div className="flex-1 bg-[#dbe6fb]" /></>
                  : <div className="flex-1 bg-gradient-to-b from-[#cfd5de] to-[#e3e7ee]" />}
              </div>
              <span className={clsx('absolute bottom-0 whitespace-nowrap text-[11px]', cur ? 'font-semibold text-slate-900' : 'text-slate-400', !cur && (i - current) % 3 !== 0 && 'hidden sm:inline')}>{labels[i]}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- */
/* PRODUCT STAGE (reference image 3)                                 */
/* ---------------------------------------------------------------- */

const NOTES = [
  ['Priya Sharma', 'confirmed Sat, 10:00 by OTP'],
  ['Vikram Singh', 'sent happy code · ticket closed'],
  ['Skill Services', 'received PO-PUN-00412 · GRN done'],
  ['Neha Kaur', 'asked for an evening slot'],
]

export function ProductStage() {
  const [n, setN] = useState(0)
  useEffect(() => { const t = setInterval(() => setN((x) => (x + 1) % NOTES.length), 3200); return () => clearInterval(t) }, [])
  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-16 pt-14 sm:px-8 sm:pb-28 sm:pt-24" aria-label="Product">
      <div className="mx-auto mb-12 flex max-w-[1320px] flex-wrap items-end justify-between gap-8 px-0 sm:px-6">
        <h2 className="tl-serif tl-h2 max-w-[860px]" data-reveal style={{ fontSize: 'clamp(44px, 5vw, 74px)', lineHeight: 0.98 }}>
          Fix the appliance.<br /><span style={{ color: '#8A8F9A' }}>Skip the follow-up calls.</span>
        </h2>
        <div className="max-w-[460px]" data-reveal style={d(120)}>
          <p className="tl-lede" style={{ fontSize: 19 }}>Throughline books the visit the customer actually agreed to, then follows the job through parts and closure until the happy code comes back.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/app" className="tl-btn" style={{ padding: '14px 24px', fontSize: 16, minHeight: 50 }}>Open the live CRM <ChevronRight size={16} /></Link>
            <a href="#demo" className="tl-btn ghost" style={{ padding: '14px 24px', fontSize: 16, minHeight: 50, background: '#E9EAEE', border: 0 }}>Book a walkthrough</a>
          </div>
        </div>
      </div>

      <div className="tl-stage relative overflow-hidden rounded-[30px] bg-[linear-gradient(180deg,#4a7fe8_0%,#5b8cec_35%,#8fb0f1_70%,#dfe7f7_100%)]" data-io>
        <AsciiField variant="blobs" rows={70} cols={300} seed={11} className="absolute inset-0 text-white/45" />
        <div className="relative mx-auto flex max-w-[1320px] flex-col items-center gap-4 px-2.5 py-5 sm:gap-6 sm:px-4 sm:py-12 lg:block lg:min-h-[720px] lg:py-0">
          {/* notification pill */}
          <div className={clsx(glass, 'tl-pop z-20 flex w-full max-w-[520px] items-center gap-3 rounded-full py-2 pl-2 pr-2 lg:absolute lg:left-1/2 lg:top-[96px] lg:-translate-x-1/2')} style={d(200)}>
            <Avatar name={NOTES[n][0]} size={40} />
            <p key={n} className="tl-swap min-w-0 flex-1 truncate text-[15px] text-slate-600"><b className="font-semibold text-slate-900">{NOTES[n][0]}</b> {NOTES[n][1]}</p>
            <span className="rounded-full bg-[#1c1f26] px-4 py-2 text-[14px] font-medium text-white">View</span>
          </div>

          {/* center dashboard card */}
          <div className={clsx(glass, 'tl-pop z-10 w-full max-w-[760px] p-6 lg:absolute lg:left-1/2 lg:top-[190px] lg:-translate-x-1/2')} style={d(350)}>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[16px] font-semibold text-slate-900"><Mark size={20} /> Service desk</span>
              <Seg items={['Week', 'Month']} />
            </div>
            <p className="mt-5 flex items-baseline gap-3"><span className="text-[52px] font-semibold leading-none tracking-[-0.04em] text-slate-900">54</span><span className="text-[16px] text-slate-500">of 83 tickets closed this week</span></p>
            <div className="mt-3 flex gap-5 text-[13px] text-slate-600">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#1c1f26]" />Closed</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#3d7bf0]" />Booked</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-[#9db7ec] bg-white" />Forecast</span>
            </div>
            <MiniChart heights={[86, 74, 92, 120, 54, 46, 34, 26]} tooltip="29 visits to come" />
          </div>

          {/* left: visit confirmation */}
          <div className={clsx(glass, 'tl-pop z-20 w-full max-w-[370px] p-5 lg:absolute lg:left-[1%] lg:top-[400px]')} style={d(600)}>
            <div className="flex items-center justify-between text-[14px]"><span className="flex items-center gap-1.5 font-semibold text-slate-900"><Sparkles size={15} className="text-[#3d7bf0]" /> Visit confirmation</span><span className="text-slate-500">2 of 3</span></div>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name="Sunita Joshi" size={38} />
              <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold text-slate-900">Sunita Joshi</p><p className="text-[13px] text-slate-500">BLR2612031001 · Water heater</p></div>
              <LatePill>14h late</LatePill>
            </div>
            <p className="mt-3 rounded-2xl bg-white px-3.5 py-3 text-[14px] leading-relaxed text-slate-700">Hi Sunita, our technician can come on Mon at 12:00. Share the OTP to confirm.</p>
            <div className="mt-3 flex items-center justify-between"><Seg items={['Polite', 'Firm']} /><SendBtn /></div>
          </div>

          {/* right: booked this week */}
          <div className={clsx(glass, 'tl-pop z-20 w-full max-w-[370px] p-5 lg:absolute lg:right-[1%] lg:top-[330px]')} style={d(800)}>
            <div className="flex items-center justify-between text-[14px]"><span className="flex items-center gap-2 font-semibold text-slate-900"><i className="h-2 w-2 rounded-full bg-[#3d7bf0]" /> Booked this week</span><span className="text-slate-500">Dec 1 – 7</span></div>
            <p className="mt-2 text-[34px] font-semibold tracking-[-0.03em] text-slate-900">29 visits</p>
            <div className="mt-3 divide-y divide-[#eef1f5] rounded-2xl bg-white px-3.5">
              {[['Halima Shaikh', 'Thu', 'Chimney'], ['Rohan Patil', 'Fri', 'RO purifier'], ['Ananya Iyer', 'Sat', 'Dishwasher']].map(([nm, day, pr], i) => (
                <div key={nm} className="tl-row flex items-center gap-3 py-2.5" style={d(1100 + i * 180)}>
                  <Avatar name={nm} size={30} /><span className="flex-1 text-[14px] font-medium text-slate-900">{nm}</span>
                  <span className="text-[13px] text-slate-500">{day}</span><span className="w-[88px] text-right text-[13px] font-semibold text-slate-900">{pr}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- */
/* FEATURE GRID (reference image 2)                                  */
/* ---------------------------------------------------------------- */

function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('relative overflow-hidden rounded-[20px] bg-[linear-gradient(180deg,#4a7fe8_0%,#6f9bef_55%,#aac3f3_100%)]', className)}>
      <AsciiField variant="blobs" rows={40} cols={130} seed={5} className="absolute inset-0 text-white/40" />
      <div className="relative flex h-full items-center justify-center p-2 sm:p-8">{children}</div>
    </div>
  )
}
function Feature({ title, text, children, delay = 0, tall = 'h-[400px]' }: { title: string; text: string; children: ReactNode; delay?: number; tall?: string }) {
  return (
    <article className="tl-feature min-w-0 rounded-[28px] border border-[#e4e1d8] bg-white p-3 shadow-[0_20px_40px_-34px_rgba(60,40,20,0.35)]" data-reveal data-io style={d(delay)}>
      <Screen className={tall}>{children}</Screen>
      <div className="px-5 pb-5 pt-6">
        <h3 className="m-0 text-[21px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h3>
        <p className="mt-2 text-[16px] leading-relaxed text-[#4A4F5C]">{text}</p>
      </div>
    </article>
  )
}

export function FeatureGrid() {
  const days = [
    { d: 'Mon', n: 1, cards: [['Rohan Patil', 'done']] },
    { d: 'Tue', n: 2, cards: [['Kavya Pandey', 'missed']] },
    { d: 'Wed', n: 3, cards: [['Arjun Rao', 'done']], today: true },
    { d: 'Thu', n: 4, cards: [['Halima Shaikh', 'booked']] },
    { d: 'Fri', n: 5, cards: [['Riya Menon', 'booked'], ['Imran Khan', 'booked']] },
  ]
  return (
    <section className="tl-wrap" aria-label="Features" id="features">
      <div className="tl-head">
        <h2 className="tl-serif tl-h2 max-w-[880px]" data-reveal style={{ fontSize: 'clamp(42px, 4.6vw, 66px)', lineHeight: 1 }}>
          Every ticket followed<br /><span style={{ color: '#8A8F9A' }}>until the code checks out.</span>
        </h2>
        <p className="tl-lede max-w-[400px]" data-reveal style={d(120)}>Throughline proposes the visit, reads the customer’s reply, logs what they asked for and tells you what closes this week.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Feature title="Visits the customer agreed to" text="Every slot goes out with an OTP. Polite or firm, sent at the hour the customer usually picks up." delay={0}>
          <div className={clsx(glass, 'tl-pop w-full max-w-[380px] p-4')} style={d(200)}>
            <div className="flex justify-between text-[13px]"><span className="flex items-center gap-1.5 font-semibold text-slate-900"><Sparkles size={14} className="text-[#3d7bf0]" />Visit confirmation</span><span className="text-slate-500">1 of 3</span></div>
            <div className="mt-3 flex items-center gap-2.5"><Avatar name="Sneha Deshmukh" size={34} /><div className="flex-1"><p className="text-[14px] font-semibold text-slate-900">Sneha Deshmukh</p><p className="text-[12px] text-slate-500">PUN2612041019 · Hob</p></div><span className="rounded-full bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-rose-600">12h late</span></div>
            <p className="mt-3 rounded-xl bg-white px-3 py-2.5 text-[13px] leading-relaxed text-slate-700">Hi Sneha, our technician can come on Sat at 10:00. Share the OTP we’ve sent to confirm.</p>
            <div className="mt-3 flex items-center justify-between"><Seg items={['Polite', 'Firm']} /><SendBtn /></div>
            <div className="mt-3 flex items-center gap-2 border-t border-[#e9edf3] pt-3 text-[12px] text-slate-500">Up next <Avatar name="Vikram Singh" size={20} /><b className="font-semibold text-slate-800">Vikram Singh</b><span className="ml-auto">Firm · 09:30</span></div>
          </div>
        </Feature>

        <Feature title="Replies become follow-ups" text="When a customer writes back, Throughline picks out the time they asked for and puts a follow-up on the service center’s board." delay={120}>
          <div className={clsx(glass, 'tl-pop w-full max-w-[380px] p-4')} style={d(320)}>
            <div className="flex justify-between border-b border-[#e9edf3] pb-2.5 text-[12px] text-slate-500"><span className="flex items-center gap-1.5"><Mail size={13} /> WhatsApp sent Mon 09:12</span><span>Read 3 times</span></div>
            <div className="mt-3 flex items-center gap-2.5"><Avatar name="Neha Kaur" size={34} /><div className="flex-1"><p className="text-[14px] font-semibold text-slate-900">Neha Kaur</p><p className="text-[12px] text-slate-500">Re: DEL2612031004</p></div><span className="text-[12px] text-slate-500">10:46</span></div>
            <p className="mt-2.5 text-[14px] leading-relaxed text-slate-700">Thanks. Nobody came yet, can the technician <span className="tl-mark rounded bg-[#dce8fe] px-1 text-[#2252c4]">call before 6 pm</span> <span className="tl-mark rounded bg-[#dce8fe] px-1 text-[#2252c4]" style={d(900)}>tomorrow</span>?</p>
            <div className="tl-late mt-3 rounded-xl bg-white p-3" style={d(1300)}>
              <div className="flex items-center justify-between text-[13px]"><span className="flex items-center gap-1.5 font-semibold text-slate-900"><CheckCircle2 size={15} className="text-[#3d7bf0]" />Follow-up logged</span><span className="flex items-center gap-1 text-slate-500"><RotateCcw size={12} />Undo</span></div>
              <div className="mt-1.5 flex items-center justify-between text-[12px] text-slate-500"><span className="flex items-center gap-1"><CornerDownRight size={12} /><b className="font-semibold text-slate-800">Call by 18:00</b> Thu, Dec 4</span><span>ASC notified</span></div>
            </div>
          </div>
        </Feature>

        <Feature title="One week of visits" text="Who is booked on which day, which visits happened, and which slipped and got a fresh OTP." delay={240}>
          <div className={clsx(glass, 'tl-pop w-full max-w-[380px] p-4')} style={d(440)}>
            <div className="flex justify-between text-[13px]"><span className="font-semibold text-slate-900">Visits</span><span className="text-slate-500">Dec 1 – 5</span></div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {days.map((day, i) => (
                <div key={day.d} className={clsx('flex min-h-[150px] flex-col items-center gap-1.5 rounded-xl py-2', day.today ? 'bg-white' : 'bg-white/45')}>
                  <span className="text-[11px] text-slate-500">{day.d}</span>
                  <span className={clsx('text-[15px] font-semibold', day.today ? 'text-[#3d7bf0]' : 'text-slate-900')}>{day.n}</span>
                  {day.cards.map(([nm, st], k) => (
                    <span key={nm} className={clsx('tl-row relative flex w-[90%] flex-col items-center rounded-lg border py-1.5', st === 'missed' ? 'border-rose-100 bg-rose-50' : st === 'done' ? 'border-white bg-white' : 'border-[#c9dafb] bg-white')} style={d(700 + i * 120 + k * 80)}>
                      <Avatar name={nm} size={22} />
                      {st === 'done' && <CheckCircle2 size={11} className="absolute right-1 top-1 fill-emerald-500 text-white" />}
                      <span className={clsx('mt-0.5 text-[10px] font-semibold', st === 'missed' ? 'text-rose-600' : st === 'booked' ? 'text-[#2252c4]' : 'text-slate-700')}>{st === 'missed' ? 'Missed' : st === 'done' ? 'Done' : 'OTP ✓'}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-3 text-[12px] text-slate-500"><span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />2 done</span><span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-rose-500" />1 missed</span><span className="ml-auto"><b className="font-semibold text-slate-900">3</b> to come</span></div>
          </div>
        </Feature>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Feature title="Know what closes this week" text="Closed, booked and forecast tickets by week, so a slow week shows up while there’s still time to act." delay={0} tall="h-[420px]">
          <div className={clsx(glass, 'tl-pop w-full max-w-[560px] p-5')} style={d(200)}>
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-[14px] font-semibold text-slate-900"><Mark size={18} /> Service desk</span><Seg items={['Week', 'Month']} /></div>
            <p className="mt-3 flex items-baseline gap-2"><span className="text-[36px] font-semibold leading-none tracking-[-0.03em] text-slate-900">54</span><span className="text-[14px] text-slate-500">of 83 this week</span></p>
            <MiniChart heights={[70, 64, 82, 112, 48, 40, 30, 22]} tooltip="29 visits to come" />
          </div>
        </Feature>

        <Feature title="Fix the right ticket first" text="Every open ticket ranked by age and SLA risk, with the next action already drafted for the one at the top." delay={120} tall="h-[420px]">
          <div className={clsx(glass, 'tl-pop w-full max-w-[600px] p-5')} style={d(320)}>
            <div className="flex items-center justify-between text-[14px]"><span className="font-semibold text-slate-900">Open tickets</span><span className="text-slate-600"><b className="font-semibold text-slate-900">52</b> · 23 past SLA</span></div>
            <div className="mt-3 flex h-2.5 gap-1">
              {[['38%', '#c9d0db'], ['27%', '#a9b2c0'], ['22%', '#6b7383'], ['13%', '#e5484d']].map(([w, c], i) => <span key={i} className="tl-seg h-full rounded-full" style={{ width: w, background: c, ...d(400 + i * 150) }} />)}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-500">
              <span>Within SLA <b className="text-slate-900">20</b></span><span>0–1 day <b className="text-slate-900">14</b></span><span>2–7 days <b className="text-slate-900">11</b></span><span>7+ days <b className="text-rose-600">7</b></span>
            </div>
            <div className="mt-4 divide-y divide-[#eef1f5] rounded-2xl bg-white px-3">
              {[
                ['Sneha Deshmukh', 'Parts · PO pending L2', 'Review PO', true],
                ['Vikram Singh', 'OTP pending · 12h late', 'Sends 09:12', false],
                ['Kavya Pandey', 'Missed Tue visit', 'Re-booked', false],
              ].map(([nm, sub, act, btn], i) => (
                <div key={nm as string} className="tl-row flex items-center gap-3 py-2.5 text-[13px]" style={d(800 + i * 160)}>
                  <span className="w-3 text-slate-400">{i + 1}</span><Avatar name={nm as string} size={28} />
                  <span className="w-[120px] truncate font-semibold text-slate-900">{nm}</span>
                  <span className="hidden flex-1 truncate text-slate-500 sm:block">{sub}</span>
                  <span className={clsx('ml-auto rounded-full px-3 py-1', btn ? 'bg-[#eef2f8] font-medium text-slate-900' : 'text-slate-500')}>{act}</span>
                </div>
              ))}
            </div>
          </div>
        </Feature>
      </div>
    </section>
  )
}
