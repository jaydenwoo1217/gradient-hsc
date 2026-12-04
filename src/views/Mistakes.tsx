import { useState } from 'react'
import { store, useStore } from '../lib/store'
import { skillById } from '../data/syllabus'
import { parseQid } from '../gen'
import { newSeed } from '../lib/rng'
import { go } from '../lib/router'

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
      <h1>Mistakes</h1>
      <p className="muted">Every question you got wrong. Redo it, or try a fresh question of the same type. Getting one right later clears it automatically.</p>
      {errorCounts.size > 0 && (
        <div className="card">
          <strong>Your error patterns</strong>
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
      <label className="check">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show cleared mistakes too
      </label>
      {!list.length && <div className="card center muted">No mistakes to review. 🎉</div>}
      <div className="card list">
        {list.map((m) => (
          <div key={m.qid + m.t} className={`row static ${m.resolved ? 'faded' : ''}`}>
            <div className="row-main">
              <div>{skillById.get(m.skill)?.name ?? m.skill}</div>
              <div className="muted small">
                {new Date(m.t).toLocaleDateString()} {m.error && `· ${m.error} error`} {m.resolved && '· cleared'}
              </div>
            </div>
            <button onClick={() => go(`practice?qid=${encodeURIComponent(m.qid)}`)}>Redo</button>
            <button onClick={() => similar(m.qid, m.skill)}>Similar</button>
            {!m.resolved && (
              <button className="ghost" title="Mark as cleared" onClick={() => store.update((s) => ({ mistakes: s.mistakes.map((x) => (x === m ? { ...x, resolved: true } : x)) }))}>
                ✓
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
