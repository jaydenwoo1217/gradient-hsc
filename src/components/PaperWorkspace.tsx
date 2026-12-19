// Split workspace: Exam / Solutions / Writing paper. Local PDFs render with pdf.js;
// remote NESA can be cached on-device; THSC stays external/protected.
// Ink + pane layout persist per paperId (Proed-style Start/Continue desk).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { InkCanvas, type InkDocument, type InkHandle } from './InkCanvas'
import { PdfViewer } from './PdfViewer'
import { Icon } from './Icon'
import { cacheRemotePdf, getLocalObjectUrl } from '../lib/localdocs'
import { getPaperAttempt, savePaperAttempt } from '../lib/paperAttempts'
import { courseLabel } from '../lib/library'
import '../views/papers.css'

export type WorkspaceDoc = {
  title: string
  /** Stable id for ink persistence — e.g. lib:… / nesa:… / thsc:… */
  paperId?: string
  examUrl?: string | null
  solutionsUrl?: string | null
  examLocalId?: string | null
  solutionsLocalId?: string | null
  examExternal?: boolean
  solutionsExternal?: boolean
  cacheable?: boolean
  course?: string
  topics?: string[]
  note?: string
  /** Resume an existing attempt */
  continueAttempt?: boolean
  /** Countdown timer (past-paper sit) */
  timedMins?: number
  /** Catalogue labels already present on the packed item — never invented here */
  source?: string
  sourceLabel?: string
  school?: string
  year?: number | null
  groupLabel?: string
}

type Pane = 'exam' | 'solutions' | 'writing'

function LocalPane({
  localId,
  remoteUrl,
  external,
  title,
  cacheable,
  onCached,
}: {
  localId?: string | null
  remoteUrl?: string | null
  external?: boolean
  title: string
  cacheable?: boolean
  onCached?: (id: string) => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [caching, setCaching] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let revoke: string | null = null
    let dead = false
    ;(async () => {
      if (localId) {
        const u = await getLocalObjectUrl(localId)
        if (dead) {
          if (u) URL.revokeObjectURL(u)
          return
        }
        revoke = u
        setUrl(u)
        return
      }
      if (remoteUrl && !external) {
        setUrl(remoteUrl)
        return
      }
      setUrl(null)
    })()
    return () => {
      dead = true
      if (revoke) URL.revokeObjectURL(revoke)
    }
  }, [localId, remoteUrl, external])

  const saveLocal = async () => {
    if (!remoteUrl) return
    setCaching(true)
    setMsg('')
    const meta = await cacheRemotePdf(remoteUrl, {
      title,
      kind: /sol|mark|guideline/i.test(title) ? 'solutions' : 'exam',
      course: 'ALL',
    })
    setCaching(false)
    if (meta) {
      setMsg('Saved on this device.')
      onCached?.(meta.id)
      const u = await getLocalObjectUrl(meta.id)
      if (u) setUrl(u)
    } else setMsg('Couldn’t download — open externally instead.')
  }

  if (url) return <PdfViewer src={url} title={title} />

  return (
    <div className="pws-external">
      <div className="pws-illus" aria-hidden>
        <Icon name="paper" size={36} />
      </div>
      <p>{external ? 'This paper is hosted externally and isn’t copied into Gradient.' : 'No document loaded.'}</p>
      {remoteUrl && (
        <a className="primary btn-link" href={remoteUrl} target="_blank" rel="noreferrer">
          Open externally <Icon name="external" size={14} />
        </a>
      )}
      {cacheable && remoteUrl && (
        <button type="button" onClick={saveLocal} disabled={caching}>
          <Icon name="download" size={14} /> {caching ? 'Saving…' : 'Save PDF on this device'}
        </button>
      )}
      {msg && <p className="muted small">{msg}</p>}
      <p className="muted small">Write on the lined paper beside it — ink auto-saves on this device.</p>
    </div>
  )
}

