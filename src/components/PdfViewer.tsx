// Local PDF viewer powered by pdf.js — every page in one continuous scroll.
import { useEffect, useRef, useState } from 'react'
import { loadPdfBytes } from '../lib/library'
import { Icon } from './Icon'

type Props = {
  /** Object URL, remote URL, or ArrayBuffer source */
  src: string | ArrayBuffer | null
  title?: string
  className?: string
}

type PdfDoc = {
  numPages: number
  getPage: (n: number) => Promise<PdfPage>
  cleanup?: () => Promise<void>
  destroy?: () => Promise<void>
}

type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number }
  render: (o: {
    canvasContext: CanvasRenderingContext2D
    viewport: { width: number; height: number }
  }) => { promise: Promise<void>; cancel: () => void }
}

type PageSize = { width: number; height: number }

export function PdfViewer({ src, title, className }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pdfRef = useRef<PdfDoc | null>(null)
  const slotRefs = useRef<(HTMLDivElement | null)[]>([])
  const rendered = useRef(new Map<number, { cancel: () => void }>())
  const [pages, setPages] = useState(0)
  const [page, setPage] = useState(1)
  const [sizes, setSizes] = useState<PageSize[]>([])
  const [scale, setScale] = useState(1)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadPct, setLoadPct] = useState(0)
  const [width, setWidth] = useState(640)
  const [pageReady, setPageReady] = useState(false)

  useEffect(() => {
    let dead = false
    const run = async () => {
      if (!src) return
      setLoading(true)
      setLoadPct(0)
      setErr('')
      setPage(1)
      setPages(0)
      setSizes([])
      setPageReady(false)
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
        const bytes = await loadPdfBytes(src)
        if (dead) return
        const assetRoot = new URL(import.meta.env.BASE_URL || './', window.location.href)
        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(bytes),
          wasmUrl: new URL('pdfjs/wasm/', assetRoot).href,
          cMapUrl: new URL('pdfjs/cmaps/', assetRoot).href,
          cMapPacked: true,
          standardFontDataUrl: new URL('pdfjs/standard_fonts/', assetRoot).href,
        })
        loadingTask.onProgress = (p: { loaded: number; total: number }) => {
          if (dead || !p.total) return
          setLoadPct(Math.min(99, Math.round((100 * p.loaded) / p.total)))
        }
        const doc = (await loadingTask.promise) as unknown as PdfDoc
        if (dead) {
          await doc.destroy?.()
          return
        }
        const nextSizes: PageSize[] = []
        for (let n = 1; n <= doc.numPages; n++) {
          const p = await doc.getPage(n)
          const vp = p.getViewport({ scale: 1 })
          nextSizes.push({ width: vp.width, height: vp.height })
        }
        if (dead) {
          await doc.destroy?.()
          return
        }
        pdfRef.current = doc
        setSizes(nextSizes)
        setPages(doc.numPages)
        setLoadPct(100)
        setLoading(false)
      } catch (e) {
        if (!dead) {
          setErr((e as Error).message || 'Could not open PDF')
          setLoading(false)
        }
      }
    }
    run()
    const tasks = rendered.current
    return () => {
      dead = true
      for (const task of tasks.values()) {
        try {
          task.cancel()
        } catch {
          /* ignore */
        }
      }
      tasks.clear()
      const doc = pdfRef.current
      pdfRef.current = null
      void doc?.destroy?.()
    }
  }, [src])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => setWidth(Math.max(280, el.clientWidth - 24))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [loading, pages])

  useEffect(() => {
    const pdf = pdfRef.current
    const root = scrollRef.current
    if (!pdf || !root || !pages || loading) return
    let dead = false
    let current = 1
    let active = 0
    const pending = new Set<number>()
    const painted = new Map<number, HTMLCanvasElement>()
    const fitKey = `${Math.round(width)}:${scale}`

    const markFor = (n: number) => {
      const mark = document.createElement('span')
      mark.className = 'pdfv-page-mark'
      mark.textContent = String(n)
      return mark
    }

    const attach = (n: number) => {
      const slot = slotRefs.current[n]
      const canvas = painted.get(n)
      if (!slot || !canvas) return
      if (slot.querySelector('canvas') !== canvas) slot.replaceChildren(canvas, markFor(n))
      slot.dataset.painted = '1'
      if (n === 1) setPageReady(true)
    }

    const release = (n: number) => {
      const task = rendered.current.get(n)
      if (task) {
        try {
          task.cancel()
        } catch {
          /* ignore */
        }
        rendered.current.delete(n)
      }
      painted.delete(n)
      pending.delete(n)
      const slot = slotRefs.current[n]
      if (slot) {
        slot.replaceChildren(markFor(n))
        delete slot.dataset.painted
      }
    }

    const paint = async (n: number) => {
      const size = sizes[n - 1]
      if (!size || dead) return
      const fit = (width / size.width) * scale
      const existing = painted.get(n)
      if (existing?.dataset.fit === fitKey) {
        attach(n)
        return
      }
      try {
        const p = await pdf.getPage(n)
        if (dead) return
        const viewport = p.getViewport({ scale: fit })
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { alpha: false })
        if (!ctx) return
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = '100%'
        canvas.style.height = 'auto'
        canvas.dataset.fit = fitKey
        canvas.setAttribute('aria-label', `Page ${n}`)
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        const task = p.render({ canvasContext: ctx, viewport })
        rendered.current.set(n, task)
        await task.promise
        if (dead) return
        rendered.current.delete(n)
        painted.set(n, canvas)
        attach(n)
      } catch (e) {
        const msg = (e as Error).message || ''
        rendered.current.delete(n)
        if (!dead && !/cancel/i.test(msg)) setErr(msg)
      }
    }

    const pump = () => {
      while (!dead && active < 3 && pending.size) {
        let next = 0
        let best = Infinity
        for (const n of pending) {
          const dist = Math.abs(n - current) * 10 + (n < current ? 1 : 0)
          if (dist < best) {
            best = dist
            next = n
          }
        }
        if (!next) return
        pending.delete(next)
        active += 1
        void paint(next).finally(() => {
          active -= 1
          pump()
        })
      }
    }

    const want = (n: number) => {
      if (n < 1 || n > pages) return
      const canvas = painted.get(n)
      if (canvas?.dataset.fit === fitKey) {
        attach(n)
        return
      }
      pending.add(n)
      pump()
    }

    const visiblePages = () => {
      const box = root.getBoundingClientRect()
      const found: number[] = []
      for (let n = 1; n <= pages; n++) {
        const slot = slotRefs.current[n]
        if (!slot) continue
        const rect = slot.getBoundingClientRect()
        if (rect.bottom > box.top && rect.top < box.bottom) found.push(n)
      }
      return found
    }

    const ensureAround = (center: number) => {
      current = center
      const visible = visiblePages()
      for (const n of visible) want(n)
      for (let d = 0; d <= 16; d++) {
        want(center + d)
        if (d) want(center - d)
      }
      const keep = new Set<number>(visible)
      for (let n = center - 18; n <= center + 18; n++) keep.add(n)
      for (const n of [...painted.keys()]) {
        if (!keep.has(n)) release(n)
      }
      for (const n of [...pending]) {
        if (!keep.has(n)) pending.delete(n)
      }
    }

    const readCurrent = () => {
      const top = root.getBoundingClientRect().top + 48
      let next = 1
      for (let n = 1; n <= pages; n++) {
        const slot = slotRefs.current[n]
        if (!slot) continue
        if (slot.getBoundingClientRect().top <= top) next = n
      }
      return next
    }

    const onScroll = () => {
      const next = readCurrent()
      setPage(next)
      ensureAround(next)
    }

    ensureAround(1)
    root.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      dead = true
      root.removeEventListener('scroll', onScroll)
      for (const task of rendered.current.values()) {
        try {
          task.cancel()
        } catch {
          /* ignore */
        }
      }
      rendered.current.clear()
      painted.clear()
    }
  }, [pages, sizes, scale, width, loading, src])

  if (!src) return <div className="pdfv empty muted">No document</div>
  if (err)
    return (
      <div className="pdfv empty">
        <p className="bad">{err}</p>
        {typeof src === 'string' && (
          <a href={src} target="_blank" rel="noreferrer" className="btn-link primary">
            Open externally <Icon name="external" size={14} />
          </a>
        )}
      </div>
    )

  return (
    <div className={`pdfv ${className ?? ''}`}>
      <div className="pdfv-bar">
        <span className="pdfv-title muted small">{title ?? 'PDF'}</span>
        <span className="grow" />
        <span className="pdfv-page" aria-live="polite">
          {loading ? '…' : `${page} / ${pages || '…'}`}
        </span>
        <button type="button" disabled={loading} onClick={() => setScale((s) => Math.max(0.6, s - 0.15))} title="Zoom out">
          −
        </button>
        <button type="button" disabled={loading} onClick={() => setScale((s) => Math.min(2.4, s + 0.15))} title="Zoom in">
          +
        </button>
      </div>
      {(loading || (pages > 0 && !pageReady)) && (
        <div className="pdfv-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={loadPct}>
          <div className="pdfv-progress-fill" style={{ width: `${Math.max(8, loadPct)}%` }} />
        </div>
      )}
      <div className="pdfv-scroll" ref={scrollRef}>
        {(loading || (pages > 0 && !pageReady)) && (
          <div className="pdfv-skeleton" aria-busy="true" aria-live="polite">
            <div className="pdfv-skeleton-bar" />
            <div className="pdfv-skeleton-page" />
            <p className="muted small">{loading ? (loadPct > 0 ? `Loading PDF… ${loadPct}%` : 'Loading PDF…') : 'Rendering page…'}</p>
          </div>
        )}
        {!loading &&
          sizes.map((size, i) => {
            const n = i + 1
            const fit = (width / size.width) * scale
            return (
              <div
                key={n}
                className="pdfv-page-slot"
                data-page={n}
                ref={(el) => {
                  slotRefs.current[n] = el
                }}
                style={{
                  width: Math.round(size.width * fit),
                  height: Math.round(size.height * fit),
                  maxWidth: '100%',
                }}
              >
                <span className="pdfv-page-mark">{n}</span>
              </div>
            )
          })}
      </div>
    </div>
  )
}
