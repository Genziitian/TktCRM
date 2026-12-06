import { clsx } from 'clsx'
import { X, ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../store/store'
import type { TicketStatus, POStatus, ClaimStatus, WarrantyStatus, Priority } from '../data/types'
import { hoursLeft } from '../lib/utils'

const TONES = {
  slate: 'bg-slate-50 text-slate-600 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200',
  pink: 'bg-brand-50 text-brand-700 ring-brand-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
} as const
export type Tone = keyof typeof TONES

export function Badge({ tone = 'slate', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium ring-1 ring-inset', TONES[tone], className)}>{children}</span>
}

export const STATUS_TONE: Record<TicketStatus, Tone> = {
  'Order Created': 'blue', Scheduled: 'indigo', 'Repair In Progress': 'violet', 'Parts Not Available': 'amber', 'Customer Not Reachable': 'orange',
  'Door Locked': 'orange', 'OTP Denied': 'rose', 'Estimate Not Approved': 'rose', 'Standby Provided': 'sky', 'Job Done': 'teal', Closed: 'emerald', Cancelled: 'slate',
}
export const StatusBadge = ({ s }: { s: TicketStatus }) => <Badge tone={STATUS_TONE[s]}>{s}</Badge>
const PO_TONE: Record<POStatus, Tone> = { 'Pending L1': 'amber', 'Pending L2': 'orange', Approved: 'blue', Dispatched: 'indigo', 'GRN Done': 'violet', Consumed: 'emerald', Rejected: 'rose' }
export const POBadge = ({ s }: { s: POStatus }) => <Badge tone={PO_TONE[s]}>{s}</Badge>
const CLAIM_TONE: Record<ClaimStatus, Tone> = { 'Pending Audit': 'amber', Approved: 'blue', Rejected: 'rose', Billed: 'violet', Paid: 'emerald' }
export const ClaimBadge = ({ s }: { s: ClaimStatus }) => <Badge tone={CLAIM_TONE[s]}>{s}</Badge>
const W_TONE: Record<WarrantyStatus, Tone> = { 'In Warranty': 'emerald', 'Extended Warranty': 'teal', AMC: 'violet', 'Out of Warranty': 'rose' }
export const WarrantyBadge = ({ s }: { s: WarrantyStatus }) => <Badge tone={W_TONE[s]}>{s}</Badge>
const P_TONE: Record<Priority, Tone> = { Low: 'slate', Normal: 'blue', High: 'orange', Critical: 'rose' }
export const PriorityBadge = ({ p }: { p: Priority }) => <Badge tone={P_TONE[p]}>{p}</Badge>

export function SlaBadge({ due, done }: { due: string; done?: string }) {
  if (done) {
    const met = done <= due
    return <Badge tone={met ? 'emerald' : 'rose'}>{met ? 'SLA met' : 'SLA breached'}</Badge>
  }
  const h = hoursLeft(due)
  const ah = Math.abs(h)
  if (h < 0) return <Badge tone="rose">Breached {ah >= 48 ? `${Math.round(ah / 24)}d` : `${Math.round(ah)}h`}</Badge>
  if (h < 8) return <Badge tone="amber">{Math.round(h)}h left</Badge>
  return <Badge tone="emerald">{Math.round(h)}h left</Badge>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[14px] text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

const BAR: Partial<Record<Tone, string>> = { pink: 'bg-brand-500', blue: 'bg-brand-500', rose: 'bg-rose-500', emerald: 'bg-emerald-500', teal: 'bg-teal-500', indigo: 'bg-indigo-500', amber: 'bg-amber-500', orange: 'bg-orange-500', violet: 'bg-violet-500', sky: 'bg-sky-500', slate: 'bg-slate-400' }
export function StatCard({ label, value, hint, icon, tone = 'pink' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone }) {
  return (
    <div className="card px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-slate-500"><span className={clsx('h-3 w-[3px] rounded-full', BAR[tone] ?? 'bg-brand-500')} />{label}</p>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.01em] text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p>}
    </div>
  )
}
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-3 sm:p-4 sm:pt-[8vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div className={clsx('card w-full shadow-xl', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <button className="btn-ghost p-1" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="max-h-[70dvh] overflow-y-auto p-4 sm:p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">{footer}</div>}
      </div>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="no-scrollbar mb-4 overflow-x-auto">
      <div className="inline-flex gap-1 rounded-xl bg-mist p-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => onChange(t.id)} className={clsx('inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[14px] transition', value === t.id ? 'bg-white font-medium text-slate-900 shadow-[0_1px_3px_rgba(16,24,40,0.1)]' : 'text-slate-500 hover:text-slate-800')}>
            {t.label}
            {t.count !== undefined && <span className={clsx('rounded-md px-1.5 text-[12px] tabular-nums', value === t.id ? 'bg-mist text-slate-700' : 'bg-white/70 text-slate-500')}>{t.count.toLocaleString('en-IN')}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Empty({ text = 'Nothing here yet' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-400">
      <Inbox size={28} />
      <p className="text-sm">{text}</p>
    </div>
  )
}

export function usePaged<T>(rows: T[], size = 15) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const p = Math.min(page, pages - 1)
  return { rows: rows.slice(p * size, p * size + size), page: p, pages, setPage, total: rows.length, size }
}
export function Pager({ page, pages, setPage, total, size }: { page: number; pages: number; setPage: (n: number) => void; total: number; size: number }) {
  if (total === 0) return null
  return (
    <div className="flex items-center justify-between border-t border-[#eef0f4] px-4 py-2.5 text-[13px] text-slate-500">
      <span>{page * size + 1}–{Math.min(total, (page + 1) * size)} of {total.toLocaleString('en-IN')}</span>
      <div className="flex items-center gap-1">
        <button className="btn-ghost p-1.5" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous"><ChevronLeft size={16} /></button>
        <span className="px-2">Page {page + 1} / {pages}</span>
        <button className="btn-ghost p-1.5" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next"><ChevronRight size={16} /></button>
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1.5 text-sm">
      <span className="text-slate-500">{k}</span>
      <span className="text-right font-medium text-slate-800">{v}</span>
    </div>
  )
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  const dismiss = useStore((s) => s.dismiss)
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={clsx('flex max-w-sm items-start gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg', t.tone === 'error' ? 'bg-rose-600' : t.tone === 'info' ? 'bg-slate-800' : 'bg-emerald-600')}>
          <span className="flex-1">{t.text}</span>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={14} /></button>
        </div>
      ))}
    </div>
  )
}

export function Card({ title, actions, children, className, pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={clsx('card', className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          {actions}
        </header>
      )}
      <div className={pad ? (title ? 'p-5 pt-3' : 'p-5') : title ? 'pt-2' : ''}>{children}</div>
    </section>
  )
}