function fmtLeft(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

export function PaperWorkspace({
  doc,
  onClose,
  onDocChange,
  onPrevPaper,
  onNextPaper,
  prevTitle,
  nextTitle,
}: {
  doc: WorkspaceDoc
  onClose: () => void
  onDocChange?: (d: WorkspaceDoc) => void
  onPrevPaper?: () => void
  onNextPaper?: () => void
  prevTitle?: string
  nextTitle?: string
}) {
  const ink = useRef<InkHandle>(null)
  const started = useRef(Date.now())
  const paperId = doc.paperId || `anon:${doc.title}`
  /** Mount canvas first, then apply restore ink in useLayoutEffect (ref is live). */
  const [ready, setReady] = useState(!doc.continueAttempt)
  const [restoreInk, setRestoreInk] = useState<InkDocument | null>(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const [panes, setPanes] = useState<Pane[]>(() => {
    const init: Pane[] = []
    if (doc.examUrl || doc.examLocalId || doc.examExternal) init.push('exam')
    init.push('writing')
    if (doc.solutionsUrl || doc.solutionsLocalId) init.push('solutions')
    return init.length > 2 ? ['exam', 'writing'] : init
  })
  const [writingFocus, setWritingFocus] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(() =>
    doc.timedMins ? Date.now() + doc.timedMins * 60_000 : null,
  )
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!endAt) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [endAt])

  useEffect(() => {
    let dead = false
    ;(async () => {
      if (!doc.continueAttempt) {
        setRestoreInk(null)
        setReady(true)
        return
      }
      const prev = await getPaperAttempt(paperId)
      if (dead) return
      if (prev) {
        started.current = prev.started
        if (prev.panes?.length) setPanes(prev.panes)
        if (typeof prev.writingFocus === 'boolean') setWritingFocus(prev.writingFocus)
        if (prev.endAt && prev.endAt > Date.now()) setEndAt(prev.endAt)
        setRestoreInk(prev.ink ?? null)
      } else {
        setRestoreInk(null)
      }
      setReady(true)
    })()
    return () => {
      dead = true
    }
  }, [paperId, doc.continueAttempt])

  useLayoutEffect(() => {
    if (!ready || !restoreInk) return
    ink.current?.loadDocument(restoreInk)
    setRestoreInk(null)
  }, [ready, restoreInk])

  const persist = async () => {
    const handle = ink.current
    if (!handle) return
    const inkDoc = handle.getDocument()
    await savePaperAttempt({
      paperId,
      title: doc.title,
      course: doc.course,
      started: started.current,
      updated: Date.now(),
      panes,
      writingFocus,
      timed: Boolean(endAt),
      endAt: endAt ?? undefined,
      hasInk: inkDoc.strokes.length > 0,
      ink: inkDoc,
    })
    setSavedFlash(true)
    window.setTimeout(() => setSavedFlash(false), 1200)
  }

  const persistTimer = useRef<number | null>(null)
  const schedulePersist = () => {
    if (persistTimer.current) window.clearTimeout(persistTimer.current)
    persistTimer.current = window.setTimeout(() => {
      void persist()
    }, 600)
  }

  useEffect(() => {
    return () => {
      if (persistTimer.current) window.clearTimeout(persistTimer.current)
      // Flush on leave
      void (async () => {
        try {
          const handle = ink.current
          if (!handle) return
          const inkDoc = handle.getDocument()
          await savePaperAttempt({
            paperId,
            title: doc.title,
            course: doc.course,
            started: started.current,
            updated: Date.now(),
            panes,
            writingFocus,
            timed: Boolean(endAt),
            endAt: endAt ?? undefined,
            hasInk: inkDoc.strokes.length > 0,
            ink: inkDoc,
          })
        } catch {
          /* ignore */
        }
      })()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flush once on unmount with latest refs
  }, [])

  const toggle = (p: Pane) => {
    setPanes((cur) => {
      if (cur.includes(p)) {
        if (cur.length === 1) return cur
        return cur.filter((x) => x !== p)
      }
      return [...cur, p]
    })
    schedulePersist()
  }

  const active = useMemo(() => panes, [panes])
  const cols = writingFocus && active.includes('writing') ? 1 : active.length
  const show = writingFocus ? (['writing'] as Pane[]) : active
  const timeLeft = endAt ? endAt - now : null
  const timedUp = timeLeft !== null && timeLeft <= 0
  const [dismissTimeUp, setDismissTimeUp] = useState(false)
  const swipe = useRef<{ x: number; y: number; fromExam: boolean } | null>(null)
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null)

  const goNeighbour = (dir: 'next' | 'prev') => {
    if (dir === 'next' && !onNextPaper) return
    if (dir === 'prev' && !onPrevPaper) return
    setSlide(dir)
    window.setTimeout(() => setSlide(null), 220)
    if (dir === 'next') onNextPaper?.()
    else onPrevPaper?.()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'ArrowLeft' && onPrevPaper) {
        e.preventDefault()
        goNeighbour('prev')
      }
      if (e.key === 'ArrowRight' && onNextPaper) {
        e.preventDefault()
        goNeighbour('next')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onPrevPaper, onNextPaper])

  const onSwipePointerDown = (e: PointerEvent, fromExam: boolean) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as HTMLElement | null
    if (target?.closest('button, a, input, textarea, select')) return
    swipe.current = { x: e.clientX, y: e.clientY, fromExam }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* capture is optional */
    }
  }
  const onSwipePointerUp = (e: PointerEvent) => {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    // Vertical motion stays with the exam scroll. A clear horizontal slide changes paper.
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.25) return
    if (dx < 0) goNeighbour('next')
    else goNeighbour('prev')
  }
  const onSwipePointerCancel = () => {
    swipe.current = null
  }

  return (
    <div className={`pws ${writingFocus ? 'focus-write' : ''} ${slide ? `slide-${slide}` : ''}`}>
      <div
        className="pws-head"
        onPointerDown={(e) => onSwipePointerDown(e, false)}
        onPointerUp={onSwipePointerUp}
        onPointerCancel={onSwipePointerCancel}
      >
        <button
          type="button"
          className="ghost"
          onClick={() => {
            void persist().finally(onClose)
          }}
          title="Save and back to list"
        >
          <Icon name="back" size={16} /> Back
        </button>
        <div className="pws-nav" role="group" aria-label="Papers in this shelf">
          <button
            type="button"
            className="ghost"
            disabled={!onPrevPaper}
            onClick={() => goNeighbour('prev')}
            title={prevTitle ? `Previous: ${prevTitle}` : 'Previous paper in this shelf'}
          >
            <Icon name="back" size={16} /> Previous
          </button>
          <button
            type="button"
            className="ghost"
            disabled={!onNextPaper}
            onClick={() => goNeighbour('next')}
            title={nextTitle ? `Next: ${nextTitle}` : 'Next paper in this shelf'}
          >
            Next <Icon name="chevron" size={16} />
          </button>
        </div>
        <div className="pws-title">{doc.title}</div>
        {timeLeft !== null && (
          <span className={`pws-timer ${timedUp ? 'done' : timeLeft < 300_000 ? 'warn' : ''}`}>
            {timedUp ? 'Time up' : fmtLeft(timeLeft)}
          </span>
        )}
        {savedFlash && <span className="muted small pws-saved">Saved</span>}
        <div className="pws-toggles">
          <button
            type="button"
            className={panes.includes('exam') && !writingFocus ? 'on' : ''}
            onClick={() => {
              setWritingFocus(false)
              toggle('exam')
            }}
            disabled={!doc.examUrl && !doc.examLocalId && !doc.examExternal}
          >
            <Icon name="paper" size={14} /> Exam
          </button>
          <button
            type="button"
            className={panes.includes('solutions') && !writingFocus ? 'on' : ''}
            onClick={() => {
              setWritingFocus(false)
              toggle('solutions')
            }}
            disabled={!doc.solutionsUrl && !doc.solutionsLocalId}
            title={doc.solutionsUrl || doc.solutionsLocalId ? 'Show solutions' : 'No solutions linked for this item'}
          >
            <Icon name="check" size={14} /> Solutions
          </button>
          <button
            type="button"
            className={panes.includes('writing') || writingFocus ? 'on' : ''}
            onClick={() => toggle('writing')}
          >
            <Icon name="write" size={14} /> Writing paper
          </button>
        </div>
        <button
          type="button"
          className={`ghost ${writingFocus ? 'on' : ''}`}
          title="Focus writing paper"
          onClick={() => {
            setWritingFocus((f) => !f)
            schedulePersist()
          }}
        >
          <Icon name="write" size={16} />
        </button>
      </div>
      {timedUp && !dismissTimeUp && (
        <div className="pws-session-done" role="status">
          <div>
            <strong>Time’s up</strong>
            <p className="muted small">Ink is saved on this device. Log your mark from the paper list, or keep writing.</p>
          </div>
          <div className="pws-session-actions">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setDismissTimeUp(true)
                setWritingFocus(true)
              }}
            >
              Keep writing
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                void persist().finally(onClose)
              }}
            >
              Save &amp; finish
            </button>
          </div>
        </div>
      )}
      {(doc.note || (doc.topics && doc.topics.length > 0) || doc.course || endAt || doc.sourceLabel || doc.school || doc.year) && (
        <div className="pws-meta">
          <div className="pws-meta-row">
            {doc.sourceLabel && <span className="tag ok pws-source">{doc.sourceLabel}</span>}
            {doc.course && <span className="tag">{courseLabel(doc.course) || doc.course}</span>}
            {doc.year ? <span className="tag">{doc.year}</span> : null}
            {doc.school ? <span className="tag">{doc.school}</span> : null}
            {doc.groupLabel && <span className="muted small">{doc.groupLabel}</span>}
            {endAt && <span className="tag">{doc.timedMins ? `Timed · ${doc.timedMins} min` : 'Timed'}</span>}
            {doc.solutionsUrl || doc.solutionsLocalId ? (
              <span className="tag ok">solutions linked</span>
            ) : (
              <span className="tag">exam only</span>
            )}
            <span className="tag ok">ink auto-saves</span>
            {doc.note && <span className="muted small pws-note">{doc.note}</span>}
          </div>
          {doc.topics && doc.topics.length > 0 && (
            <div className="pws-topics">
              {doc.topics.slice(0, 4).map((t) => (
                <span key={t} className="chip sel">
                  {t}
                </span>
              ))}
              {doc.topics.length > 4 && <span className="muted small">+{doc.topics.length - 4}</span>}
            </div>
          )}
        </div>
      )}
      {(onPrevPaper || onNextPaper) && (
        <p className="pws-slide-hint">Slide sideways on the exam, or use Previous and Next, for the neighbouring paper in this shelf.</p>
      )}
      <div className={`pws-panes cols-${Math.min(3, cols)}`}>
        {show.includes('exam') && (
          <div
            className="pws-pane"
            onPointerDown={(e) => onSwipePointerDown(e, true)}
            onPointerUp={onSwipePointerUp}
            onPointerCancel={onSwipePointerCancel}
          >
            <LocalPane
              localId={doc.examLocalId}
              remoteUrl={doc.examUrl}
              external={doc.examExternal && !doc.examLocalId}
              title={doc.title}
              cacheable={doc.cacheable}
              onCached={(id) => onDocChange?.({ ...doc, examLocalId: id, examExternal: false })}
            />
          </div>
        )}
        {show.includes('solutions') && (
          <div className="pws-pane">
            <LocalPane
              localId={doc.solutionsLocalId}
              remoteUrl={doc.solutionsUrl}
              external={doc.solutionsExternal && !doc.solutionsLocalId}
              title={`${doc.title} · solutions`}
              cacheable={doc.cacheable}
              onCached={(id) => onDocChange?.({ ...doc, solutionsLocalId: id, solutionsExternal: false })}
            />
          </div>
        )}
        {show.includes('writing') && (
          <div className="pws-pane writing">
            {ready ? (
              <InkCanvas ref={ink} compact={show.length > 1} onChange={schedulePersist} />
            ) : (
              <div className="muted small" style={{ padding: 16 }}>
                Restoring your writing…
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
