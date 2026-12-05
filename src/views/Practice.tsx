import { useCallback, useEffect, useRef, useState } from 'react'
import { QuestionCard } from '../components/QuestionCard'
import { TopicPicker } from '../components/TopicPicker'
import { nextQuestion, loadQuestion } from '../lib/session'
import { useStore } from '../lib/store'
import { skillById, areaById, SKILLS } from '../data/syllabus'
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
  const [sheetOpen, setSheetOpen] = useState(!skillParam && !qidParam)
  const [areas, setAreas] = useState<string[]>([])
  const [pickedSkills, setPickedSkills] = useState<string[]>([])
  const seen = useRef(new Set<string>())

  useEffect(() => {
    setSkill(skillParam)
    if (skillParam) setSheetOpen(false)
  }, [skillParam])

  const req = useRef(0)
  const load = useCallback(
    async (o: { preferAI?: boolean; qid?: string; skills?: string[] | null } = {}) => {
      const my = ++req.current
      setLoading(true)
      setErr('')
      try {
        const skillFilter =
          o.skills === null
            ? undefined
            : o.skills?.length
              ? o.skills
              : skill?.includes(',')
                ? skill.split(',')
                : skill
                  ? [skill]
                  : undefined
        const nq = o.qid
          ? await loadQuestion(o.qid)
          : await nextQuestion({
              course,
              ...(skillFilter && skillFilter.length > 1 ? { skills: skillFilter } : skillFilter?.[0] ? { skill: skillFilter[0] } : {}),
              difficulty: diff,
              preferAI: o.preferAI,
              avoid: seen.current,
            })
        if (my !== req.current) return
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
    if (!sheetOpen || qidParam) load({ qid: qidParam })
  }, [load, qidParam, sheetOpen])

  const applyTopics = () => {
    const fromAreas = areas.flatMap((a) => SKILLS.filter((s) => s.area === a).map((s) => s.id))
    const ids = [...new Set([...pickedSkills, ...fromAreas])]
    if (!ids.length) {
      setSkill(undefined)
      go('practice')
    } else if (ids.length === 1) {
      setSkill(ids[0])
      go(`practice?skill=${ids[0]}`)
    } else {
      const joined = ids.join(',')
      setSkill(joined)
      go(`practice?skill=${joined}`)
    }
    setSheetOpen(false)
    seen.current = new Set()
    load({ skills: ids.length ? ids : undefined })
  }

  const onDone = (s: number) => q && setScores((xs) => [...xs, { skill: q.skill, score: s }])
  const onNext = () => {
    if (scores.length && scores.length % SESSION === 0 && !summary) setSummary(true)
    else load()
  }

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
            <button
              className="primary"
              onClick={() => {
                setSummary(false)
                load()
              }}
            >
              Keep going
            </button>
            <button onClick={() => go('home')}>Dashboard</button>
          </div>
        </div>
      </div>
    )
  }

  if (sheetOpen && !qidParam) {
    return (
      <div className="page practice-sheet">
        <header className="pagehead">
          <h1>Practice</h1>
          <p className="muted">Choose topics for this session, or start a smart mix that adapts to your weak spots.</p>
        </header>
        <div className="card">
          <TopicPicker course={course} value={areas} onChange={setAreas} showSkills skills={pickedSkills} onSkillsChange={setPickedSkills} />
          <div className="sheet-actions">
            <button
              className="primary"
              onClick={() => {
                setAreas([])
                setPickedSkills([])
                setSkill(undefined)
                go('practice')
                setSheetOpen(false)
                load({ skills: null })
              }}
            >
              Smart mix
            </button>
            <button className="primary" onClick={applyTopics} disabled={!areas.length && !pickedSkills.length}>
              Practise selected
            </button>
          </div>
        </div>
      </div>
    )
  }

  const label = skill
    ? skill.includes(',')
      ? areaById.get(skillById.get(skill.split(',')[0])?.area ?? '')?.name ?? 'Selected topics'
      : skillById.get(skill)?.name
    : 'Smart mix'

  return (
    <div className="page practice wide">
      <div className="practice-top">
        <span className="muted small">
          {label} · question {(scores.length % SESSION) + 1} of {SESSION}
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
        <button type="button" onClick={() => setSheetOpen(true)} title="Change topics">
          <Icon name="sliders" size={16} /> Topics
        </button>
        <select
          value={diff ?? ''}
          onChange={(e) => setDiff(e.target.value ? (Number(e.target.value) as Difficulty) : undefined)}
        >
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
