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
    <div className="pred-inline">
      <div className="pred-title">{COURSES[course].short}</div>
      <div className="pred-mark">
        {lowConf ? '—' : p.mark}
        <span>/{p.outOf}</span>
      </div>
      <div className="muted small">{lowConf ? `${Math.round(p.coverage * 100)}% covered` : `likely ${p.lo}–${p.hi}`}</div>
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function Home() {
  const profile = useStore((s) => s.profile)
  const skills = useStore((s) => s.skills)
  const attempts = useStore((s) => s.attempts)
  const mistakes = useStore((s) => s.mistakes)
  const recall = useStore((s) => s.recall)
  const pri = useMemo(() => priorities(profile.course, skills).slice(0, 4), [profile.course, skills])
  const today = attempts.filter((a) => new Date(a.t).toDateString() === new Date().toDateString())
  const last50 = attempts.slice(-50)
  const acc = last50.length ? last50.reduce((a, b) => a + b.score, 0) / last50.length : 0
  const days = Math.ceil((new Date(profile.examDate).getTime() - Date.now()) / 86400000)
  const courses = COURSES[profile.course].includes.slice().reverse()
  const openMistakes = mistakes.filter((m) => !m.resolved).length
  const dueCards = Object.values(recall).filter((r) => r.due <= Date.now()).length
  const streak = streakDays(attempts)
  const top = pri[0]

  return (
    <div className="page home">
      {/* First viewport: brand + greeting + lede + one CTA only (Leibniz audit P0) */}
      <header className="home-hero">
        <div className="brand-mark" aria-hidden>
          ∇
        </div>
        <p className="brand-name">Gradient</p>
        <h1>
          {greeting()}
          {profile.name ? `, ${profile.name}` : ''}
        </h1>
        <p className="lede">
          {COURSES[profile.course].name}
          {days > 0 ? ` · ${days} days to the HSC` : ''}
          {streak > 1 ? ` · ${streak}-day streak` : ''}
        </p>
        <div className="home-cta">
          <button
            type="button"
            className="primary home-primary"
            onClick={() => (top ? go(`practice?skill=${top.skill.id}`) : go('practice'))}
          >
            <Icon name="practice" size={18} />
            {top ? `Practise ${top.skill.name}` : 'Start smart practice'}
          </button>
        </div>
      </header>

      <div className="home-below">
        <section className="home-pulse" aria-label="Today at a glance">
          <div className="pulse-stats">
            <div>
              <strong>{today.length}</strong>
              <span className="muted small">today</span>
            </div>
            <div>
              <strong>{last50.length ? `${Math.round(acc * 100)}%` : '—'}</strong>
              <span className="muted small">accuracy</span>
            </div>
            <button type="button" onClick={() => go('mistakes')}>
              <strong>{openMistakes}</strong>
              <span className="muted small">mistakes</span>
            </button>
          </div>
          <div className="pred-row">
            {courses.map((c) => (
              <PredictionCard key={c} course={c} />
            ))}
          </div>
        </section>

        <section className="home-next">
          <div className="section-head">
            <h2>Up next</h2>
            <button type="button" className="ghost sm" onClick={() => go('practice')}>
              Smart mix
            </button>
          </div>
          {pri.length ? (
            <ul className="next-list">
              {pri.map((p) => (
                <li key={p.skill.id}>
                  <button type="button" className="next-row" onClick={() => go(`practice?skill=${p.skill.id}`)}>
                    <div>
                      <div className="next-title">{p.skill.name}</div>
                      <div className="muted small">{p.reason}</div>
                    </div>
                    <Bar v={p.mastery} className="w80" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Answer a few questions and we’ll rank what to practise next.</p>
          )}
          <div className="muted small home-quiet-link">
            {dueCards > 0 && (
              <>
                <button type="button" className="linkish" onClick={() => go('recall')}>
                  {dueCards} recall card{dueCards === 1 ? '' : 's'} due
                </button>
                <span aria-hidden>·</span>
              </>
            )}
            <button type="button" className="linkish" onClick={() => go('papers')}>
              Papers
            </button>
            <span aria-hidden>·</span>
            <button type="button" className="linkish" onClick={() => go('errors')}>
              Error log
            </button>
            <span aria-hidden>·</span>
            <button type="button" className="linkish" onClick={() => go('summer')}>
              Summer plan
            </button>
          </div>
        </section>

        <section className="home-focus">
          <div className="section-head">
            <h2>Focus areas</h2>
            <button type="button" className="ghost sm" onClick={() => go('map')}>
              Full syllabus
            </button>
          </div>
          <div className="focus-rail">
            {AREAS.filter((a) => a.course === profile.course)
              .slice(0, 8)
              .map((a) => (
                <button key={a.id} type="button" className="focus-item" onClick={() => go(`map?area=${a.id}`)}>
                  <span className="muted small">Year {a.year}</span>
                  <span className="focus-name">{a.name}</span>
                  <Bar v={areaMastery(a.id, skills)} />
                </button>
              ))}
          </div>
        </section>
      </div>
    </div>
  )
}
