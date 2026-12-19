// HSC-style lined writing paper: pages with a red margin warning, floating toolbar
// (pen / highlighter / eraser / select, colours, thickness, finger-draw, undo/redo),
// Apple Pencil writes, finger scrolls when finger-draw is off, palm rejection.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { store, useStore } from '../lib/store'
import { clearInk, loadInk, saveInk, type StoredStroke } from '../lib/inkstore'
import { Tex } from './Tex'
import { Icon } from './Icon'

type Pt = { x: number; y: number; p: number }
type Tool = 'pen' | 'highlighter' | 'eraser' | 'select'
type Stroke = { pts: Pt[]; color: string; w: number; tool: 'pen' | 'highlighter' }
/** Serializable writing paper — used by Papers desk persistence (Lane A). */
export type InkDocument = { v: 1; pages: number; strokes: Stroke[] }
export type InkHandle = {
  exportImage: () => { dataUrl: string; box: { x: number; y: number; w: number; h: number } } | null
  isEmpty: () => boolean
  clear: () => void
  height: () => number
  exportLines: () => InkLine[]
  getDocument: () => InkDocument
  loadDocument: (doc: InkDocument) => void
}
export type InkLine = { canvas: HTMLCanvasElement; y0: number; y1: number }
export type Note = { y: number; verdict: 'ok' | 'error' | 'unclear'; comment: string }

const COLORS = ['#111827', '#1d4ed8', '#b91c1c', '#ca8a04']
const HI_COLORS = ['#fde047aa', '#86efacaa', '#7dd3fcaa', '#f9a8d4aa']
const WIDTHS = [1.6, 2.4, 3.6, 5.2]
const PAGE = 640
const RULE = 36
const MARGIN = 52
/** After the Pencil lifts, ignore leftover palm / touch so the page does not jump. */
const PALM_GRACE_MS = 420
/** Contact larger than this (CSS px) is treated as a palm, not a finger. */
const PALM_SPAN = 28

type ScrollSnap = { el: HTMLElement; top: number; left: number }

function collectScroll(from: HTMLElement | null): ScrollSnap[] {
  const out: ScrollSnap[] = []
  let n: HTMLElement | null = from
  while (n) {
    out.push({ el: n, top: n.scrollTop, left: n.scrollLeft })
    n = n.parentElement
  }
  const root = document.scrollingElement
  if (root instanceof HTMLElement && !out.some((s) => s.el === root)) {
    out.push({ el: root, top: root.scrollTop, left: root.scrollLeft })
  }
  return out
}

function restoreScroll(snaps: ScrollSnap[], skip?: HTMLElement | null) {
  for (const s of snaps) {
    if (skip && s.el === skip) continue
    if (s.el.scrollTop !== s.top) s.el.scrollTop = s.top
    if (s.el.scrollLeft !== s.left) s.el.scrollLeft = s.left
  }
}

function isPenEvent(e: { pointerType: string }) {
  return e.pointerType === 'pen'
}

function isTouchEvent(e: { pointerType: string }) {
  return e.pointerType === 'touch'
}

function isPalmContact(e: { width?: number; height?: number }) {
  const w = e.width ?? 0
  const h = e.height ?? 0
  return w >= PALM_SPAN || h >= PALM_SPAN
}

export const InkCanvas = forwardRef<
  InkHandle,
  {
    notes?: Note[]
    noteBox?: { y: number; h: number } | null
    onChange?: () => void
    compact?: boolean
    /** Persist strokes under this key (practice question id, etc.) */
    storageKey?: string
    /** Absolute canvas Y of first OCR break — draws a gutter band */
    firstBreakY?: number | null
  }
