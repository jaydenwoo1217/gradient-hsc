// Recall: learn the reference sheet and the formulas that aren't on it.
// Type the missing part of each formula. Any equivalent form is accepted (it's
// checked by value, not by spelling), cards you miss come back later in the same
// session, and a Leitner schedule spaces out the ones you know.
import { useEffect, useMemo, useRef, useState } from 'react'
import { CARDS, DECKS, type RCard } from '../data/recall'
import { COURSES } from '../data/syllabus'
import { checkField, toTex } from '../lib/check'
import { store, useStore, type RecallCard } from '../lib/store'
import { MathTex } from '../components/Tex'
import { Icon } from '../components/Icon'

const DAY = 86400000
const INTERVAL = [0, 0, 1, 3, 7, 21] // days, by Leitner box (box 0 = new)
const NEW_PER_SESSION = 8

function schedule(prev: RecallCard | undefined, ok: boolean, now = Date.now()): RecallCard {
  const box = ok ? Math.min(5, (prev?.box ?? 0) + 1) : 1
  return { box, due: now + INTERVAL[box] * DAY, seen: (prev?.seen ?? 0) + 1, right: (prev?.right ?? 0) + (ok ? 1 : 0) }
}

/** Shape hint: the answer with every letter and number blanked out */
function shapeOf(c: RCard): string | null {
  const t = c.value ? toTex(c.value) : null
  if (!t) return null
  return t.replace(/(?<!\\[a-zA-Z]*)(?<![a-zA-Z])[a-zA-Z](?![a-zA-Z])|\d+(\.\d+)?/g, '\\square ').replace(/\\(pi|theta|mu|sigma)/g, '\\square ')
}

type Phase = 'ask' | 'right' | 'wrong' | 'reveal'

