import { useEffect, useMemo, useRef, useState } from 'react'
import type { Question } from '../lib/types'
import { scoreQuestion, type CheckResult } from '../lib/check'
import { aiAvailable, markWork, type MarkResult } from '../lib/ai'
import { recordAttempt } from '../lib/session'
import { skillById, areaById } from '../data/syllabus'
import { getState, mastery } from '../lib/adaptive'
import { store, useStore } from '../lib/store'
import { AnswerField } from './AnswerField'
import { InkCanvas, type InkHandle } from './InkCanvas'
import { Tex } from './Tex'
import { Tutor } from './Tutor'
import { Icon } from './Icon'
import { recogniseLine, type Progress } from '../lib/ocr'
import { checkWorking } from '../lib/stepcheck'

type ReadLine = { latex: string; y0: number; y1: number }
type ReadState = { status: 'idle' | 'loading' | 'reading' | 'done'; pct?: number; lines: ReadLine[] }

type Props = {
  q: Question
  mode?: 'practice' | 'exam' | 'review'
  onDone?: (score: number) => void
  onNext?: () => void
  examMode?: boolean
  onExamAnswer?: (inputs: string[], image: string | null) => void
  initialInputs?: string[]
}

export function QuestionCard({ q, mode = 'practice', onDone, onNext, examMode, onExamAnswer, initialInputs }: Props) {
  const sk = skillById.get(q.skill)
  const area = sk ? areaById.get(sk.area) : undefined
  const [inputs, setInputs] = useState<string[]>(() => initialInputs ?? q.fields.map(() => ''))
  const [results, setResults] = useState<CheckResult[] | null>(null)
  const [hints, setHints] = useState(0)
  const [showSol, setShowSol] = useState(false)
  const [input, setInputMode] = useState<'type' | 'write'>(() => (localStorage.getItem('gradient.inputMode') as 'type' | 'write') ?? 'write')
  const [showPaper, setShowPaper] = useState(true)
  const [marking, setMarking] = useState(false)
  const [mark, setMark] = useState<MarkResult | null>(null)
  const [noteBox, setNoteBox] = useState<{ y: number; h: number } | null>(null)
  const [err, setErr] = useState('')
  const [score, setScore] = useState<number | null>(null)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [delta, setDelta] = useState<{ before: number; after: number } | null>(null)
  const [read, setRead] = useState<ReadState>({ status: 'idle', lines: [] })
  const [editing, setEditing] = useState<number | null>(null)
  const [solStep, setSolStep] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)
  const ink = useRef<InkHandle>(null)
  const t0 = useRef(Date.now())
  const recorded = useRef(false)
  const skills = useStore((s) => s.skills)
  const inkKey = mode === 'practice' && !examMode ? `practice:${q.id}` : undefined

  useEffect(() => {
    setInputs(initialInputs ?? q.fields.map(() => ''))
    setResults(null)
    setHints(0)
    setShowSol(false)
    setMark(null)
    setNoteBox(null)
    setErr('')
    setScore(null)
    setDelta(null)
    setRead({ status: 'idle', lines: [] })
    setEditing(null)
    setSolStep(0)
    setMoreOpen(false)
    t0.current = Date.now()
    recorded.current = false
    // Ink restores from IndexedDB via storageKey — do not wipe saved working
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id])

  const setField = (i: number, v: string) => {
    const next = inputs.map((x, j) => (j === i ? v : x))
    setInputs(next)
    if (examMode) onExamAnswer?.(next, null)
  }

  useEffect(() => {
    localStorage.setItem('gradient.inputMode', input)
  }, [input])

  const gradable = useMemo(() => q.fields.some((f) => f.kind !== 'proof' && f.kind !== 'text'), [q])
  const onlyProof = !gradable
  const paperOpen = input === 'write' && showPaper

  const finish = (s: number, error?: string) => {
    setScore(s)
    if (recorded.current) return
    recorded.current = true
    const penalty = showSol ? 0 : Math.max(0.3, 1 - 0.15 * hints - (q.solution.length ? (0.6 * solStep) / q.solution.length : 0))
    const before = mastery(getState(q.skill, store.get().skills))
    recordAttempt(q, s * penalty, mode, { ms: Date.now() - t0.current, error })
    const after = mastery(getState(q.skill, store.get().skills))
    setDelta({ before, after })
    onDone?.(s * penalty)
  }

  const check = () => {
    if (examMode) {
      onExamAnswer?.(inputs, ink.current?.exportImage()?.dataUrl ?? null)
      return
    }
    const { score: s, results: rs } = scoreQuestion(q.fields, inputs)
    setResults(rs)
    if (rs.some((r) => r.parsed === false && r.msg !== 'No answer entered.' && r.msg !== 'Needs marking.')) return
    if (gradable) finish(s)
  }

  const aiMark = async () => {
    const exp = ink.current?.exportImage()
    const typedWork = inputs.some((x) => x.trim()) ? q.fields.map((f, i) => `${f.label ?? `Answer ${i + 1}`}: ${inputs[i]}`).join('\n') : ''
    if (!exp && !typedWork) {
      setErr('Write your working first.')
      return
    }
    setErr('')
    setMarking(true)
    try {
      const m = await markWork(q, { image: exp?.dataUrl, typed: typedWork })
      setMark(m)
      if (exp) setNoteBox({ y: exp.box.y, h: exp.box.h })
      const finals = q.fields.map((f, i) => inputs[i]?.trim() || m.finalAnswers[i] || '')
      const { score: local, results: rs } = scoreQuestion(q.fields, finals)
      if (gradable) setResults(rs)
      const ai = m.marksAvailable ? Math.max(0, Math.min(1, m.marksAwarded / m.marksAvailable)) : 0
      let s = ai
      if (gradable) s = local >= 0.999 ? Math.max(ai, 0.75) : Math.min(ai, Math.max(local, (q.marks - 1) / q.marks))
      finish(s, m.errorType !== 'none' ? m.errorType : undefined)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setMarking(false)
    }
  }

  const report = useMemo(() => (read.lines.length ? checkWorking(read.lines.map((l) => l.latex), q.fields) : null), [read.lines, q.fields])
  const readWorking = async () => {
    const lines = ink.current?.exportLines() ?? []
    if (!lines.length) {
      setErr('Write your working first, one step per line.')
      return
    }
    setErr('')
    setMark(null)
    const onP: Progress = (p) => setRead((r) => ({ ...r, status: p.stage === 'download' ? 'loading' : 'reading', pct: p.total ? p.loaded / p.total : undefined }))
    setRead({ status: 'reading', lines: [] })
    try {
      const out: ReadLine[] = []
      for (const l of lines) {
        const latex = await recogniseLine(l.canvas, onP)
        setRead((r) => ({ ...r, status: 'reading' }))
        out.push({ latex, y0: l.y0, y1: l.y1 })
      }
      const rep = checkWorking(
        out.map((l) => l.latex),
        q.fields,
      )
      const gf = q.fields.findIndex((f) => f.kind !== 'proof' && f.kind !== 'text' && f.kind !== 'mcq')
      if (rep.final && gf >= 0 && !inputs[gf]?.trim()) setField(gf, rep.final)
      setRead({ status: 'done', lines: out })
    } catch (e) {
      setRead({ status: 'idle', lines: [] })
      setErr((e as Error).message)
    }
  }
  const editLine = (i: number, latex: string) => setRead((r) => ({ ...r, lines: r.lines.map((l, j) => (j === i ? { ...l, latex } : l)) }))
  const localNotes =
    report && !mark
      ? report.lines
          .map((l, i) => ({ l, r: read.lines[i] }))
          .filter(({ l }) => l.verdict === 'ok' || l.verdict === 'error' || l.verdict === 'unread')
          .map(({ l, r }) => ({
            y: (r.y0 + r.y1) / 2,
            verdict: (l.verdict === 'unread' ? 'unclear' : l.verdict) as 'ok' | 'error' | 'unclear',
            comment:
              l.verdict === 'error'
                ? 'Doesn’t follow — first break'
                : l.verdict === 'unread'
                  ? 'Unclear — tap to fix'
                  : 'Looks good',
          }))
      : null
  const firstBreakY =
    report && report.firstError >= 0 && read.lines[report.firstError]
      ? (read.lines[report.firstError].y0 + read.lines[report.firstError].y1) / 2
      : mark?.lines?.find((l) => l.verdict === 'error')
        ? (noteBox?.y ?? 0) + (mark.lines.find((l) => l.verdict === 'error')!.y ?? 0) * (noteBox?.h ?? 1)
        : null

  const done = score !== null
  const pct = (x: number) => `${Math.round(x * 100)}%`

  return (
    <div className={`qcard hsc-look ${paperOpen ? 'split' : ''}`}>
      <div className="q-pane">
        <div className="qhead">
          <span className={`dbadge d${q.difficulty}`} title={`Difficulty ${q.difficulty}`}>
            D{q.difficulty}
          </span>
          <span className="qskill">
            <span className="qcourse">{area?.course}</span>
            <span className="qskill-name">{sk?.name ?? q.skill}</span>
          </span>
          <span className="qmarks">
            {q.marks} mark{q.marks === 1 ? '' : 's'}
          </span>
          {q.source !== 'generated' && (
            <span className={`src ${q.source}`}>{q.source === 'ai' ? 'AI-written' : q.sourceNote ?? 'Imported'}</span>
          )}
        </div>
        <Tex src={q.stem} className="stem" />
        {q.image && <img className="qimg" src={q.image} alt="question diagram" />}

        <div className="mode-toggle" role="tablist" aria-label="Answer mode">
          <button
            type="button"
            role="tab"
            aria-selected={input === 'type'}
            className={input === 'type' ? 'on' : ''}
            onClick={() => setInputMode('type')}
          >
            <Icon name="keyboard" size={15} /> Type
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={input === 'write'}
            className={input === 'write' ? 'on' : ''}
            onClick={() => {
              setInputMode('write')
              setShowPaper(true)
            }}
          >
            <Icon name="pen" size={15} /> Write
          </button>
          {input === 'write' && (
            <button
              type="button"
              className={`paper-toggle ${showPaper ? 'on' : ''}`}
              onClick={() => setShowPaper((s) => !s)}
              title="Toggle writing paper panel"
            >
              <Icon name="write" size={14} /> {showPaper ? 'Hide paper' : 'Show paper'}
            </button>
          )}
        </div>

        <div className="fields">
          {q.fields.map((f, i) => (
            <AnswerField
              key={i}
              f={f}
              value={inputs[i] ?? ''}
              onChange={(v) => setField(i, v)}
              result={results?.[i]}
              disabled={done && !examMode}
              onEnter={check}
              onHandwrite={() => {
                setInputMode('write')
                setShowPaper(true)
              }}
            />
          ))}
        </div>

        {err && <div className="error">{err}</div>}

        {input === 'write' && !examMode && read.status !== 'idle' && (
          <div className="readout">
            {read.status === 'loading' && (
              <div className="readout-progress">
                <span>Downloading the handwriting model (one time, about 120 MB). After this it works offline.</span>
                <div className="bar">
                  <div style={{ width: `${Math.round((read.pct ?? 0) * 100)}%` }} />
                </div>
              </div>
            )}
            {read.status === 'reading' && <div className="muted">Reading your working…</div>}
            {read.status === 'done' && report && (
              <>
                <div className="readout-head">
                  <strong>Step check</strong>
                  <span className="muted small">
                    {report.firstError >= 0
                      ? `First slip on line ${report.firstError + 1}.`
                      : report.lines.some((l) => l.verdict === 'ok')
                        ? 'Every step we could check follows on.'
                        : 'Tap a line to fix how it was read.'}
                    {report.finalOk === true && ' Final answer is right.'}
                    {report.finalOk === false && ' Final answer doesn’t match.'}
                  </span>
                </div>
                <ol className="readlines">
                  {report.lines.map((l, i) => (
                    <li key={i} className={l.verdict}>
                      <span className="rl-mark">{l.verdict === 'ok' ? '✓' : l.verdict === 'error' ? '✗' : l.verdict === 'unread' ? '?' : '·'}</span>
                      {editing === i ? (
                        <input autoFocus className="rl-edit" value={read.lines[i].latex} onChange={(e) => editLine(i, e.target.value)} onBlur={() => setEditing(null)} onKeyDown={(e) => e.key === 'Enter' && setEditing(null)} />
                      ) : (
                        <button className="rl-tex" title="Tap to fix how this line was read" onClick={() => setEditing(i)}>
                          <Tex src={`$${l.latex || '\\text{(blank)}'}$`} block={false} />
                        </button>
                      )}
                      {l.verdict === 'error' && <span className="rl-note">doesn’t follow from the line above</span>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}

        <div className="actions q-actions">
          {!done && (gradable || examMode) && (
            <button className="primary" onClick={check}>
              {examMode ? (input === 'write' ? 'Save working' : 'Save answer') : 'Check'}
            </button>
          )}
          {!done && !examMode && onlyProof && !aiAvailable() && (
            <>
              <span className="muted small">Self-mark:</span>
              <button className="primary" onClick={() => { setShowSol(true); finish(1) }}>Got it</button>
              <button onClick={() => { setShowSol(true); finish(0.5) }}>Partly</button>
              <button onClick={() => { setShowSol(true); finish(0) }}>Not yet</button>
            </>
          )}
          {!done && !examMode && input === 'write' && (
            <button className="secondary" onClick={readWorking} disabled={read.status === 'loading' || read.status === 'reading'}>
              <Icon name="lines" /> {read.status === 'loading' || read.status === 'reading' ? 'Reading…' : read.status === 'done' ? 'Re-check working' : 'Check my working'}
            </button>
          )}
          {!done && !examMode && onlyProof && aiAvailable() && (
            <button className="secondary" onClick={aiMark} disabled={marking}>
              {marking ? 'Marking…' : 'Mark with Claude'}
            </button>
          )}
          <span className="grow" />
          {(done || examMode) && onNext && (
            <button
              className="primary"
              onClick={() => {
                if (examMode) check()
                onNext()
              }}
            >
              Next →
            </button>
          )}
          {!done && !examMode && onNext && (
            <button className="ghost" onClick={onNext}>
              Skip
            </button>
          )}
          {!examMode && (
            <div className="q-more">
              <button type="button" className={`ghost more-toggle ${moreOpen ? 'on' : ''}`} onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
                More
              </button>
              {moreOpen && (
                <div className="q-more-menu" role="menu">
                  {q.hints && hints < q.hints.length && !done && (
                    <button type="button" role="menuitem" onClick={() => { setHints((h) => h + 1); setMoreOpen(false) }}>
                      <Icon name="bulb" size={14} /> Hint {q.hints.length > 1 ? `${hints + 1}/${q.hints.length}` : ''}
                    </button>
                  )}
                  {!showSol && !done && solStep < q.solution.length && (
                    <button type="button" role="menuitem" onClick={() => { setSolStep((n) => n + 1); setMoreOpen(false) }}>
                      <Icon name="steps" size={14} /> {solStep ? `Next step ${solStep + 1}/${q.solution.length}` : 'Next step'}
                    </button>
                  )}
                  <button type="button" role="menuitem" onClick={() => { setShowSol((s) => !s); setMoreOpen(false) }}>
                    {showSol ? 'Hide solution' : 'Solution'}
                  </button>
                  {aiAvailable() && (
                    <button type="button" role="menuitem" onClick={() => { setTutorOpen((t) => !t); setMoreOpen(false) }}>
                      Tutor
                    </button>
                  )}
                  {!done && aiAvailable() && !onlyProof && (
                    <button type="button" role="menuitem" disabled={marking} onClick={() => { void aiMark(); setMoreOpen(false) }}>
                      {marking ? 'Marking…' : 'Mark with Claude'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {hints > 0 && !examMode && (
          <div className="hints">
            {q.hints!.slice(0, hints).map((h, i) => (
              <Tex key={i} src={h} />
            ))}
          </div>
        )}

        {done && !examMode && (
          <div className={`verdict ${score! >= 0.999 ? 'good' : score! > 0 ? 'part' : 'bad'}`}>
            <strong>{score! >= 0.999 ? 'Correct!' : score! > 0 ? `Partly correct (${pct(score!)})` : 'Not quite.'}</strong>
            {delta && (
              <span className="muted">
                {' '}
                Mastery of this dot point: {pct(delta.before)} → <strong>{pct(delta.after)}</strong>
              </span>
            )}
            {mark && (
              <div className="markbox">
                <div className="markscore">
                  AI marking: <strong>{mark.marksAwarded}</strong> / {mark.marksAvailable}
                  {mark.errorType !== 'none' && <span className="tag">{mark.errorType} error</span>}
                </div>
                <Tex src={mark.summary} />
                {input === 'type' && mark.lines.length > 0 && (
                  <ol className="marklines">
                    {mark.lines.map((l, i) => (
                      <li key={i} className={l.verdict}>
                        <Tex src={`$${l.latex}$ ${l.comment ? `— ${l.comment}` : ''}`} block={false} />
                      </li>
                    ))}
                  </ol>
                )}
                {mark.nextStep && <Tex src={`**Next:** ${mark.nextStep}`} />}
              </div>
            )}
          </div>
        )}

        {!showSol && solStep > 0 && !(done && score! < 0.999) && !examMode && (
          <div className="solution partial">
            <div className="sol-title">Step by step</div>
            {q.solution.slice(0, solStep).map((s, i) => (
              <Tex key={i} src={s} />
            ))}
          </div>
        )}

        {(showSol || (done && !examMode && score! < 0.999)) && !examMode && (
          <div className="solution">
            <div className="sol-title">Worked solution</div>
            {q.solution.map((s, i) => (
              <Tex key={i} src={s} />
            ))}
            <div className="answers">
              Answer{q.fields.length > 1 ? 's' : ''}:{' '}
              {q.fields.map((f, i) => (
                <span key={i} className="ans">
                  {f.label ? `${f.label} ` : ''}
                  <Tex src={f.kind === 'mcq' ? `${'ABCD'[Number(f.value)]}. ${f.choices![Number(f.value)]}` : f.kind === 'proof' ? '(see solution)' : `$${f.tex ?? f.value}$`} block={false} />
                </span>
              ))}
            </div>
          </div>
        )}

        {tutorOpen && !examMode && (
          <div className="tutor-dock">
            <Tutor question={q} compact getWorkImage={() => ink.current?.exportImage()?.dataUrl ?? null} />
          </div>
        )}
        <div className="qfoot muted small">
          Mastery: {pct(mastery(getState(q.skill, skills)))} ·{' '}
          <a
            href={`#/q/${encodeURIComponent(q.id)}`}
            onClick={(e) => {
              e.preventDefault()
              navigator.clipboard?.writeText(`${location.origin}${location.pathname}#/q/${encodeURIComponent(q.id)}`)
            }}
            title="Copy a link to this exact question"
          >
            Copy share link
          </a>
        </div>
      </div>

      {paperOpen && (
        <div className="paper-pane">
          <InkCanvas
            ref={ink}
            storageKey={inkKey}
            firstBreakY={firstBreakY}
            notes={
              localNotes ??
              mark?.lines.map((l) => ({
                y: l.y,
                verdict: l.verdict,
                comment: l.comment || (l.verdict === 'error' ? 'Check this step' : ''),
              }))
            }
            noteBox={localNotes ? { y: 0, h: 1 } : noteBox}
          />
        </div>
      )}
    </div>
  )
}
