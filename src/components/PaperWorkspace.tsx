// Split workspace: Exam / Solutions / Writing paper. Local PDFs render with pdf.js;
// remote NESA can be cached on-device; THSC stays external/protected.
import { useEffect, useMemo, useRef, useState } from 'react'
import { InkCanvas, type InkHandle } from './InkCanvas'
import { PdfViewer } from './PdfViewer'
import { Icon } from './Icon'
import { cacheRemotePdf, getLocalObjectUrl } from '../lib/localdocs'
import '../views/papers.css'

export type WorkspaceDoc = {
  title: string
  examUrl?: string | null
  solutionsUrl?: string | null
  /** Local IndexedDB doc ids (preferred over remote URLs when set) */
  examLocalId?: string | null
  solutionsLocalId?: string | null
  /** When the exam can't be embedded (e.g. THSC), show open-external + optional cache */
  examExternal?: boolean
  solutionsExternal?: boolean
  /** Offer “Save locally” for cacheable remote PDFs (NESA) */
  cacheable?: boolean
  course?: string
  topics?: string[]
  note?: string
}

type Pane = 'exam' | 'solutions' | 'writing'

function LocalPane({ localId, remoteUrl, external, title, cacheable, onCached }: {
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
    <div className="pws-external card">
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
      <p className="muted small">Write on the lined paper beside it — your ink stays on this device.</p>
    </div>
  )
}

export function PaperWorkspace({ doc, onClose, onDocChange }: { doc: WorkspaceDoc; onClose: () => void; onDocChange?: (d: WorkspaceDoc) => void }) {
  const ink = useRef<InkHandle>(null)
  const [panes, setPanes] = useState<Pane[]>(() => {
    const init: Pane[] = []
    if (doc.examUrl || doc.examLocalId || doc.examExternal) init.push('exam')
    init.push('writing')
    if (doc.solutionsUrl || doc.solutionsLocalId) init.push('solutions')
    return init.length > 2 ? ['exam', 'writing'] : init
  })
  const [writingFocus, setWritingFocus] = useState(false)

  const toggle = (p: Pane) => {
    setPanes((cur) => {
      if (cur.includes(p)) {
        if (cur.length === 1) return cur
        return cur.filter((x) => x !== p)
      }
      return [...cur, p]
    })
  }

  const active = useMemo(() => panes, [panes])
  const cols = writingFocus && active.includes('writing') ? 1 : active.length
  const show = writingFocus ? (['writing'] as Pane[]) : active

  return (
    <div className={`pws ${writingFocus ? 'focus-write' : ''}`}>
      <div className="pws-head">
        <button type="button" className="ghost" onClick={onClose} title="Back to list">
          <Icon name="back" size={16} /> Back
        </button>
        <div className="pws-title">{doc.title}</div>
        <div className="pws-toggles">
          <button type="button" className={panes.includes('exam') && !writingFocus ? 'on' : ''} onClick={() => { setWritingFocus(false); toggle('exam') }} disabled={!doc.examUrl && !doc.examLocalId && !doc.examExternal}>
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
          <button type="button" className={panes.includes('writing') || writingFocus ? 'on' : ''} onClick={() => toggle('writing')}>
            <Icon name="write" size={14} /> Writing paper
          </button>
        </div>
        <button type="button" className={`ghost ${writingFocus ? 'on' : ''}`} title="Focus writing paper" onClick={() => setWritingFocus((f) => !f)}>
          <Icon name="write" size={16} />
        </button>
      </div>
      {(doc.note || (doc.topics && doc.topics.length > 0) || doc.course) && (
        <div className="pws-meta">
          <div className="pws-meta-row">
            {doc.course && <span className="tag">{doc.course}</span>}
            {doc.solutionsUrl || doc.solutionsLocalId ? (
              <span className="tag ok">solutions linked</span>
            ) : (
              <span className="tag">exam only</span>
            )}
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
      <div className={`pws-panes cols-${Math.min(3, cols)}`}>
        {show.includes('exam') && (
          <div className="pws-pane">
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
            <InkCanvas ref={ink} compact={show.length > 1} />
          </div>
        )}
      </div>
    </div>
  )
}
