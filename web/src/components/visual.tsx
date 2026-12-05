import { useMemo } from 'react'
import { clsx } from 'clsx'

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PALETTE = [' ', ' ', '.', ':', '-', '=', '+', 'x', 'x', '*']

/**
 * Decorative halftone made of ASCII characters ("+x=-:"), like the reference shots.
 * `band` is dense at the top and fades out; `blobs` draws soft continent-like shapes.
 */
export function AsciiField({ cols = 260, rows = 60, variant = 'band', seed = 7, className }: { cols?: number; rows?: number; variant?: 'band' | 'blobs'; seed?: number; className?: string }) {
  const text = useMemo(() => {
    const r = rng(seed)
    const lines: string[] = []
    for (let y = 0; y < rows; y++) {
      let line = ''
      for (let x = 0; x < cols; x++) {
        let d: number
        if (variant === 'band') {
          const n = Math.sin(x * 0.07 + seed) * 0.5 + Math.sin(x * 0.021 + y * 0.3) * 0.5
          d = 1.05 - (y / rows) * 1.5 + n * 0.25
        } else {
          const n =
            Math.sin(x * 0.045 + seed) * Math.cos(y * 0.13 - 0.6) +
            Math.sin(x * 0.019 + y * 0.09 + 1.3) * 0.9 +
            Math.sin(x * 0.11 - y * 0.07) * 0.25
          const top = Math.max(0, 1 - y / (rows * 0.18))
          d = (n + 0.35) / 1.9 + top * 0.9
        }
        const idx = Math.floor(d * PALETTE.length + (r() - 0.5) * 2.2)
        line += PALETTE[Math.max(0, Math.min(PALETTE.length - 1, idx))]
      }
      lines.push(line)
    }
    return lines.join('\n')
  }, [cols, rows, variant, seed])
  return (
    <pre aria-hidden="true" className={clsx('pointer-events-none select-none overflow-hidden whitespace-pre font-mono text-[9px] leading-[11px] tracking-[0.5px]', className)}>
      {text}
    </pre>
  )
}

const AV_COLORS = ['#fde2cf', '#dbe7ff', '#e5dcfb', '#d6f1e4', '#fbe0e6', '#fff0c2', '#d9eef7', '#efe4d6']
export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }) {
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const initials = name.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  return (
    <span
      className={clsx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-slate-700 ring-2 ring-white', className)}
      style={{ width: size, height: size, background: AV_COLORS[h % AV_COLORS.length], fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  )
}

export function Mark({ size = 28, dark = true }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="13" fill={dark ? '#1C1F26' : '#FFFFFF'} />
      <path d="M4.5 15.5c2.6-5 5-5 7.2-1.6 2.2 3.4 4.6 3.4 7.4-2.4" stroke={dark ? '#FFFFFF' : '#1C1F26'} strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="4.5" cy="15.5" r="1.6" fill="#6497F6" />
      <circle cx="21.5" cy="10.2" r="1.6" fill="#6497F6" />
    </svg>
  )
}
