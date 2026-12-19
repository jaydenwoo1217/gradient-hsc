import { useState } from 'react'
import { store, useStore } from '../lib/store'
import { skillById } from '../data/syllabus'
import { parseQid } from '../gen'
import { newSeed } from '../lib/rng'
import { go } from '../lib/router'
import { Icon } from '../components/Icon'

export function Mistakes() {
  const mistakes = useStore((s) => s.mistakes)
  const [showAll, setShowAll] = useState(false)
  const list = mistakes.filter((m) => showAll || !m.resolved).slice().reverse()
  const errorCounts = new Map<string, number>()
  mistakes.filter((m) => !m.resolved && m.error).forEach((m) => errorCounts.set(m.error!, (errorCounts.get(m.error!) ?? 0) + 1))

  const similar = (qid: string, skill: string) => {
    const p = parseQid(qid)
    if (p) go(`practice?qid=${encodeURIComponent(`g:${p.genId}:${newSeed()}:${p.d}`)}`)
    else go(`practice?skill=${skill}`)
  }

  return (
    <div className="page narrow">
      <header className="pagehead">
        <h1>Mistakes</h1>
        <p className="muted">
          Redo the exact question, or try a fresh one of the same type. A later correct answer clears it. For papers and trials, classify each miss in the{' '}
          <button type="button" className="linkish" onClick={() => go('errors')}>
            Error log
          </button>
          .
        </p>
      </header>
      {errorCounts.size > 0 && (
        <div className="pattern-card">
          <strong>Error patterns</strong>
          <div className="chips">
            {[...errorCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([e, n]) => (
                <span key={e} className="tag">
                  {e} × {n}
                </span>
              ))}
          </div>
        </div>
      )}
      <label className="check check-inline">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show cleared mistakes too
      </label>
      {!list.length && (
        <div className="empty-state">
          <Icon name="check" size={28} />
          <h3>Clear so far</h3>
          <p className="muted small">Wrong answers land here so you can close the loop. Start a session and anything you miss will show up.</p>
          <button className="primary" onClick={() => go('practice')}>
            Start practice
          </button>
        </div>
      )}
      {list.length > 0 && (
        <div className="list mistake-list">
          {list.map((m) => (
            <div key={m.qid + m.t} className={`mistake-row ${m.resolved ? 'faded' : ''}`}>
              <div className="row-main">
                <div>{skillById.get(m.skill)?.name ?? m.skill}</div>
                <div className="muted small">
                  {new Date(m.t).toLocaleDateString()} {m.error && `· ${m.error} error`} {m.resolved && '· cleared'}
                </div>
              </div>
              <div className="mistake-actions">
                <button onClick={() => go(`practice?qid=${encodeURIComponent(m.qid)}`)}>Redo</button>
                <button onClick={() => similar(m.qid, m.skill)}>Similar</button>
                {!m.resolved && (
                  <button
                    className="ghost"
                    title="Mark as cleared"
                    onClick={() =>
                      store.update((s) => ({
                        mistakes: s.mistakes.map((x) => (x === m ? { ...x, resolved: true } : x)),
                      }))
                    }
                  >
                    <Icon name="check" size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
