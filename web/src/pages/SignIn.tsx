import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { ArrowRight, ChevronDown, Eye, EyeOff, Lock, Mail, ShieldCheck, Users } from 'lucide-react'
import { useStore } from '../store/store'
import { users } from '../data/seed'
import { ALL_ROLES, HOME, ROLE_INFO, canSee } from '../lib/access'
import { Mark } from '../components/visual'
import type { RoleName } from '../data/types'

type Mode = 'admin' | 'team'
const TEAM_ROLES = ALL_ROLES.filter((r) => r !== 'Admin')

/** Emails that may sign in as a role: the demo account plus any active user with that role. */
const emailsFor = (r: RoleName) => [ROLE_INFO[r].email, ...users.filter((u) => u.role === r && u.active).map((u) => u.email)].map((e) => e.toLowerCase())

export default function SignIn() {
  const signIn = useStore((s) => s.signIn)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>('admin')
  const [role, setRole] = useState<RoleName>('Call Center')
  const [email, setEmail] = useState(ROLE_INFO.Admin.email)
  const [password, setPassword] = useState('demo1234')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const switchMode = (m: Mode) => { setMode(m); setError(''); setEmail(ROLE_INFO[m === 'admin' ? 'Admin' : role].email) }
  const pickRole = (r: RoleName) => { setRole(r); setError(''); setEmail(ROLE_INFO[r].email) }
  const target: RoleName = mode === 'admin' ? 'Admin' : role

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!emailsFor(target).includes(email.trim().toLowerCase())) return setError(`That email isn’t a ${target} account in this demo. Use ${ROLE_INFO[target].email}.`)
    if (password.length < 4) return setError('Enter a password with at least 4 characters.')
    setBusy(true)
    window.setTimeout(() => {
      signIn(target)
      const next = params.get('next')
      navigate(next && next.startsWith('/app') && canSee(target, next.split('?')[0]) ? next : HOME[target], { replace: true })
    }, 450)
  }

  return (
    <div className="flex min-h-dvh bg-white sm:p-3">
      {/* form */}
      <div className="flex w-full flex-col px-5 py-5 sm:px-10 lg:w-[46%]">
        <Link to="/" className="flex w-fit items-center gap-2.5"><Mark size={28} /><span className="text-[18px] font-semibold tracking-tight text-slate-900">Throughline</span></Link>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-7 sm:py-10">
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-slate-900">Welcome back</h1>
          <p className="mt-1 text-[15px] text-slate-500">Sign in to your Throughline workspace.</p>

          {/* admin / team slider */}
          <div className="relative mt-7 grid grid-cols-2 rounded-xl bg-mist p-1" role="tablist" aria-label="Sign in as">
            <span className={clsx('absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-[10px] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12)] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]', mode === 'team' ? 'translate-x-[calc(100%+0px)]' : 'translate-x-0')} style={{ left: 4 }} />
            {(['admin', 'team'] as Mode[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={clsx('relative z-10 flex h-11 items-center justify-center gap-1.5 text-[14px] font-medium transition-colors sm:h-9 sm:gap-2', mode === m ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800')}>
                {m === 'admin' ? <ShieldCheck size={15} /> : <Users size={15} />}
                Sign in as {m === 'admin' ? 'admin' : 'team'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            {mode === 'team' && (
              <label className="fade-in block">
                <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Role</span>
                <span className="relative block">
                  <select value={role} onChange={(e) => pickRole(e.target.value as RoleName)} className="input h-11 appearance-none pr-10 text-base sm:text-[15px]">
                    {TEAM_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                </span>
                <span className="mt-1.5 block text-[12.5px] text-slate-500">{ROLE_INFO[role].blurb}</span>
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Email</span>
              <span className="relative block">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="email" autoComplete="username" className="input h-11 pl-10 text-base sm:text-[15px]" value={email} onChange={(e) => setEmail(e.target.value)} />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Password</span>
              <span className="relative block">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type={show ? 'text' : 'password'} autoComplete="current-password" className="input h-11 pl-10 pr-11 text-base sm:text-[15px]" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-slate-400 hover:bg-mist hover:text-slate-700" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[13px]">
              <label className="flex cursor-pointer items-center gap-2 text-slate-600"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded accent-ink" /> Remember me</label>
              <button type="button" className="font-medium text-brand-600 hover:text-brand-700" onClick={() => setError('In production a reset link is emailed. In this demo any password works.')}>Forgot password?</button>
            </div>

            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{error}</p>}

            <button className="btn-primary h-11 w-full text-[15px]" disabled={busy}>
              {busy ? 'Signing in…' : <>Sign in{mode === 'team' ? ` as ${role}` : ''} <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="mt-6 rounded-xl bg-mist px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-500">
            Demo workspace: the email is filled in for each role and any password works. Nothing you change leaves this browser.
          </p>
        </div>

        <p className="text-[13px] text-slate-500">New to Throughline? <Link to="/#demo" className="font-medium text-slate-900 hover:underline">Book a demo</Link></p>
      </div>

      {/* banner */}
      <div className="relative hidden flex-1 overflow-hidden rounded-[28px] lg:block">
        <img src="/landing/signin.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-105 object-cover object-left animate-[ff-kenburns_18s_ease-out_forwards]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0)_45%,rgba(15,23,42,0.72)_100%)]" />
        <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full bg-white/85 px-3.5 py-1.5 text-[12.5px] font-medium text-slate-800 backdrop-blur">
          <span className="live-dot h-2 w-2 rounded-full bg-brand-500" /> 1,284 visits confirmed by OTP today
        </div>
        <div className="absolute inset-x-0 bottom-0 p-10">
          <p className="max-w-lg text-[38px] leading-[1.08] tracking-[-0.01em] text-white" style={{ fontFamily: 'Newsreader, Georgia, serif' }}>
            From Leh to Kanyakumari, every service call on one <em>unbroken</em> line.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {[['50,000+', 'tickets a month'], ['18', 'service centers'], ['6', 'branches']].map(([n, l]) => (
              <span key={l} className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-[13px] text-white/85 backdrop-blur-md"><b className="mr-1 text-[15px] text-white">{n}</b>{l}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
