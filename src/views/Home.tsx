import { useMemo } from 'react'
import { useStore } from '../lib/store'
import { AREAS, COURSES } from '../data/syllabus'
import { areaMastery, predict, priorities, streakDays } from '../lib/adaptive'
import { aiAvailable } from '../lib/ai'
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

export function Home() {
  const profile = useStore((s) => s.profile)
  const skills = useStore((s) => s.skills)
  const attempts = useStore((s) => s.attempts)
  const mistakes = useStore((s) => s.mistakes)
  const pri = useMemo(() => priorities(profile.course, skills).slice(0, 6), [profile.course, skills])
  const today = attempts.filter((a) => new Date(a.t).toDateString() === new Date().toDateString())
  const last50 = attempts.slice(-50)
  const acc = last50.length ? last50.reduce((a, b) => a + b.score, 0) / last50.length : 0
  const days = Math.ceil((new Date(profile.examDate).getTime() - Date.now()) / 86400000)
  const courses = COURSES[profile.course].includes.slice().reverse()
  const openMistakes = mistakes.filter((m) => !m.resolved).length

  return (
    <div className="page">
      <header className="hello">
        <div>
          <h1>{profile.name ? `Hi ${profile.name}` : 'Welcome'} 👋</h1>
          <p className="muted">
            {COURSES[profile.course].name} · {days > 0 ? `${days} days until your HSC exam` : 'Exam date passed: update it in Settings'}
          </p>
        </div>
      </header>

      <div className="hero card">
        <div>
          <h2>Smart practice</h2>
          <p className="muted">Questions picked for you, targeting the dot points that will lift your mark most, at the difficulty where you learn fastest.</p>
        </div>
        <button className="primary big" onClick={() => go('practice')}>
          Start →
        </button>
      </div>

      <div className="stats">
        <div className="card stat">
          <div className="stat-n">{streakDays(attempts)}🔥</div>
          <div className="muted small">day streak</div>
        </div>
        <div className="card stat">
          <div className="stat-n">{today.length}</div>
          <div className="muted small">questions today</div>
        </div>
        <div className="card stat">
          <div className="stat-n">{last50.length ? `${Math.round(acc * 100)}%` : '—'}</div>
          <div className="muted small">recent accuracy</div>
        </div>
        <button className="card stat link" onClick={() => go('mistakes')}>
          <div className="stat-n">{openMistakes}</div>
          <div className="muted small">mistakes to redo</div>
        </button>
      </div>

      <div className="grid2">
        <section>
          <h3>Your priorities</h3>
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
          <h3>Predicted HSC exam marks</h3>
          {courses.map((c) => (
            <PredictionCard key={c} course={c} />
          ))}
          {!aiAvailable() && (
            <div className="card tip">
              <strong>Unlock AI features</strong>
              <p className="muted small">Add a Claude API key in Settings to get handwriting marking, a step-by-step tutor, unlimited AI-written HSC-style questions and paper importing.</p>
              <button onClick={() => go('settings')}>Open Settings</button>
            </div>
          )}
        </section>
      </div>

      <h3>Focus areas</h3>
      <div className="areas">
        {AREAS.filter((a) => COURSES[profile.course].includes.includes(a.course)).map((a) => (
          <button key={a.id} className="card area-chip" onClick={() => go(`map?area=${a.id}`)}>
            <div className="small muted">
              {a.course} · Y{a.year}
            </div>
            <div className="area-name">{a.name}</div>
            <Bar v={areaMastery(a.id, skills)} />
          </button>
        ))}
      </div>
    </div>
  )
}
