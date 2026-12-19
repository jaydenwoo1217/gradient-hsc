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

    const clearSlot = (n: number) => {
      const slot = slotRefs.current[n]
      if (slot) slot.replaceChildren()
      const task = rendered.current.get(n)
      if (task) {
        try {
          task.cancel()
        } catch {
          /* ignore */
        }
        rendered.current.delete(n)
      }
    }

    const renderPage = async (n: number) => {
      if (dead || rendered.current.has(n)) return
      const slot = slotRefs.current[n]
      const size = sizes[n - 1]
      if (!slot || !size) return
      const fit = (width / size.width) * scale
      try {
        const p = await pdf.getPage(n)
        if (dead) return
        const viewport = p.getViewport({ scale: fit })
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = '100%'
        canvas.style.height = 'auto'
        canvas.setAttribute('aria-label', `Page ${n}`)
        slot.replaceChildren(canvas)
        const task = p.render({ canvasContext: ctx, viewport })
        rendered.current.set(n, task)
        await task.promise
      } catch (e) {
        const msg = (e as Error).message || ''
        if (!dead && !/cancel/i.test(msg)) setErr(msg)
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset.page)
          if (!n) continue
          if (entry.isIntersecting) void renderPage(n)
          else if (entry.boundingClientRect.bottom < -1200 || entry.boundingClientRect.top > window.innerHeight + 1200) {
            clearSlot(n)
          }
        }
      },
      { root, rootMargin: '1400px 0px', threshold: 0.01 },
    )

    for (let n = 1; n <= pages; n++) {
      const slot = slotRefs.current[n]
      if (slot) io.observe(slot)
    }

    const onScroll = () => {
      const top = root.getBoundingClientRect().top + 48
      let current = 1
      for (let n = 1; n <= pages; n++) {
        const slot = slotRefs.current[n]
        if (!slot) continue
        if (slot.getBoundingClientRect().top <= top) current = n
      }
      setPage(current)
    }
    root.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      dead = true
      io.disconnect()
      root.removeEventListener('scroll', onScroll)
      for (let n = 1; n <= pages; n++) clearSlot(n)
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
      {loading && (
        <div className="pdfv-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={loadPct}>
          <div className="pdfv-progress-fill" style={{ width: `${Math.max(8, loadPct)}%` }} />
        </div>
      )}
      <div className="pdfv-scroll" ref={scrollRef}>
        {loading && (
          <div className="pdfv-skeleton" aria-busy="true" aria-live="polite">
            <div className="pdfv-skeleton-bar" />
            <div className="pdfv-skeleton-page" />
            <p className="muted small">{loadPct > 0 ? `Loading PDF… ${loadPct}%` : 'Loading PDF…'}</p>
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
