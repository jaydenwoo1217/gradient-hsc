// Handwriting canvas tuned for Apple Pencil: pressure-sensitive strokes,
// coalesced events for smooth lines, palm rejection (finger touches are ignored
// once a pencil has been used), stroke eraser, undo/redo, and growable paper.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { store, useStore } from '../lib/store'
import { Tex } from './Tex'

type Pt = { x: number; y: number; p: number }
type Stroke = { pts: Pt[]; color: string; w: number }
export type InkHandle = {
  exportImage: () => { dataUrl: string; box: { x: number; y: number; w: number; h: number } } | null
  isEmpty: () => boolean
  clear: () => void
  height: () => number
  /** Split the writing into lines (top to bottom) and render each as a PNG for recognition */
  exportLines: () => InkLine[]
}
export type InkLine = { canvas: HTMLCanvasElement; y0: number; y1: number }
export type Note = { y: number; verdict: 'ok' | 'error' | 'unclear'; comment: string }

const COLORS = ['#111827', '#1d4ed8', '#b91c1c']

export const InkCanvas = forwardRef<InkHandle, { notes?: Note[]; noteBox?: { y: number; h: number } | null; onChange?: () => void }>(function InkCanvas({ notes, noteBox, onChange }, ref) {
  const wrap = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const redo = useRef<Stroke[]>([])
  const cur = useRef<Stroke | null>(null)
  const [height, setHeight] = useState(520)
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen')
  const [color, setColor] = useState(COLORS[0])
  const [, force] = useState(0)
  const pencilOnly = useStore((s) => s.settings.pencilOnly)
  const sawPen = useRef(false)

  const draw = useCallback(() => {
    const c = cv.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    // ruled lines
    ctx.strokeStyle = getComputedStyle(c).getPropertyValue('--rule') || '#e5e7eb'
    ctx.lineWidth = 1
    for (let y = 48; y < c.height / dpr; y += 48) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(c.width / dpr, y)
      ctx.stroke()
    }
    const all = cur.current ? [...strokes.current, cur.current] : strokes.current
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const s of all) {
      ctx.strokeStyle = s.color
      const pts = s.pts
      if (pts.length === 1) {
        ctx.beginPath()
        ctx.arc(pts[0].x, pts[0].y, s.w * 0.6, 0, Math.PI * 2)
        ctx.fillStyle = s.color
        ctx.fill()
        continue
      }
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        ctx.lineWidth = s.w * (0.55 + 0.9 * ((a.p + b.p) / 2))
        ctx.beginPath()
        if (i >= 2) {
          const z = pts[i - 2]
          ctx.moveTo((z.x + a.x) / 2, (z.y + a.y) / 2)
          ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
        } else {
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
        }
        ctx.stroke()
      }
    }
  }, [])

  const resize = useCallback(() => {
    const c = cv.current
    const w = wrap.current
    if (!c || !w) return
    const dpr = window.devicePixelRatio || 1
    const width = w.clientWidth
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    c.style.width = `${width}px`
    c.style.height = `${height}px`
    draw()
  }, [height, draw])

  useEffect(() => {
    resize()
    const ro = new ResizeObserver(resize)
    if (wrap.current) ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [resize])

  const pos = (e: PointerEvent | React.PointerEvent): Pt => {
    const r = cv.current!.getBoundingClientRect()
    const p = e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5
    return { x: e.clientX - r.left, y: e.clientY - r.top, p }
  }

  const eraseAt = (pt: Pt) => {
    const before = strokes.current.length
    strokes.current = strokes.current.filter((s) => !s.pts.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < 14))
    if (strokes.current.length !== before) {
      draw()
      onChange?.()
    }
  }

  const ignore = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') sawPen.current = true
    return e.pointerType === 'touch' && (pencilOnly || sawPen.current)
  }

  const onDown = (e: React.PointerEvent) => {
    if (ignore(e)) return
    e.preventDefault()
    cv.current!.setPointerCapture(e.pointerId)
    const pt = pos(e)
    if (tool === 'eraser' || e.button === 5) return eraseAt(pt)
    cur.current = { pts: [pt], color, w: 2.4 }
    redo.current = []
    draw()
  }
  const onMove = (e: React.PointerEvent) => {
    if (ignore(e)) return
    if (tool === 'eraser' && e.buttons) return eraseAt(pos(e))
    if (!cur.current) return
    const co = (e.nativeEvent as PointerEvent).getCoalescedEvents?.()
    const evs = co && co.length ? co : [e.nativeEvent]
    for (const ce of evs) cur.current.pts.push(pos(ce))
    draw()
    // grow the page when writing near the bottom
    const last = cur.current.pts[cur.current.pts.length - 1]
    if (last.y > height - 80) setHeight((h) => h + 240)
  }
  const onUp = () => {
    if (cur.current) {
      strokes.current.push(cur.current)
      cur.current = null
      draw()
      onChange?.()
      force((n) => n + 1)
    }
  }

  useImperativeHandle(ref, () => ({
    isEmpty: () => strokes.current.length === 0,
    height: () => height,
    clear: () => {
      strokes.current = []
      redo.current = []
      draw()
      force((n) => n + 1)
    },
    exportLines: () => {
      type G = { ss: Stroke[]; t: number; b: number; l: number; r: number }
      const boxes = strokes.current
        .filter((st) => st.pts.length)
        .map((st) => {
          const ys = st.pts.map((p) => p.y)
          const xs = st.pts.map((p) => p.x)
          return { st, t: Math.min(...ys), b: Math.max(...ys), l: Math.min(...xs), r: Math.max(...xs) }
        })
        .sort((a, b) => a.t - b.t)
      const groups: G[] = []
      for (const bx of boxes) {
        const g = groups[groups.length - 1]
        // A new line starts when the stroke begins clearly below everything so far
        // (fractions and exponents stay with their line because they overlap or nearly touch it)
        if (g && bx.t < g.b + 10) {
          g.ss.push(bx.st)
          g.b = Math.max(g.b, bx.b)
          g.l = Math.min(g.l, bx.l)
          g.r = Math.max(g.r, bx.r)
        } else groups.push({ ss: [bx.st], t: bx.t, b: bx.b, l: bx.l, r: bx.r })
      }
      return groups
        .filter((g) => g.b - g.t > 4 || g.r - g.l > 12)
        .map((g) => {
          const pad = 14
          const w = g.r - g.l + pad * 2
          const h = g.b - g.t + pad * 2
          const scale = Math.min(3, 900 / w, 300 / h)
          const out = document.createElement('canvas')
          out.width = Math.max(32, Math.round(w * scale))
          out.height = Math.max(32, Math.round(h * scale))
          const ctx = out.getContext('2d')!
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, out.width, out.height)
          ctx.scale(scale, scale)
          ctx.translate(-g.l + pad, -g.t + pad)
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.strokeStyle = '#000'
          for (const st of g.ss) {
            ctx.beginPath()
            st.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
            ctx.lineWidth = Math.max(2, st.w * 1.2)
            ctx.stroke()
          }
          return { canvas: out, y0: g.t, y1: g.b }
        })
    },
    exportImage: () => {
      if (!strokes.current.length) return null
      let x0 = Infinity,
        y0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity
      for (const s of strokes.current)
        for (const p of s.pts) {
          x0 = Math.min(x0, p.x)
          y0 = Math.min(y0, p.y)
          x1 = Math.max(x1, p.x)
          y1 = Math.max(y1, p.y)
        }
      const pad = 24
      x0 = Math.max(0, x0 - pad)
      y0 = Math.max(0, y0 - pad)
      x1 += pad
      y1 += pad
      const w = x1 - x0
      const h = y1 - y0
      const scale = Math.min(2, 1568 / Math.max(w, h))
      const out = document.createElement('canvas')
      out.width = Math.round(w * scale)
      out.height = Math.round(h * scale)
      const ctx = out.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, out.width, out.height)
      ctx.scale(scale, scale)
      ctx.translate(-x0, -y0)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const s of strokes.current) {
        ctx.strokeStyle = s.color === COLORS[0] ? '#000' : s.color
        ctx.beginPath()
        s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
        ctx.lineWidth = s.w * 1.1
        ctx.stroke()
      }
      return { dataUrl: out.toDataURL('image/png'), box: { x: x0, y: y0, w, h } }
    },
  }))

  const undo = () => {
    const s = strokes.current.pop()
    if (s) redo.current.push(s)
    draw()
    force((n) => n + 1)
    onChange?.()
  }
  const redoFn = () => {
    const s = redo.current.pop()
    if (s) strokes.current.push(s)
    draw()
    force((n) => n + 1)
  }

  return (
    <div className="ink">
      <div className="ink-tools">
        <button className={tool === 'pen' ? 'on' : ''} onClick={() => setTool('pen')} title="Pen">✏️</button>
        <button className={tool === 'eraser' ? 'on' : ''} onClick={() => setTool('eraser')} title="Stroke eraser">🧽</button>
        {COLORS.map((c) => (
          <button key={c} className={`swatch ${color === c && tool === 'pen' ? 'on' : ''}`} style={{ background: c }} onClick={() => { setColor(c); setTool('pen') }} aria-label="colour" />
        ))}
        <span className="grow" />
        <button onClick={undo} disabled={!strokes.current.length} title="Undo">↶</button>
        <button onClick={redoFn} disabled={!redo.current.length} title="Redo">↷</button>
        <button onClick={() => setHeight((h) => h + 300)} title="More paper">＋ space</button>
        <button
          onClick={() => {
            strokes.current = []
            draw()
            force((n) => n + 1)
            onChange?.()
          }}
          title="Clear"
        >
          Clear
        </button>
        <label className="pencil-toggle" title="Ignore finger touches (palm rejection)">
          <input type="checkbox" checked={pencilOnly} onChange={(e) => store.setSettings({ pencilOnly: e.target.checked })} /> Pencil only
        </label>
      </div>
      <div className="ink-wrap" ref={wrap}>
        <canvas ref={cv} className="ink-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp} />
        {notes && noteBox && (
          <div className="ink-notes">
            {notes
              .filter((n) => n.comment || n.verdict !== 'ok')
              .map((n, i) => (
                <div key={i} className={`ink-note ${n.verdict}`} style={{ top: noteBox.y + n.y * noteBox.h - 14 }}>
                  <span className="dot">{n.verdict === 'ok' ? '✓' : n.verdict === 'error' ? '✗' : '?'}</span>
                  <Tex src={n.comment || (n.verdict === 'ok' ? 'Good' : '')} block={false} />
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  )
})
