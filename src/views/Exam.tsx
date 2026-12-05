// Timed mock HSC paper. Section I: 10 multiple choice. Section II: free response,
// weighted toward the dot points with the highest exam weight, ramping in difficulty.
import { useEffect, useMemo, useRef, useState } from 'react'
import { COURSES, areaById, skillById, skillsForStudent } from '../data/syllabus'
import { randomQuestion, toMCQ } from '../gen'
import { scoreQuestion } from '../lib/check'
import { aiAvailable, markWork } from '../lib/ai'
import { examFactor } from '../lib/analysis'
import { recordAttempt } from '../lib/session'
import { useStore } from '../lib/store'
import { R, newSeed } from '../lib/rng'
import { QuestionCard } from '../components/QuestionCard'
import { Tex } from '../components/Tex'
import { Icon } from '../components/Icon'
import { go } from '../lib/router'
import type { CourseId, Difficulty, Question } from '../lib/types'
import { hasGenerator } from '../gen'

type Ans = { inputs: string[]; image: string | null }
type Marked = { score: number; note?: string }
const LENGTHS = { full: 1, half: 0.5, quick: 0.25 } as const

function buildPaper(course: CourseId, frac: number, seed: number): Question[] {
  const r = new R(seed)
  const pool = skillsForStudent(course).filter((s) => hasGenerator(s.id))
  // Weight toward the course's own content (Ext papers examine Ext content most)
  // Spread marks across topics the way recent HSC papers do (share of marks per focus area)
  const perArea = new Map<string, number>()
  for (const s of pool) perArea.set(s.area, (perArea.get(s.area) ?? 0) + 1)
  const weightOf = (id: string) => {
    const s = skillById.get(id)!
    const own = areaById.get(s.area)!.course === course ? 1 : 0.2
    return ((s.weight ?? 1) * own * examFactor(s.area)) / perArea.get(s.area)!
  }
  const pickSkill = (used: Map<string, number>) => {
    const ws = pool.map((s) => weightOf(s.id) / (1 + 2 * (used.get(s.id) ?? 0)))
    let x = r.next() * ws.reduce((a, b) => a + b, 0)
    for (let i = 0; i < pool.length; i++) if ((x -= ws[i]) <= 0) return pool[i].id
    return pool[0].id
  }
  const used = new Map<string, number>()
  const out: Question[] = []
  const nMcq = Math.max(3, Math.round(10 * frac))
  let guard = 0
  while (out.length < nMcq && guard++ < 400) {
    const sk = pickSkill(used)
    const d = (r.chance(0.6) ? 2 : r.chance(0.5) ? 1 : 3) as Difficulty
    const q = randomQuestion(sk, d, r.int(1, 2 ** 30))
    if (!q) continue
    const m = toMCQ(q, r.int(1, 2 ** 30))
    if (m.fields.length !== 1 || m.fields[0].kind !== 'mcq') continue
    used.set(sk, (used.get(sk) ?? 0) + 1)
    out.push({ ...m, marks: 1 })
  }
  const target = Math.round((COURSES[course].examMarks - 10) * frac)
  let marks = 0
  const sec2: Question[] = []
  guard = 0
  while (marks < target && guard++ < 800) {
    const progress = marks / target
    const d = (progress < 0.3 ? r.pick([1, 2, 2]) : progress < 0.65 ? r.pick([2, 3, 3]) : progress < 0.88 ? r.pick([3, 3, 4]) : 4) as Difficulty
    const sk = pickSkill(used)
    const q = randomQuestion(sk, d, r.int(1, 2 ** 30))
    if (!q || marks + q.marks > target + 1) continue
    used.set(sk, (used.get(sk) ?? 0) + 1)
    sec2.push(q)
    marks += q.marks
  }
  return [...out, ...sec2]
}

