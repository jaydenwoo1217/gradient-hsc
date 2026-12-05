import { useCallback, useEffect, useRef, useState } from 'react'
import { QuestionCard } from '../components/QuestionCard'
import { TopicPicker } from '../components/TopicPicker'
import { nextQuestion, loadQuestion } from '../lib/session'
import { useStore } from '../lib/store'
import { skillById, areaById, SKILLS, COURSES } from '../data/syllabus'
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
  const [cmdMore, setCmdMore] = useState(false)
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

  const qIndex = (scores.length % SESSION) + 1
  const progressPct = ((scores.length % SESSION) / SESSION) * 100

  if (summary) {
    const slice = scores.slice(-SESSION)
    const avg = slice.reduce((a, b) => a + b.score, 0) / SESSION
    const correct = slice.filter((s) => s.score >= 0.999).length
    const bySkill = new Map<string, number[]>()
    slice.forEach((s) => bySkill.set(s.skill, [...(bySkill.get(s.skill) ?? []), s.score]))
    const weakest = [...bySkill.entries()].sort(
      (a, b) => a[1].reduce((x, y) => x + y, 0) / a[1].length - b[1].reduce((x, y) => x + y, 0) / b[1].length,
    )[0]
    return (
      <div className="page narrow practice-summary">
        <div className="session-done">
          <Icon name="spark" size={28} />
          <h2>Session complete</h2>
          <div className="session-score" style={{ ['--pct' as string]: `${Math.round(avg * 100)}` }}>
            <span className="big-number">{Math.round(avg * 100)}%</span>
            <span className="muted small">
              {correct}/{SESSION} correct
            </span>
          </div>
          <div className="session-skills">
            {[...bySkill.entries()].map(([k, v]) => (
              <div key={k} className="session-skill">
                <span>{skillById.get(k)?.name}</span>
                <span className="muted">
                  {v.filter((x) => x >= 0.999).length}/{v.length}
                </span>
              </div>
            ))}
          </div>
          {weakest && (
            <p className="muted small session-hint">
              Next focus: <strong>{skillById.get(weakest[0])?.name ?? weakest[0]}</strong>
            </p>
          )}
          <div className="actions center">
            <button
              className="primary"
              onClick={() => {
                setSummary(false)
                if (weakest) go(`practice?skill=${weakest[0]}`)
                else load()
              }}
            >
              Drill weakest
            </button>
            <button
              onClick={() => {
                setSummary(false)
                load()
              }}
            >
              Keep going
            </button>
            <button className="ghost" onClick={() => go('home')}>
              Home
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (sheetOpen && !qidParam) {
    const selectedCount = areas.length + pickedSkills.length
    return (
      <div className="page practice-sheet">
        <header className="pagehead practice-hero">
          <p className="practice-kicker">{COURSES[course].short} · {SESSION}-question session</p>
          <h1>Practice</h1>
          <p className="muted">Pick topics for a focused drill, or let Gradient aim at your weak spots.</p>
        </header>
        <div className="practice-setup">
          <TopicPicker course={course} value={areas} onChange={setAreas} showSkills skills={pickedSkills} onSkillsChange={setPickedSkills} />
          <div className="sheet-actions">
            <button
              className="primary smart-cta"
              onClick={() => {
                setAreas([])
                setPickedSkills([])
                setSkill(undefined)
                go('practice')
                setSheetOpen(false)
                load({ skills: null })
              }}
            >
              <Icon name="spark" size={16} /> Smart mix
            </button>
            <button className="secondary" onClick={applyTopics} disabled={!selectedCount}>
              Practise selected{selectedCount ? ` · ${selectedCount}` : ''}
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
        <div className="practice-meta">
          <span className="practice-focus">{label}</span>
          <span className="muted small">
            Question {qIndex} of {SESSION}
          </span>
        </div>
        <div className="progress practice-progress" aria-hidden>
          <div style={{ width: `${progressPct}%` }} />
        </div>
      </div>
      {err && (
        <div className="practice-banner error">
          <span>{err}</span>
          <button type="button" onClick={() => load()}>
            Try again
          </button>
        </div>
      )}
      {loading && !q && (
        <div className="practice-banner muted">
          <Icon name="shuffle" size={16} /> Choosing your next question…
        </div>
      )}
      {q && (
        <div className={loading ? 'fading' : 'practice-q'}>
          <QuestionCard q={q} onDone={onDone} onNext={onNext} />
        </div>
      )}
      <div className="cmdbar">
        <button type="button" onClick={() => setSheetOpen(true)} title="Change topics">
          <Icon name="sliders" size={16} />
          <span className="tb-label">Topics</span>
        </button>
        <select
          value={diff ?? ''}
          onChange={(e) => setDiff(e.target.value ? (Number(e.target.value) as Difficulty) : undefined)}
          aria-label="Difficulty"
        >
          <option value="">Auto difficulty</option>
          <option value="1">D1 · routine</option>
          <option value="2">D2 · standard</option>
          <option value="3">D3 · Band 5–6</option>
          <option value="4">D4 · last question</option>
        </select>
        <div className="cmd-more">
          <button type="button" className={`ghost ${cmdMore ? 'on' : ''}`} onClick={() => setCmdMore((o) => !o)} aria-expanded={cmdMore}>
            More
          </button>
          {cmdMore && (
            <div className="cmd-more-menu" role="menu">
              {aiAvailable() && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={loading}
                  onClick={() => {
                    setCmdMore(false)
                    load({ preferAI: true })
                  }}
                >
                  <Icon name="spark" size={14} /> Claude question
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setCmdMore(false)
                  setSheetOpen(true)
                }}
              >
                <Icon name="sliders" size={14} /> Change topics
              </button>
            </div>
          )}
        </div>
        <button className="go" onClick={() => load()} disabled={loading} title="New question">
          <Icon name="chevron" size={20} />
        </button>
      </div>
    </div>
  )
}
