import { useEffect, useRef } from 'react'

type Dot = { x: number; y: number; ring: boolean; accent: boolean; delay: number }

function hash(x: number, y: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return s - Math.floor(s)
}

/**
 * A wordmark drawn as a halftone of dots and rings. Dots sweep in from the left
 * when it scrolls into view and swell toward the pointer.
 */
export default function DotWordmark({ text = 'throughline', className }: { text?: string; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = wrap.current!
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let dots: Dot[] = []
    let step = 8
    let w = 0, h = 0
    let start = 0
    let visible = false
    let raf = 0
    const mouse = { x: -9999, y: -9999, active: false }

    const build = () => {
      w = el.clientWidth
      h = Math.round(w * 0.28)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = w * dpr; cv.height = h * dpr
      cv.style.width = `${w}px`; cv.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const off = document.createElement('canvas')
      off.width = w; off.height = h
      const o = off.getContext('2d')!
      let size = h * 0.9
      o.font = `700 ${size}px Inter, system-ui, sans-serif`
      const measured = o.measureText(text).width
      size = size * Math.min(1, (w * 0.98) / measured)
      o.font = `700 ${size}px Inter, system-ui, sans-serif`
      o.textBaseline = 'alphabetic'
      const tw = o.measureText(text).width
      const x0 = (w - tw) / 2
      const base = h * 0.74
      o.fillStyle = '#000'
      o.fillText(text, x0, base)

      // the tittle of the "i" becomes the blue accent
      const iAt = text.lastIndexOf('i')
      const iFrom = iAt >= 0 ? x0 + o.measureText(text.slice(0, iAt)).width : -1
      const iTo = iAt >= 0 ? x0 + o.measureText(text.slice(0, iAt + 1)).width : -1
      const xHeightTop = base - size * 0.54

      step = Math.max(5, Math.round(w / 170))
      const data = o.getImageData(0, 0, w, h).data
      dots = []
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const a = data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3]
          if (a < 140) continue
          const r = hash(x, y)
          dots.push({ x, y, ring: r > 0.58, accent: x >= iFrom && x <= iTo && y < xHeightTop - step * 0.6, delay: (x / w) * 900 + r * 260 })
        }
      }
      draw(performance.now())
    }

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h)
      const t = reduce ? Infinity : !start ? -1 : now - start
      const base = step * 0.34
      let animating = false
      for (const d of dots) {
        const p = t === Infinity ? 1 : Math.max(0, Math.min(1, (t - d.delay) / 500))
        if (p < 1) animating = true
        if (p <= 0) continue
        let scale = 1, glow = 0
        if (mouse.active) {
          const dist = Math.hypot(d.x - mouse.x, d.y - mouse.y)
          const R = step * 12
          if (dist < R) { glow = 1 - dist / R; scale = 1 + glow * 0.7 }
        }
        const r = base * scale * (0.4 + 0.6 * p)
        const alpha = p * (d.accent ? 1 : 0.78 + glow * 0.22)
        const color = d.accent ? `rgba(100,151,246,${alpha})` : glow > 0.05 ? `rgba(${Math.round(255 - glow * 155)},${Math.round(255 - glow * 104)},${Math.round(255 - glow * 9)},${alpha})` : `rgba(255,255,255,${alpha})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2)
        if (d.ring && !d.accent) { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, r * 0.42); ctx.stroke() }
        else { ctx.fillStyle = color; ctx.fill() }
      }
      return animating
    }

    const loop = (now: number) => {
      const busy = draw(now)
      raf = busy || mouse.active ? requestAnimationFrame(loop) : 0
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop) }

    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !visible) { visible = true; start = performance.now(); kick() }
    }, { threshold: 0.25 })
    const onMove = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect()
      mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.active = !reduce
      kick()
    }
    const onLeave = () => { mouse.active = false; kick() }
    const ro = new ResizeObserver(() => build())

    document.fonts?.ready.then(build) ?? build()
    ro.observe(el)
    io.observe(el)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave) }
  }, [text])

  return (
    <div ref={wrap} className={className} role="img" aria-label={text}>
      <canvas ref={canvas} style={{ display: 'block' }} />
    </div>
  )
}