const fmtTime = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export function Exam() {
  const profile = useStore((s) => s.profile)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const [len, setLen] = useState<keyof typeof LENGTHS>('half')
  const [paper, setPaper] = useState<Question[] | null>(null)
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Ans>>({})
  const [endAt, setEndAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [marked, setMarked] = useState<Record<string, Marked> | null>(null)
  const [marking, setMarking] = useState('')
  const [review, setReview] = useState<string | null>(null)
  const started = useRef(0)

  useEffect(() => {
    if (!paper || marked) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [paper, marked])

  const left = Math.max(0, Math.round((endAt - now) / 1000))
  useEffect(() => {
    if (paper && !marked && !marking && endAt && left === 0) submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left])

  const start = () => {
    const p = buildPaper(course, LENGTHS[len], newSeed())
    setPaper(p)
    setI(0)
    setAnswers({})
    setMarked(null)
    started.current = Date.now()
    setEndAt(Date.now() + COURSES[course].examMins * LENGTHS[len] * 60000)
  }

  const submit = async () => {
    if (!paper) return
    const res: Record<string, Marked> = {}
    const toAI: Question[] = []
    for (const q of paper) {
      const a = answers[q.id]
      const typed = a?.inputs.some((x) => x.trim())
      if (!typed && !a?.image) {
        res[q.id] = { score: 0, note: 'Not attempted' }
        continue
      }
      const { score } = scoreQuestion(q.fields, a?.inputs ?? q.fields.map(() => ''))
      res[q.id] = { score }
      if (aiAvailable() && q.marks > 1 && (a?.image || q.fields.some((f) => f.kind === 'proof')) && score < 0.999) toAI.push(q)
    }
    if (toAI.length) {
      let done = 0
      setMarking(`Claude is marking your written working (0/${toAI.length})…`)
      const queue = [...toAI]
      const worker = async () => {
        for (let q = queue.shift(); q; q = queue.shift()) {
          const a = answers[q.id]
          try {
            const m = await markWork(q, { image: a.image ?? undefined, typed: a.inputs.filter(Boolean).join('\n') })
            const ai = m.marksAvailable ? m.marksAwarded / m.marksAvailable : 0
            const local = res[q.id].score
            res[q.id] = { score: Math.max(local, Math.min(ai, (q.marks - 1) / q.marks)), note: m.summary }
          } catch {
            /* keep local mark */
          }
          setMarking(`Claude is marking your written working (${++done}/${toAI.length})…`)
        }
      }
      await Promise.all([worker(), worker(), worker()])
    }
    // Unattempted questions don't update mastery (could be time, not ability)
    for (const q of paper) if (res[q.id].note !== 'Not attempted') recordAttempt(q, res[q.id].score, 'exam')
    setMarking('')
    setMarked(res)
  }

  const total = useMemo(() => (paper ? paper.reduce((a, q) => a + q.marks, 0) : 0), [paper])

  if (!paper)
    return (
      <div className="page narrow exam-setup">
        <header className="pagehead">
          <h1>Mock exam</h1>
          <p className="muted">HSC format: multiple choice first, then free response that gets harder. Feedback at the end, like the real thing.</p>
        </header>
        <div className="exam-form">
          <label>
            Course
            <select value={course} onChange={(e) => setCourse(e.target.value as CourseId)}>
              {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
                <option key={c} value={c}>
                  {COURSES[c].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Length
            <select value={len} onChange={(e) => setLen(e.target.value as keyof typeof LENGTHS)}>
              <option value="full">Full paper: {COURSES[course].examMarks} marks, {COURSES[course].examMins} min</option>
              <option value="half">Half paper: ~{COURSES[course].examMarks / 2} marks, {COURSES[course].examMins / 2} min</option>
              <option value="quick">Quick paper: ~{Math.round(COURSES[course].examMarks / 4)} marks, {COURSES[course].examMins / 4} min</option>
            </select>
          </label>
          <p className="muted small">{COURSES[course].items}. Offline generators cover the syllabus; AI marking of written working needs an API key.</p>
          <button className="primary big" onClick={start}>
            Start quick mock
          </button>
          <button className="ghost" onClick={() => go('papers?tab=smart')}>
            Sit a past paper
          </button>
          <button className="ghost" onClick={() => go('papers?tab=library')}>
            Browse library
          </button>
          <p className="muted small">
            Past papers open the real PDF desk with Timed exam conditions and writing that auto-saves. Quick mock stays offline generators.
          </p>
        </div>
      </div>
    )

  if (marking) return <div className="page narrow"><div className="card skeleton">{marking}</div></div>

  if (marked) {
    const got = paper.reduce((a, q) => a + marked[q.id].score * q.marks, 0)
    const byArea = new Map<string, { got: number; of: number }>()
    for (const q of paper) {
      const a = skillById.get(q.skill)!.area
      const v = byArea.get(a) ?? { got: 0, of: 0 }
      v.got += marked[q.id].score * q.marks
      v.of += q.marks
      byArea.set(a, v)
    }
    const mins = Math.round((Date.now() - started.current) / 60000)
    return (
      <div className="page narrow">
        <div className="session-done">
          <Icon name="exam" size={28} />
          <h2>Exam results</h2>
          <div className="session-score">
            <span className="big-number">
              {Math.round(got * 10) / 10}
              <span className="muted">/{total}</span>
            </span>
            <span className="muted small">
              {Math.round((got / total) * 100)}% · {mins} min · {COURSES[course].name}
            </span>
          </div>
        </div>
        <h3>By focus area</h3>
        <div className="list mistake-list">
          {[...byArea.entries()]
            .sort((a, b) => a[1].got / a[1].of - b[1].got / b[1].of)
            .map(([a, v]) => (
              <button key={a} className="mistake-row ghost-row-btn" onClick={() => go(`map?area=${a}`)}>
                <span className="row-main">{areaById.get(a)!.name}</span>
                <span className="muted">
                  {Math.round(v.got * 10) / 10}/{v.of}
                </span>
              </button>
            ))}
        </div>
        <h3>Question by question</h3>
        <div className="card list">
          {paper.map((q, n) => (
            <div key={q.id}>
              <button className="row" onClick={() => setReview(review === q.id ? null : q.id)}>
                <span className="row-main">
                  <strong>Q{n + 1}</strong> {skillById.get(q.skill)?.name}
                  {marked[q.id].note && <div className="muted small">{marked[q.id].note === 'Not attempted' ? 'Not attempted' : 'AI marked'}</div>}
                </span>
                <span className={marked[q.id].score >= 0.999 ? 'ok' : marked[q.id].score > 0 ? 'part' : 'bad'}>
                  {Math.round(marked[q.id].score * q.marks * 10) / 10}/{q.marks}
                </span>
              </button>
              {review === q.id && (
                <div className="review">
                  <Tex src={q.stem} />
                  {marked[q.id].note && marked[q.id].note !== 'Not attempted' && <Tex className="muted" src={marked[q.id].note!} />}
                  <div className="solution">
                    <div className="sol-title">Worked solution</div>
                    {q.solution.map((s, k) => (
                      <Tex key={k} src={s} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="actions center">
          <button className="primary" onClick={() => setPaper(null)}>
            New exam
          </button>
          <button onClick={() => go('practice')}>Practise weak areas</button>
        </div>
      </div>
    )
  }

  const q = paper[i]
  const nMcq = paper.filter((x) => x.fields[0]?.kind === 'mcq' && x.marks === 1).length
  const answered = (x: Question) => Boolean(answers[x.id]?.inputs.some((v) => v.trim()) || answers[x.id]?.image)
  return (
    <div className="page narrow">
      <div className="exam-bar">
        <strong>{i < nMcq ? 'Section I' : 'Section II'}</strong>
        <span className="muted">
          Question {i + 1} of {paper.length}
        </span>
        <span className="grow" />
        <span className={`timer ${left < 300 ? 'low' : ''}`}>⏱ {fmtTime(left)}</span>
        <button className="primary" onClick={() => confirm('Submit your exam for marking?') && submit()}>
          Submit
        </button>
      </div>
      <div className="qnav">
        {paper.map((x, n) => (
          <button key={x.id} className={`${n === i ? 'on' : ''} ${answered(x) ? 'done' : ''}`} onClick={() => setI(n)}>
            {n + 1}
          </button>
        ))}
      </div>
      <QuestionCard
        key={q.id}
        q={q}
        mode="exam"
        examMode
        initialInputs={answers[q.id]?.inputs}
        onExamAnswer={(inputs, image) => setAnswers((a) => ({ ...a, [q.id]: { inputs, image: image ?? a[q.id]?.image ?? null } }))}
        onNext={i < paper.length - 1 ? () => setI(i + 1) : undefined}
      />
      {answers[q.id]?.image && <div className="muted small">✓ Handwritten working saved for this question</div>}
    </div>
  )
}
