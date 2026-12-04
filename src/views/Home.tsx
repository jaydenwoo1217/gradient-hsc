import { useMemo } from 'react'
import { useStore } from '../lib/store'
import { AREAS, COURSES } from '../data/syllabus'
import { areaMastery, predict, priorities, streakDays } from '../lib/adaptive'
import { Icon } from '../components/Icon'
import { go } from '../lib/router'
import type { CourseId } from '../lib/types'

export function Bar({ v, className }: { v: number; className?: string }) {
  const hue = Math.round(v * 120)
  return (
    <div className={`bar ${className ?? ''}`}>
      <div style={{ width: `${v > 0 ? Math.max(3, v * 100) : 0}%`, background: `hsl(${hue} 70% 45%)` }} />
    </div>
  )
}

export function PredictionCard({ course }: { course: CourseId }) {
  const skills = useStore((s) => s.skills)
  const p = useMemo(() => predict(course, skills), [course, skills])
  const lowConf = p.coverage < 0.3
  return (
    <div className="card pred">
      <div className="pred-title">{COURSES[course].short} HSC exam</div>
      <div className="pred-mark">
        {lowConf ? '—' : p.mark}
        <span>/{p.outOf}</span>
      </div>
      <div className="pred-range">
        <div className="pred-track">
          <div className="pred-band" style={{ left: `${(p.lo / p.outOf) * 100}%`, width: `${((p.hi - p.lo) / p.outOf) * 100}%` }} />
          <div className="pred-dot" style={{ left: `${(p.mark / p.outOf) * 100}%` }} />
        </div>
        <div className="muted small">
          {lowConf ? `Practise more dot points to unlock a prediction (${Math.round(p.coverage * 100)}% covered)` : `Likely range ${p.lo}–${p.hi} · ${Math.round(p.coverage * 100)}% of dot points practised`}
        </div>
      </div>
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const ACTIONS = [
  { to: 'practice', icon: 'practice', title: 'Smart practice', sub: 'Picked for your weakest, highest-value topics' },
  { to: 'exam', icon: 'exam', title: 'Mock exam', sub: 'HSC format, timed, weighted like the real paper' },
  { to: 'recall', icon: 'recall', title: 'Recall formulas', sub: 'Reference sheet and beyond, spaced out' },
  { to: 'papers', icon: 'papers', title: 'Past papers', sub: 'Every HSC paper plus 4,000+ trials' },
]

export function Home() {
  const profile = useStore((s) => s.profile)
  const skills = useStore((s) => s.skills)
  const attempts = useStore((s) => s.attempts)
  const mistakes = useStore((s) => s.mistakes)
  const recall = useStore((s) => s.recall)
  const pri = useMemo(() => priorities(profile.course, skills).slice(0, 5), [profile.course, skills])
  const today = attempts.filter((a) => new Date(a.t).toDateString() === new Date().toDateString())
  const last50 = attempts.slice(-50)
  const acc = last50.length ? last50.reduce((a, b) => a + b.score, 0) / last50.length : 0
  const days = Math.ceil((new Date(profile.examDate).getTime() - Date.now()) / 86400000)
  const courses = COURSES[profile.course].includes.slice().reverse()
  const openMistakes = mistakes.filter((m) => !m.resolved).length
  const dueCards = Object.values(recall).filter((r) => r.due <= Date.now()).length
  const streak = streakDays(attempts)

  return (
    <div className="page home">
      <header className="greet">
        <h1>
          {greeting()}
          {profile.name ? `, ${profile.name}` : ''}.
        </h1>
        <p className="muted">
          {COURSES[profile.course].name}
          {days > 0 ? ` · ${days} days to the HSC` : ''}
          {streak > 1 ? ` · ${streak}-day streak` : ''}
        </p>
      </header>

      <div className="actions-grid">
        {ACTIONS.map((a) => (
          <button key={a.to} className="action" onClick={() => go(a.to)}>
            <Icon name={a.icon} size={22} />
            <span className="action-title">{a.title}</span>
            <span className="action-sub muted">{a.sub}</span>
            {a.to === 'recall' && dueCards > 0 && <span className="badge">{dueCards} due</span>}
          </button>
        ))}
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-n">{today.length}</div>
          <div className="muted small">questions today</div>
        </div>
        <div className="stat">
          <div className="stat-n">{last50.length ? `${Math.round(acc * 100)}%` : '—'}</div>
          <div className="muted small">recent accuracy</div>
        </div>
        <button className="stat link" onClick={() => go('mistakes')}>
          <div className="stat-n">{openMistakes}</div>
          <div className="muted small">mistakes to redo</div>
        </button>
        <button className="stat link" onClick={() => go('insights')}>
          <div className="stat-n">
            <Icon name="insights" size={20} />
          </div>
          <div className="muted small">what the HSC tests</div>
        </button>
      </div>

      <div className="grid2">
        <section>
          <h3>Up next for you</h3>
          <div className="card list">
            {pri.map((p) => (
              <button key={p.skill.id} className="row" onClick={() => go(`practice?skill=${p.skill.id}`)}>
                <div className="row-main">
                  <div>{p.skill.name}</div>
                  <div className="muted small">{p.reason}</div>
                </div>
                <Bar v={p.mastery} className="w80" />
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>Predicted HSC mark</h3>
          {courses.map((c) => (
            <PredictionCard key={c} course={c} />
          ))}
        </section>
      </div>

      <h3>Focus areas</h3>
      <div className="areas">
        {AREAS.filter((a) => COURSES[profile.course].includes.includes(a.course)).map((a) => (
          <button key={a.id} className="card area-chip" onClick={() => go(`map?area=${a.id}`)}>
            <div className="small muted">
              {a.course} · Year {a.year}
            </div>
            <div className="area-name">{a.name}</div>
            <Bar v={areaMastery(a.id, skills)} />
          </button>
        ))}
      </div>
    </div>
  )
}
