// Local PDF viewer powered by pdf.js — renders pages on this device (no iframe, works offline).
import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

type Props = {
  /** Object URL, remote URL, or ArrayBuffer source */
  src: string | ArrayBuffer | null
  title?: string
  className?: string
}

export function PdfViewer({ src, title, className }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)
  const [scale, setScale] = useState(1.15)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const pdfRef = useRef<{ numPages: number; getPage: (n: number) => Promise<unknown> } | null>(null)

  useEffect(() => {
    let dead = false
    const run = async () => {
      if (!src) return
      setLoading(true)
      setErr('')
      setPage(1)
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
        const data = typeof src === 'string' ? { url: src, withCredentials: false } : { data: src }
        const doc = await pdfjs.getDocument(data).promise
        if (dead) {
          await doc.cleanup()
          return
        }
        pdfRef.current = doc as unknown as typeof pdfRef.current
        setPages(doc.numPages)
        setLoading(false)
      } catch (e) {
        if (!dead) {
          setErr((e as Error).message || 'Could not open PDF')
          setLoading(false)
        }
      }
    }
    run()
    return () => {
      dead = true
      pdfRef.current = null
    }
  }, [src])

  useEffect(() => {
    let dead = false
    const render = async () => {
      const pdf = pdfRef.current
      const el = host.current
      if (!pdf || !el || !pages) return
      el.innerHTML = ''
      try {
        const p = (await pdf.getPage(page)) as {
          getViewport: (o: { scale: number }) => { width: number; height: number }
          render: (o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> }
        }
        const viewport = p.getViewport({ scale })
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')!
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = '100%'
        canvas.style.height = 'auto'
        el.appendChild(canvas)
        await p.render({ canvasContext: ctx, viewport }).promise
        if (dead) el.innerHTML = ''
      } catch (e) {
        if (!dead) setErr((e as Error).message)
      }
    }
    render()
    return () => {
      dead = true
    }
  }, [page, pages, scale, src])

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
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} title="Previous page">
          <Icon name="back" size={14} />
        </button>
        <span className="pdfv-page">
          {page} / {pages || '…'}
        </span>
        <button type="button" disabled={!pages || page >= pages} onClick={() => setPage((p) => p + 1)} title="Next page">
          <Icon name="chevron" size={14} />
        </button>
        <button type="button" onClick={() => setScale((s) => Math.max(0.6, s - 0.15))} title="Zoom out">
          −
        </button>
        <button type="button" onClick={() => setScale((s) => Math.min(2.4, s + 0.15))} title="Zoom in">
          +
        </button>
      </div>
      <div className="pdfv-scroll">
        {loading && (
          <div className="pdfv-skeleton" aria-busy="true" aria-live="polite">
            <div className="pdfv-skeleton-bar" />
            <div className="pdfv-skeleton-page" />
            <p className="muted small">Loading PDF…</p>
          </div>
        )}
        <div ref={host} className="pdfv-host" hidden={loading} />
      </div>
    </div>
  )
}