>(function InkCanvas({ notes, noteBox, onChange, compact, storageKey, firstBreakY }, ref) {
  const wrap = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const redo = useRef<Stroke[]>([])
  const cur = useRef<Stroke | null>(null)
  const [pages, setPages] = useState(1)
  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState(COLORS[0])
  const [hiColor, setHiColor] = useState(HI_COLORS[0])
  const [widthIdx, setWidthIdx] = useState(1)
  const [fingerDraw, setFingerDraw] = useState(false)
  const [ready, setReady] = useState(!storageKey)
  const [, force] = useState(0)
  const pencilOnly = useStore((s) => s.settings.pencilOnly)
  const sawPen = useRef(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const height = pages * PAGE

  const ui = useRef({ tool, color, hiColor, widthIdx, fingerDraw, pencilOnly, height })
  ui.current = { tool, color, hiColor, widthIdx, fingerDraw, pencilOnly, height }

  const penId = useRef<number | null>(null)
  const drawId = useRef<number | null>(null)
  const eraseId = useRef<number | null>(null)
  const scrollPtr = useRef<{
    id: number
    y: number
    t: number
    v: number
    moved: boolean
  } | null>(null)
  const rejected = useRef(new Set<number>())
  const palmUntil = useRef(0)
  const scrollLock = useRef<ScrollSnap[]>([])
  const pageLock = useRef<ScrollSnap[]>([])
  const momentumRaf = useRef(0)
  const drawRaf = useRef(0)

  const persist = useCallback(() => {
    if (!storageKey) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      const snap = {
        pages,
        strokes: strokes.current.map(
          (s): StoredStroke => ({
            pts: s.pts.map((p) => ({ x: p.x, y: p.y, p: p.p })),
            color: s.color,
            w: s.w,
            tool: s.tool,
          }),
        ),
      }
      if (!snap.strokes.length) void clearInk(storageKey)
      else void saveInk(storageKey, snap)
    }, 280)
  }, [storageKey, pages])

  useEffect(() => {
    let dead = false
    setReady(!storageKey)
    strokes.current = []
    redo.current = []
    cur.current = null
    setPages(1)
    if (!storageKey) {
      force((n) => n + 1)
      return
    }
    ;(async () => {
      const snap = await loadInk(storageKey)
      if (dead) return
      if (snap?.strokes?.length) {
        strokes.current = snap.strokes as Stroke[]
        setPages(Math.max(1, snap.pages || 1))
      }
      setReady(true)
      force((n) => n + 1)
    })()
    return () => {
      dead = true
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [storageKey])

  const draw = useCallback(() => {
    const c = cv.current
    if (!c) return
    const ctx = c.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const w = c.width / dpr
    const h = c.height / dpr
    ctx.clearRect(0, 0, w, h)

    // paper background
    ctx.fillStyle = getComputedStyle(c).getPropertyValue('--paper-bg') || '#fffef9'
    ctx.fillRect(0, 0, w, h)

    for (let p = 0; p < pages; p++) {
      const y0 = p * PAGE
      // margin band
      ctx.fillStyle = getComputedStyle(c).getPropertyValue('--margin-band') || '#f8e9e9'
      ctx.fillRect(0, y0, MARGIN, PAGE)
      ctx.strokeStyle = '#c45c5c'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(MARGIN, y0 + 8)
      ctx.lineTo(MARGIN, y0 + PAGE - 8)
      ctx.stroke()
      ctx.fillStyle = '#a35454'
      ctx.font = '10px ui-sans-serif, system-ui, sans-serif'
      ctx.save()
      ctx.translate(14, y0 + PAGE / 2)
      ctx.rotate(-Math.PI / 2)
      ctx.textAlign = 'center'
      ctx.fillText('Do NOT write in this area', 0, 0)
      ctx.restore()
      // ruled lines
      ctx.strokeStyle = getComputedStyle(c).getPropertyValue('--rule') || '#e5e7eb'
      ctx.lineWidth = 1
      for (let y = y0 + RULE; y < y0 + PAGE; y += RULE) {
        ctx.beginPath()
        ctx.moveTo(MARGIN + 4, y)
        ctx.lineTo(w - 8, y)
        ctx.stroke()
      }
      // page break
      if (p < pages - 1) {
        ctx.strokeStyle = '#d4d0c4'
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(0, y0 + PAGE)
        ctx.lineTo(w, y0 + PAGE)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }

    const all = cur.current ? [...strokes.current, cur.current] : strokes.current
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const s of all) {
      ctx.globalCompositeOperation = s.tool === 'highlighter' ? 'multiply' : 'source-over'
      ctx.strokeStyle = s.color
      ctx.globalAlpha = s.tool === 'highlighter' ? 0.55 : 1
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
        ctx.lineWidth = s.w * (s.tool === 'highlighter' ? 1 : 0.55 + 0.9 * ((a.p + b.p) / 2))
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
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }, [pages])

  const drawRef = useRef(draw)
  drawRef.current = draw

  const scheduleDraw = useCallback(() => {
    if (drawRaf.current) return
    drawRaf.current = requestAnimationFrame(() => {
      drawRaf.current = 0
      drawRef.current()
    })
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
    const raw = 'pressure' in e ? e.pressure : 0
    const p = e.pointerType === 'pen' ? (raw > 0 ? raw : 0.5) : 0.5
    return { x: e.clientX - r.left, y: e.clientY - r.top, p }
  }

  const eraseAt = (pt: Pt) => {
    const before = strokes.current.length
    const rad = 16 + WIDTHS[ui.current.widthIdx]
    strokes.current = strokes.current.filter((s) => !s.pts.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < rad))
    if (strokes.current.length !== before) {
      draw()
      onChange?.()
      persist()
      force((n) => n + 1)
    }
  }

  const stopMomentum = () => {
    if (momentumRaf.current) {
      cancelAnimationFrame(momentumRaf.current)
      momentumRaf.current = 0
    }
  }

  const startMomentum = (v0: number) => {
    stopMomentum()
    const el = scroller.current
    if (!el || Math.abs(v0) < 0.04) return
    let v = v0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(32, now - last)
      last = now
      el.scrollTop += v * dt
      v *= Math.pow(0.92, dt / 16)
      const max = el.scrollHeight - el.clientHeight
      if (el.scrollTop <= 0 || el.scrollTop >= max - 0.5 || Math.abs(v) < 0.02) {
        momentumRaf.current = 0
        return
      }
      momentumRaf.current = requestAnimationFrame(tick)
    }
    momentumRaf.current = requestAnimationFrame(tick)
  }

  const lockPaper = () => {
    scrollLock.current = collectScroll(scroller.current)
  }

  const holdPaper = () => {
    restoreScroll(scrollLock.current)
  }

  const lockOuterPage = () => {
    const sc = scroller.current
    pageLock.current = collectScroll(sc?.parentElement ?? null)
  }

  const holdOuterPage = () => {
    restoreScroll(pageLock.current)
  }

  const palmBlocking = () => penId.current != null || performance.now() < palmUntil.current

  const fingerMayDraw = () => {
    const { fingerDraw: fd, pencilOnly: po, tool: t } = ui.current
    if (t === 'select') return false
    if (po) return false
    if (!fd) return false
    if (sawPen.current && !fd) return false
    return true
  }

  const beginStroke = (e: React.PointerEvent) => {
    const { tool: t, color: col, hiColor: hi, widthIdx: wi } = ui.current
    const pt = pos(e)
    if (t === 'eraser' || e.button === 5) {
      eraseId.current = e.pointerId
      eraseAt(pt)
      return
    }
    if (t === 'select') return
    const inkTool = t === 'highlighter' ? 'highlighter' : 'pen'
    cur.current = {
      pts: [pt],
      color: inkTool === 'highlighter' ? hi : col,
      w: inkTool === 'highlighter' ? WIDTHS[wi] * 3.2 : WIDTHS[wi],
      tool: inkTool,
    }
    drawId.current = e.pointerId
    redo.current = []
    draw()
  }

  const extendStroke = (e: React.PointerEvent) => {
    if (eraseId.current === e.pointerId) {
      eraseAt(pos(e))
      return
    }
    if (drawId.current !== e.pointerId || !cur.current) return
    const native = e.nativeEvent as PointerEvent
    const co = native.getCoalescedEvents?.()
    const evs = co && co.length ? co : [native]
    for (const ce of evs) cur.current.pts.push(pos(ce))
    scheduleDraw()
    const last = cur.current.pts[cur.current.pts.length - 1]
    if (last.y > ui.current.height - 80) setPages((p) => p + 1)
  }

  const finishStroke = () => {
    eraseId.current = null
    drawId.current = null
    if (cur.current) {
      strokes.current.push(cur.current)
      cur.current = null
      draw()
      onChange?.()
      persist()
      force((n) => n + 1)
    }
  }

  const startScroll = (e: React.PointerEvent) => {
    stopMomentum()
    lockOuterPage()
    scrollPtr.current = {
      id: e.pointerId,
      y: e.clientY,
      t: performance.now(),
      v: 0,
      moved: false,
    }
  }

  const moveScroll = (e: React.PointerEvent) => {
    const s = scrollPtr.current
    const el = scroller.current
    if (!s || s.id !== e.pointerId || !el) return
    const now = performance.now()
    const dy = s.y - e.clientY
    if (Math.abs(dy) > 0.5) s.moved = true
    el.scrollTop += dy
    const dt = now - s.t
    if (dt > 0) s.v = dy / dt
    s.y = e.clientY
    s.t = now
    holdOuterPage()
  }

  const endScroll = (pointerId: number) => {
    const s = scrollPtr.current
    if (!s || s.id !== pointerId) return
    scrollPtr.current = null
    if (s.moved) startMomentum(s.v)
    holdOuterPage()
  }

  const capture = (e: React.PointerEvent) => {
    try {
      cv.current?.setPointerCapture(e.pointerId)
    } catch {
      /* already released */
    }
  }

  const onDown = (e: React.PointerEvent) => {
    if (isPenEvent(e)) {
      sawPen.current = true
      // A resting palm must not keep scrolling once the Pencil lands.
      if (scrollPtr.current) {
        rejected.current.add(scrollPtr.current.id)
        scrollPtr.current = null
        stopMomentum()
      }
      penId.current = e.pointerId
      palmUntil.current = performance.now() + PALM_GRACE_MS
      lockPaper()
      e.preventDefault()
      capture(e)
      if (ui.current.tool === 'select') {
        startScroll(e)
        return
      }
      beginStroke(e)
      return
    }

    if (isTouchEvent(e)) {
      if (palmBlocking() || isPalmContact(e) || rejected.current.has(e.pointerId)) {
        rejected.current.add(e.pointerId)
        e.preventDefault()
        return
      }
      if (fingerMayDraw()) {
        e.preventDefault()
        capture(e)
        beginStroke(e)
        return
      }
      // Finger (or select): scroll the writing paper, never draw.
      e.preventDefault()
      capture(e)
      startScroll(e)
      return
    }

    // mouse
    e.preventDefault()
    capture(e)
    if (ui.current.tool === 'select') {
      startScroll(e)
      return
    }
    beginStroke(e)
  }

  const onMove = (e: React.PointerEvent) => {
    if (rejected.current.has(e.pointerId)) {
      e.preventDefault()
      return
    }
    if (isPenEvent(e) && penId.current === e.pointerId) {
      e.preventDefault()
      if (scrollPtr.current?.id === e.pointerId) moveScroll(e)
      else {
        holdPaper()
        extendStroke(e)
        holdPaper()
      }
      return
    }
    if (isTouchEvent(e) && palmBlocking()) {
      e.preventDefault()
      rejected.current.add(e.pointerId)
      return
    }
    if (scrollPtr.current?.id === e.pointerId) {
      e.preventDefault()
      moveScroll(e)
      return
    }
    if (drawId.current === e.pointerId || eraseId.current === e.pointerId) {
      e.preventDefault()
      extendStroke(e)
    }
  }

  const onUp = (e: React.PointerEvent) => {
    if (rejected.current.has(e.pointerId)) {
      rejected.current.delete(e.pointerId)
      return
    }
    if (scrollPtr.current?.id === e.pointerId) endScroll(e.pointerId)
    if (drawId.current === e.pointerId || eraseId.current === e.pointerId) finishStroke()
    if (penId.current === e.pointerId) {
      penId.current = null
      palmUntil.current = performance.now() + PALM_GRACE_MS
      holdPaper()
      scrollLock.current = []
    }
  }

  // Native, non-passive touch listeners: iPad Safari scrolls from touch events,
  // so CSS touch-action plus preventDefault keeps the page still under the Pencil.
  useEffect(() => {
    const canvas = cv.current
    if (!canvas) return

    const stylusTouch = (ev: TouchEvent) => {
      for (let i = 0; i < ev.changedTouches.length; i++) {
        const t = ev.changedTouches[i] as Touch & { touchType?: string }
        if (t.touchType === 'stylus') return true
      }
      return false
    }

    const onTouchStart = (ev: TouchEvent) => {
      if (stylusTouch(ev) || palmBlocking()) ev.preventDefault()
    }
    const onTouchMove = (ev: TouchEvent) => {
      if (stylusTouch(ev) || palmBlocking() || scrollPtr.current || drawId.current != null || eraseId.current != null) {
        ev.preventDefault()
      }
      if (penId.current != null) holdPaper()
      else if (scrollPtr.current) holdOuterPage()
    }
    const onDocTouchMove = (ev: TouchEvent) => {
      if (penId.current != null || (palmBlocking() && stylusTouch(ev))) ev.preventDefault()
      if (penId.current != null) holdPaper()
    }

    const opts: AddEventListenerOptions = { passive: false }
    canvas.addEventListener('touchstart', onTouchStart, opts)
    canvas.addEventListener('touchmove', onTouchMove, opts)
    document.addEventListener('touchmove', onDocTouchMove, opts)

    const onScroll = () => {
      if (penId.current != null) holdPaper()
      else if (scrollPtr.current) holdOuterPage()
    }
    const locked = collectScroll(scroller.current)
    for (const s of locked) s.el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart, opts)
      canvas.removeEventListener('touchmove', onTouchMove, opts)
      document.removeEventListener('touchmove', onDocTouchMove, opts)
      for (const s of locked) s.el.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
      stopMomentum()
      if (drawRaf.current) cancelAnimationFrame(drawRaf.current)
    }
  }, [])

  useImperativeHandle(ref, () => ({
    isEmpty: () => strokes.current.length === 0,
    height: () => height,
    clear: () => {
      strokes.current = []
      redo.current = []
      draw()
      force((n) => n + 1)
      if (storageKey) void clearInk(storageKey)
      onChange?.()
    },
    getDocument: () => ({
      v: 1 as const,
      pages,
      strokes: strokes.current.map((s) => ({ ...s, pts: s.pts.map((p) => ({ ...p })) })),
    }),
    loadDocument: (doc: InkDocument) => {
      strokes.current = (doc?.strokes ?? []).map((s) => ({
        ...s,
        pts: (s.pts ?? []).map((p) => ({ ...p })),
        tool: s.tool === 'highlighter' ? 'highlighter' : 'pen',
      }))
      redo.current = []
      setPages(Math.max(1, doc?.pages || 1))
      requestAnimationFrame(() => {
        draw()
        force((n) => n + 1)
      })
    },
    exportLines: () => {
      type G = { ss: Stroke[]; t: number; b: number; l: number; r: number }
      const boxes = strokes.current
        .filter((st) => st.tool === 'pen' && st.pts.length)
        .map((st) => {
          const ys = st.pts.map((p) => p.y)
          const xs = st.pts.map((p) => p.x)
          return { st, t: Math.min(...ys), b: Math.max(...ys), l: Math.min(...xs), r: Math.max(...xs) }
        })
        .sort((a, b) => a.t - b.t)
      const groups: G[] = []
      for (const bx of boxes) {
        const g = groups[groups.length - 1]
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
      for (const s of strokes.current.filter((st) => st.tool === 'pen')) {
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
    persist()
  }
  const redoFn = () => {
    const s = redo.current.pop()
    if (s) strokes.current.push(s)
    draw()
    force((n) => n + 1)
    persist()
  }
  const clearAll = () => {
    strokes.current = []
    redo.current = []
    draw()
    force((n) => n + 1)
    onChange?.()
    if (storageKey) void clearInk(storageKey)
  }
  const deleteLastPage = () => {
    if (pages <= 1) return
    const cut = (pages - 1) * PAGE
    strokes.current = strokes.current.filter((s) => Math.min(...s.pts.map((p) => p.y)) < cut - 4)
    setPages((p) => p - 1)
    onChange?.()
    persist()
  }

  useEffect(() => {
    if (!ready) return
    draw()
  }, [ready, draw, pages])

  const swatches = tool === 'highlighter' ? HI_COLORS : COLORS
  const activeColor = tool === 'highlighter' ? hiColor : color

  const absNoteY = (n: Note) => (noteBox ? noteBox.y + n.y * noteBox.h : n.y)

  return (
    <div className={`ink ${compact ? 'compact' : ''}${!ready ? ' loading' : ''}`}>
      <div className="ink-pagebar">
        <span className="ink-page-label">
          <Icon name="write" size={14} /> Writing paper
          <span className="ink-page-count">
            · {pages} page{pages === 1 ? '' : 's'}
            {storageKey ? ' · saved on this device' : ''}
          </span>
        </span>
        <span className="grow" />
        {typeof firstBreakY === 'number' && (
          <span className="ink-break-chip" title="First step that doesn’t follow">
            First break
          </span>
        )}
        <button type="button" onClick={() => setPages((p) => p + 1)} title="Add another page">
          + page
        </button>
        <button type="button" className="danger-soft" onClick={deleteLastPage} disabled={pages <= 1} title="Delete last page">
          Delete
        </button>
      </div>
      <div className="ink-scroll" ref={scroller}>
        <div className="ink-wrap" ref={wrap}>
          <canvas
            ref={cv}
            className="ink-canvas"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onLostPointerCapture={onUp}
          />
          {typeof firstBreakY === 'number' && (
            <div className="ink-break-band" style={{ top: Math.max(0, firstBreakY - 10) }} aria-hidden />
          )}
          {notes && noteBox && (
            <div className="ink-notes">
              {notes
                .filter((n) => n.comment || n.verdict !== 'ok')
                .map((n, i) => (
                  <div key={i} className={`ink-note ${n.verdict}`} style={{ top: absNoteY(n) - 14 }}>
                    <span className="dot">{n.verdict === 'ok' ? '✓' : n.verdict === 'error' ? '✗' : '?'}</span>
                    <Tex src={n.comment || (n.verdict === 'ok' ? 'Good' : '')} block={false} />
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
      <div className="ink-toolbar" role="toolbar" aria-label="Writing tools">
        <button type="button" className={tool === 'pen' ? 'on' : ''} onClick={() => setTool('pen')} title="Pen">
          <Icon name="pen" size={16} />
          <span className="tb-label">Pen</span>
        </button>
        <button type="button" className={tool === 'highlighter' ? 'on' : ''} onClick={() => setTool('highlighter')} title="Highlighter">
          <Icon name="highlighter" size={16} />
          <span className="tb-label">Highlight</span>
        </button>
        <button type="button" className={tool === 'eraser' ? 'on' : ''} onClick={() => setTool('eraser')} title="Eraser">
          <Icon name="eraser" size={16} />
          <span className="tb-label">Erase</span>
        </button>
        <button type="button" className={tool === 'select' ? 'on' : ''} onClick={() => setTool('select')} title="Scroll / select">
          <Icon name="hand" size={16} />
          <span className="tb-label">Scroll</span>
        </button>
        <span className="ink-sep" />
        <button
          type="button"
          className={`finger-toggle ${fingerDraw ? 'on' : ''}`}
          onClick={() => {
            setFingerDraw((f) => !f)
            if (!fingerDraw) store.setSettings({ pencilOnly: false })
          }}
          title="Allow finger drawing"
        >
          <Icon name="finger" size={16} />
          <span className="tb-label">Finger {fingerDraw ? 'ON' : 'OFF'}</span>
        </button>
        <span className="ink-sep" />
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            className={`swatch ${activeColor === c && (tool === 'pen' || tool === 'highlighter') ? 'on' : ''}`}
            style={{ background: c.length === 9 ? c.slice(0, 7) : c }}
            onClick={() => {
              if (tool === 'highlighter') setHiColor(c)
              else {
                setColor(c)
                setTool('pen')
              }
            }}
            aria-label="colour"
          />
        ))}
        <label className="width-slider" title="Stroke width">
          <input type="range" min={0} max={WIDTHS.length - 1} value={widthIdx} onChange={(e) => setWidthIdx(Number(e.target.value))} />
          <span>{['S', 'M', 'L', 'XL'][widthIdx]}</span>
        </label>
        <span className="grow" />
        <button type="button" onClick={undo} disabled={!strokes.current.length} title="Undo">
          <Icon name="undo" size={16} />
        </button>
        <button type="button" onClick={redoFn} disabled={!redo.current.length} title="Redo">
          <Icon name="redo" size={16} />
        </button>
        <button type="button" onClick={clearAll} title="Clear all ink">
          <Icon name="trash" size={16} />
        </button>
      </div>
    </div>
  )
})
