import { useCallback, useEffect, useRef, useState } from 'react'
import { QuestionCard } from '../components/QuestionCard'
import { nextQuestion, loadQuestion } from '../lib/session'
import { useStore } from '../lib/store'
import { skillById, skillsForStudent, areaById } from '../data/syllabus'
import { aiAvailable } from '../lib/ai'
import type { Difficulty, Question } from '../lib/types'
import { go, type Route } from '../lib/router'
import { Icon } from '../components/Icon'

const SESSION = 10

export function Practice({ route }: { route: Route }) {
  const course = useStore((s) => s.profile.course)
  const skillParam = route.params.get('skill') ?? undefined
  const qidParam = route.params.get('qid') ?? undefined
  const [skill, setSkill] = useState<string | undefined>(skillParam)
  const [diff, setDiff] = useState<Difficulty | undefined>(undefined)
  const [q, setQ] = useState<Question | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [scores, setScores] = useState<{ skill: string; score: number }[]>([])
  const [summary, setSummary] = useState(false)
  const seen = useRef(new Set<string>())

  useEffect(() => {
    setSkill(skillParam)
  }, [skillParam])

  const req = useRef(0)
  const load = useCallback(
    async (o: { preferAI?: boolean; qid?: string } = {}) => {
      const my = ++req.current
      setLoading(true)
      setErr('')
      try {
        const nq = o.qid
          ? await loadQuestion(o.qid)
          : await nextQuestion({ course, ...(skill?.includes(',') ? { skills: skill.split(',') } : { skill }), difficulty: diff, preferAI: o.preferAI, avoid: seen.current })
        if (my !== req.current) return // a newer request superseded this one
        if (!nq) throw new Error('Question not found')
        seen.current.add(nq.id)
        setQ(nq)
      } catch (e) {
        if (my === req.current) setErr((e as Error).message)
      } finally {
        if (my === req.current) setLoading(false)
      }
    },
    [course, skill, diff],
  )

  useEffect(() => {
    load({ qid: qidParam })
  }, [load, qidParam])

  const onDone = (s: number) => q && setScores((xs) => [...xs, { skill: q.skill, score: s }])
  const onNext = () => {
    if (scores.length && scores.length % SESSION === 0 && !summary) setSummary(true)
    else load()
  }

  const options = skillsForStudent(course)

  if (summary) {
    const avg = scores.slice(-SESSION).reduce((a, b) => a + b.score, 0) / SESSION
    const bySkill = new Map<string, number[]>()
    scores.slice(-SESSION).forEach((s) => bySkill.set(s.skill, [...(bySkill.get(s.skill) ?? []), s.score]))
    return (
      <div className="page narrow">
        <div className="card center">
          <h2>Session complete</h2>
          <div className="big-number">{Math.round(avg * 100)}%</div>
          <p className="muted">across {SESSION} questions</p>
          <div className="list">
            {[...bySkill.entries()].map(([k, v]) => (
              <div key={k} className="row static">
                <span>{skillById.get(k)?.name}</span>
                <span className="muted">
                  {v.filter((x) => x >= 0.999).length}/{v.length}
                </span>
              </div>
            ))}
          </div>
          <div className="actions center">
            <button className="primary" onClick={() => { setSummary(false); load() }}>
              Keep going
            </button>
            <button onClick={() => go('home')}>Dashboard</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page narrow practice">
      <div className="practice-top">
        <span className="muted small">
          {skill ? (skill.includes(',') ? areaById.get(skillById.get(skill.split(',')[0])?.area ?? '')?.name : skillById.get(skill)?.name) : 'Smart mix'} · question {(scores.length % SESSION) + 1} of {SESSION}
        </span>
        <div className="progress">
          <div style={{ width: `${((scores.length % SESSION) / SESSION) * 100}%` }} />
        </div>
      </div>
      {err && (
        <div className="card error">
          {err} <button onClick={() => load()}>Try again</button>
        </div>
      )}
      {loading && !q && <div className="card skeleton">Choosing your next question…</div>}
      {q && (
        <div className={loading ? 'fading' : ''}>
          <QuestionCard q={q} onDone={onDone} onNext={onNext} />
        </div>
      )}
      <div className="cmdbar">
        <select value={skill ?? ''} onChange={(e) => { setSkill(e.target.value || undefined); go(e.target.value ? `practice?skill=${e.target.value}` : 'practice') }}>
          <option value="">Smart mix (adaptive)</option>
          {skill?.includes(',') && <option value={skill}>{areaById.get(skillById.get(skill.split(',')[0])?.area ?? '')?.name ?? 'This focus area'}</option>}
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {areaById.get(s.area)!.course} · {s.name}
            </option>
          ))}
        </select>
        <select value={diff ?? ''} onChange={(e) => setDiff(e.target.value ? (Number(e.target.value) as Difficulty) : undefined)}>
          <option value="">Auto difficulty</option>
          <option value="1">D1 · routine</option>
          <option value="2">D2 · standard</option>
          <option value="3">D3 · Band 5–6</option>
          <option value="4">D4 · last question</option>
        </select>
        {aiAvailable() && (
          <button onClick={() => load({ preferAI: true })} disabled={loading} title="Have Claude write a fresh HSC-style question">
            Claude question
          </button>
        )}
        <button className="go" onClick={() => load()} disabled={loading} title="New question">
          <Icon name="chevron" size={20} />
        </button>
      </div>
    </div>
  )
}