export function Recall() {
  const course = useStore((s) => s.profile.course)
  const progress = useStore((s) => s.recall)
  const [deck, setDeck] = useState<string | null>(null)
  const [queue, setQueue] = useState<string[]>([])
  const [pos, setPos] = useState(0)
  const [val, setVal] = useState('')
  const [phase, setPhase] = useState<Phase>('ask')
  const [hint, setHint] = useState(false)
  const [stats, setStats] = useState({ right: 0, wrong: 0 })
  const input = useRef<HTMLInputElement>(null)

  const mine = useMemo(() => CARDS.filter((c) => COURSES[course].includes.includes(c.course)), [course])
  const now = Date.now()
  const due = (cs: RCard[]) => cs.filter((c) => progress[c.id] && progress[c.id].due <= now)
  const fresh = (cs: RCard[]) => cs.filter((c) => !progress[c.id])
  const known = (cs: RCard[]) => cs.filter((c) => (progress[c.id]?.box ?? 0) >= 4)

  const start = (d: string | null) => {
    const pool = d ? mine.filter((c) => c.deck === d) : mine
    const q = [...due(pool).sort((a, b) => progress[a.id].due - progress[b.id].due), ...fresh(pool).slice(0, NEW_PER_SESSION)]
    if (!q.length) q.push(...pool.slice().sort((a, b) => (progress[a.id]?.box ?? 0) - (progress[b.id]?.box ?? 0)).slice(0, 10))
    setDeck(d ?? 'all')
    setQueue(q.map((c) => c.id))
    setPos(0)
    setStats({ right: 0, wrong: 0 })
    reset()
  }
  const reset = () => {
    setVal('')
    setPhase('ask')
    setHint(false)
  }

  const card = deck && pos < queue.length ? CARDS.find((c) => c.id === queue[pos])! : null
  useEffect(() => {
    if (phase === 'ask') input.current?.focus()
  }, [phase, pos])

  const grade = (ok: boolean) => {
    if (!card) return
    store.update((s) => ({ recall: { ...s.recall, [card.id]: schedule(s.recall[card.id], ok && !hint) } }))
    setStats((st) => ({ right: st.right + (ok ? 1 : 0), wrong: st.wrong + (ok ? 0 : 1) }))
    // a miss comes back three cards later
    if (!ok) setQueue((q) => [...q.slice(0, pos + 4), card.id, ...q.slice(pos + 4)])
  }
  const check = () => {
    if (!card || card.kind === 'self' || !val.trim()) return
    const ok = checkField({ kind: card.kind, value: card.value!, vars: card.vars }, val).ok
    setPhase(ok ? 'right' : 'wrong')
    grade(ok)
  }
  const next = () => {
    setPos((p) => p + 1)
    reset()
  }
  const preview = useMemo(() => (val ? toTex(val) : null), [val])

  if (card) {
    const front = card.front.replace('\\square', '\\boxed{\\phantom{xx}?\\phantom{xx}}')
    return (
      <div className="page narrow recall">
        <div className="recall-top">
          <button className="ghost" onClick={() => setDeck(null)}>
            <Icon name="back" /> Decks
          </button>
          <div className="progress grow">
            <div style={{ width: `${(pos / queue.length) * 100}%` }} />
          </div>
          <span className="muted small">
            {pos + 1}/{queue.length}
          </span>
        </div>
        <div className={`flash ${phase}`}>
          <div className="flash-deck muted small">{DECKS.find((d) => d.id === card.deck)?.name}</div>
          <div className="flash-front">
            <MathTex tex={phase === 'ask' ? front : card.back} display />
          </div>
          {hint && phase === 'ask' && card.kind !== 'self' && shapeOf(card) && (
            <div className="flash-hint muted">
              Shape: <MathTex tex={shapeOf(card)!} />
            </div>
          )}
          {card.kind !== 'self' && phase === 'ask' && (
            <div className="flash-input">
              <input
                ref={input}
                value={val}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Type the missing part, e.g. a/(a^2+x^2)"
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && check()}
              />
              <div className="preview">{val && (preview ? <MathTex tex={preview} /> : <span className="muted">…</span>)}</div>
            </div>
          )}
          {phase === 'wrong' && (
            <div className="flash-diff">
              <span className="muted small">You wrote</span> {preview ? <MathTex tex={preview} /> : <code>{val}</code>}
            </div>
          )}
          <div className="flash-actions">
            {phase === 'ask' && card.kind !== 'self' && (
              <>
                {!hint && <button onClick={() => setHint(true)}>Hint</button>}
                <button onClick={() => { setPhase('wrong'); grade(false) }}>Show me</button>
                <span className="grow" />
                <button className="primary" disabled={!val.trim()} onClick={check}>
                  Check
                </button>
              </>
            )}
            {phase === 'ask' && card.kind === 'self' && (
              <>
                <span className="muted small grow">Say or write it, then check yourself.</span>
                <button className="primary" onClick={() => setPhase('reveal')}>
                  Reveal
                </button>
              </>
            )}
            {phase === 'reveal' && (
              <>
                <span className="grow" />
                <button onClick={() => { grade(false); next() }}>Missed it</button>
                <button className="primary" onClick={() => { grade(true); next() }}>
                  Got it
                </button>
              </>
            )}
            {(phase === 'right' || phase === 'wrong') && (
              <>
                <span className={`flash-verdict ${phase}`}>{phase === 'right' ? (hint ? 'Right, with a hint' : 'Right') : 'Not quite. It will come back shortly.'}</span>
                <span className="grow" />
                {phase === 'wrong' && val.trim() && (
                  <button className="ghost" title="Count it as right if your answer was equivalent" onClick={() => { store.update((s) => ({ recall: { ...s.recall, [card.id]: schedule(undefined, true) } })); setQueue((q) => q.filter((id, i) => i <= pos || id !== card.id)); next() }}>
                    I was right
                  </button>
                )}
                <button className="primary" autoFocus onClick={next}>
                  Next <Icon name="chevron" />
                </button>
              </>
            )}
          </div>
        </div>
        <p className="muted small center">Any equivalent form counts: 1/(2√x), 0.5x^(-1/2) and x^(-1/2)/2 all pass.</p>
      </div>
    )
  }

  if (deck) {
    const total = stats.right + stats.wrong
    return (
      <div className="page narrow recall">
        <div className="session-done">
          <Icon name="recall" size={28} />
          <h2>Session done</h2>
          <div className="session-score">
            <span className="big-number">
              {stats.right}/{total || 0}
            </span>
            <span className="muted small">first-time recalls</span>
          </div>
          <p className="muted small session-hint">Missed cards come back sooner; known ones less often.</p>
          <div className="actions center">
            <button className="primary" onClick={() => start(deck === 'all' ? null : deck)}>
              Another round
            </button>
            <button onClick={() => setDeck(null)}>All decks</button>
          </div>
        </div>
      </div>
    )
  }

  const dueAll = due(mine).length
  return (
    <div className="page recall">
      <header className="pagehead">
        <h1>Recall</h1>
        <p className="muted">Learn the formulas until they're automatic. Type the missing part; any equivalent form counts. Cards you know come back less often.</p>
      </header>
      <div className="hero card">
        <div>
          <h2>{dueAll ? `${dueAll} card${dueAll === 1 ? '' : 's'} due` : fresh(mine).length ? 'Start learning' : 'All caught up'}</h2>
          <p className="muted">
            {known(mine).length} of {mine.length} formulas known for {COURSES[course].short}.
          </p>
        </div>
        <button className="primary big" onClick={() => start(null)}>
          <Icon name="play" /> Study
        </button>
      </div>
      <div className="decks">
        {DECKS.map((d) => {
          const cs = mine.filter((c) => c.deck === d.id)
          if (!cs.length) return null
          const k = known(cs).length
          const seen = cs.filter((c) => progress[c.id]).length
          return (
            <button key={d.id} className="card deck" onClick={() => start(d.id)}>
              <div className="deck-name">{d.name}</div>
              <div className="muted small">{d.blurb}</div>
              <div className="deck-meter">
                <span style={{ width: `${(k / cs.length) * 100}%` }} className="known" />
                <span style={{ width: `${((seen - k) / cs.length) * 100}%` }} className="seen" />
              </div>
              <div className="muted small">
                {k}/{cs.length} known{due(cs).length ? ` · ${due(cs).length} due` : ''}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
