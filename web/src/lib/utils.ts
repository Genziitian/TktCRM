import type { Asset, Product, SparePart, WarrantyStatus, EwContract, AmcContract, AmcPlan, EwPlan } from '../data/types'

export const DAY = 86_400_000

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso)
  d.setMonth(d.getMonth() + months)
  return d.toISOString()
}

export function fmtDate(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
export function fmtDateTime(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
export function fmtINR(n: number) {
  return '₹' + Math.round(n).toLocaleString('en-IN')
}
export function fmtNum(n: number) {
  return n.toLocaleString('en-IN')
}
export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d}d ago`
  return fmtDate(iso)
}
export function hoursLeft(iso: string) {
  return (new Date(iso).getTime() - Date.now()) / 3_600_000
}
export function maskMobile(m: string) {
  return m.slice(0, 2) + 'XXXX' + m.slice(6)
}
export function uid(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).slice(2, 10)
}

export interface WarrantyContext {
  products: Record<string, Product>
  ewContracts: Record<string, EwContract>
  ewPlans: Record<string, EwPlan>
  amcContracts: Record<string, AmcContract>
  amcPlans: Record<string, AmcPlan>
}

/** Product-level (comprehensive) warranty status on a given date. */
export function productWarranty(asset: Asset, ctx: WarrantyContext, on = new Date().toISOString()): { status: WarrantyStatus; until?: string } {
  const p = ctx.products[asset.productId]
  const stdEnd = addMonths(asset.dop, p?.warrantyMonths ?? 12)
  if (on <= stdEnd) return { status: 'In Warranty', until: stdEnd }
  const amc = asset.amcId ? ctx.amcContracts[asset.amcId] : undefined
  if (amc && amc.status === 'Active' && on >= amc.start && on <= amc.end) return { status: 'AMC', until: amc.end }
  const ew = asset.ewId ? ctx.ewContracts[asset.ewId] : undefined
  if (ew && on >= ew.start && on <= ew.end) return { status: 'Extended Warranty', until: ew.end }
  return { status: 'Out of Warranty', until: stdEnd }
}

/** Part-level warranty: max(part warranty from DOP, EW end unless excluded, AMC coverage). */
export function partWarranty(asset: Asset, part: SparePart, ctx: WarrantyContext, on = new Date().toISOString()): { covered: boolean; until: string; basis: string } {
  const partEnd = addMonths(asset.dop, part.warrantyMonths)
  let until = partEnd
  let basis = part.warrantyMonths === 0 ? 'No part warranty' : `Part warranty ${part.warrantyMonths}m`
  const p = ctx.products[asset.productId]
  const stdEnd = addMonths(asset.dop, p?.warrantyMonths ?? 12)
  if (part.warrantyMonths > 0 && stdEnd > until) { until = stdEnd; basis = 'Product warranty' }
  const ew = asset.ewId ? ctx.ewContracts[asset.ewId] : undefined
  if (ew) {
    const plan = ctx.ewPlans[ew.planId]
    if (plan && !plan.excludedPartIds.includes(part.id) && ew.end > until) { until = ew.end; basis = 'Extended warranty' }
  }
  const amc = asset.amcId ? ctx.amcContracts[asset.amcId] : undefined
  if (amc && amc.status === 'Active') {
    const plan = ctx.amcPlans[amc.planId]
    if (plan?.coveredPartIds.includes(part.id) && amc.end > until) { until = amc.end; basis = `AMC ${plan.slab}` }
  }
  return { covered: on <= until, until, basis }
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n')
}
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([toCsv(rows)], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
