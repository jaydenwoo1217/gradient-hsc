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

type Props = {
  q: Question
  mode?: 'practice' | 'exam' | 'review'
  onDone?: (score: number) => void
  onNext?: () => void
  examMode?: boolean // hide feedback (exam), report answers via onExamAnswer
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
  const [input, setInputMode] = useState<'type' | 'write'>(() => (localStorage.getItem('gradient.inputMode') as 'type' | 'write') ?? 'type')
  const [marking, setMarking] = useState(false)
  const [mark, setMark] = useState<MarkResult | null>(null)
  const [noteBox, setNoteBox] = useState<{ y: number; h: number } | null>(null)
  const [err, setErr] = useState('')
  const [score, setScore] = useState<number | null>(null)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [delta, setDelta] = useState<{ before: number; after: number } | null>(null)
  const ink = useRef<InkHandle>(null)
  const t0 = useRef(Date.now())
  const recorded = useRef(false)
  const skills = useStore((s) => s.skills)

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
    t0.current = Date.now()
    recorded.current = false
    ink.current?.clear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id])

  // In exam mode, typed answers save as you go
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

  const finish = (s: number, error?: string) => {
    setScore(s)
    if (recorded.current) return
    recorded.current = true
    const penalty = showSol ? 0 : Math.max(0.4, 1 - 0.15 * hints)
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
    if (rs.some((r) => r.parsed === false && r.msg !== 'No answer entered.' && r.msg !== 'Needs marking.')) return // let them fix syntax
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
      // Cross-check Claude's reading of the final answers with the exact checker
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

  const done = score !== null
  const pct = (x: number) => `${Math.round(x * 100)}%`

  return (
    <div className="qcard">
      <div className="qhead">
        <span className={`dbadge d${q.difficulty}`}>D{q.difficulty}</span>
        <span className="qskill">
          {area?.course} · {sk?.name ?? q.skill}
        </span>
        <span className="qmarks">{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
        {q.source !== 'generated' && <span className={`src ${q.source}`}>{q.source === 'ai' ? 'AI-written' : q.sourceNote ?? 'Imported'}</span>}
      </div>
      <Tex src={q.stem} className="stem" />
      {q.image && <img className="qimg" src={q.image} alt="question diagram" />}

      <div className="mode-toggle">
        <button className={input === 'type' ? 'on' : ''} onClick={() => setInputMode('type')}>⌨️ Type</button>
        <button className={input === 'write' ? 'on' : ''} onClick={() => setInputMode('write')}>✍️ Write</button>
      </div>

      {input === 'write' && (
        <InkCanvas
          ref={ink}
          notes={mark?.lines.map((l) => ({ y: l.y, verdict: l.verdict, comment: l.comment }))}
          noteBox={noteBox}
        />
      )}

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
          />
        ))}
      </div>

      {err && <div className="error">{err}</div>}

      <div className="actions">
        {!done && (gradable || examMode) && (
          <button className="primary" onClick={check}>
            {examMode ? (input === 'write' ? 'Save working' : 'Save answer') : 'Check'}
          </button>
        )}
        {!done && !examMode && aiAvailable() && (
          <button className={onlyProof ? 'primary' : ''} onClick={aiMark} disabled={marking}>
            {marking ? 'Marking…' : input === 'write' ? '✨ Mark my working' : '✨ Mark with AI'}
          </button>
        )}
        {!done && !examMode && onlyProof && !aiAvailable() && (
          <>
            <span className="muted">Self-mark against the model answer:</span>
            <button onClick={() => { setShowSol(true); finish(1) }}>Got it</button>
            <button onClick={() => { setShowSol(true); finish(0.5) }}>Partly</button>
            <button onClick={() => { setShowSol(true); finish(0) }}>Not yet</button>
          </>
        )}
        {!examMode && q.hints && hints < q.hints.length && !done && (
          <button onClick={() => setHints((h) => h + 1)}>💡 Hint {q.hints.length > 1 ? `${hints + 1}/${q.hints.length}` : ''}</button>
        )}
        {!examMode && (
          <button onClick={() => setShowSol((s) => !s)}>{showSol ? 'Hide solution' : 'Solution'}</button>
        )}
        {!examMode && (
          <button onClick={() => setTutorOpen((t) => !t)}>🧑‍🏫 Tutor</button>
        )}
        <span className="grow" />
        {(done || examMode) && onNext && (
          <button className="primary" onClick={() => { if (examMode) check(); onNext() }}>
            Next →
          </button>
        )}
        {!done && !examMode && onNext && (
          <button className="ghost" onClick={onNext}>
            Skip
          </button>
        )}
      </div>

      {hints > 0 && !examMode && (
        <div className="hints">
          {q.hints!.slice(0, hints).map((h, i) => (
            <Tex key={i} src={`💡 ${h}`} />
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
        Mastery: {pct(mastery(getState(q.skill, skills)))} · <a href={`#/q/${encodeURIComponent(q.id)}`} onClick={(e) => { e.preventDefault(); navigator.clipboard?.writeText(`${location.origin}${location.pathname}#/q/${encodeURIComponent(q.id)}`) }} title="Copy a link to this exact question">Copy share link</a>
      </div>
    </div>
  )
}
