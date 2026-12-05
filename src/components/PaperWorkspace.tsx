// Proed-style split workspace: multi-select Exam / Solutions / Writing paper toggles.
// One pane = full width; two (or more) = equal columns with independent scroll.
import { useMemo, useRef, useState } from 'react'
import { InkCanvas, type InkHandle } from './InkCanvas'
import { Icon } from './Icon'

export type WorkspaceDoc = {
  title: string
  examUrl?: string | null
  solutionsUrl?: string | null
  /** When the exam can't be embedded (e.g. THSC), show an open-external affordance */
  examExternal?: boolean
  note?: string
}

type Pane = 'exam' | 'solutions' | 'writing'

export function PaperWorkspace({ doc, onClose }: { doc: WorkspaceDoc; onClose: () => void }) {
  const ink = useRef<InkHandle>(null)
  const [panes, setPanes] = useState<Pane[]>(() => {
    const init: Pane[] = []
    if (doc.examUrl || doc.examExternal) init.push('exam')
    init.push('writing')
    return init
  })

  const toggle = (p: Pane) => {
    setPanes((cur) => {
      if (cur.includes(p)) {
        if (cur.length === 1) return cur // keep at least one
        return cur.filter((x) => x !== p)
      }
      return [...cur, p]
    })
  }

  const active = useMemo(() => panes, [panes])
  const cols = active.length

  return (
    <div className="pws">
      <div className="pws-head">
        <button type="button" className="ghost" onClick={onClose} title="Back to list">
          <Icon name="back" size={16} /> Back
        </button>
        <div className="pws-title">{doc.title}</div>
        <div className="pws-toggles">
          <button type="button" className={panes.includes('exam') ? 'on' : ''} onClick={() => toggle('exam')} disabled={!doc.examUrl && !doc.examExternal}>
            Exam
          </button>
          <button type="button" className={panes.includes('solutions') ? 'on' : ''} onClick={() => toggle('solutions')} disabled={!doc.solutionsUrl}>
            Solutions
          </button>
          <button type="button" className={panes.includes('writing') ? 'on' : ''} onClick={() => toggle('writing')}>
            Writing paper
          </button>
        </div>
      </div>
      {doc.note && <p className="muted small pws-note">{doc.note}</p>}
      <div className={`pws-panes cols-${cols}`}>
        {active.includes('exam') && (
          <div className="pws-pane">
            {doc.examUrl && !doc.examExternal ? (
              <iframe title="Exam" src={doc.examUrl} className="pws-frame" />
            ) : doc.examUrl ? (
              <div className="pws-external card">
                <p>This paper is hosted externally and opens in its own viewer (not copied into Gradient).</p>
                <a className="primary btn-link" href={doc.examUrl} target="_blank" rel="noreferrer">
                  Open exam <Icon name="external" size={14} />
                </a>
                <p className="muted small">Keep this workspace open and write on the lined paper beside it.</p>
              </div>
            ) : (
              <div className="pws-external card muted">No exam file linked.</div>
            )}
          </div>
        )}
        {active.includes('solutions') && (
          <div className="pws-pane">
            {doc.solutionsUrl ? (
              <iframe title="Solutions" src={doc.solutionsUrl} className="pws-frame" />
            ) : (
              <div className="pws-external card muted">No solutions file.</div>
            )}
          </div>
        )}
        {active.includes('writing') && (
          <div className="pws-pane writing">
            <InkCanvas ref={ink} />
          </div>
        )}
      </div>
    </div>
  )
}
