// Syllabus analysis: where the marks have gone in every HSC paper since 2020,
// and which topics are worth the most to *you* right now.
import { useMemo, useState } from 'react'
import { COURSES, SKILLS, areaById } from '../data/syllabus'
import { analysisSource, topics, years, yearTotal } from '../lib/analysis'
import { areaMastery } from '../lib/adaptive'
import { hasGenerator } from '../gen'
import { go } from '../lib/router'
import { useStore } from '../lib/store'
import { Icon } from '../components/Icon'
import type { CourseId } from '../lib/types'

export function Insights() {
  const profile = useStore((s) => s.profile)
  const skills = useStore((s) => s.skills)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const ts = useMemo(() => topics(course), [course])
  const ys = years(course)
  const marks = COURSES[course].examMarks
  const maxShare = ts[0]?.share ?? 1
  const maxCell = Math.max(...ts.flatMap((t) => Object.values(t.byYear)), 1)

  // Expected marks you'd gain from mastering each focus area = marks it's worth × what you don't know yet
  const value = useMemo(() => {
    const byArea = new Map<string, { area: string; share: number; names: string[] }>()
    for (const t of ts) {
      if (!t.area) continue
      const v = byArea.get(t.area) ?? { area: t.area, share: 0, names: [] }
      v.share += t.share
      v.names.push(t.name)
      byArea.set(t.area, v)
    }
    return [...byArea.values()]
      .map((v) => {
        const m = areaMastery(v.area, skills)
        return { ...v, mastery: m, gain: v.share * marks * (1 - m) }
      })
      .sort((a, b) => b.gain - a.gain)
  }, [ts, skills, marks])

  const practise = (area: string) => {
    const ids = SKILLS.filter((s) => s.area === area && hasGenerator(s.id)).map((s) => s.id)
    go(ids.length ? `practice?skill=${ids.join(',')}` : `map?area=${area}`)
  }
  const mcqTotal = ts.reduce((a, t) => a + t.mcq, 0)

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Insights</h1>
        <p className="muted">How the HSC exam spends its marks, from every NESA paper 2020–2025 ({ys.length} papers, every question mapped to a syllabus topic).</p>
      </header>
      <div className="seg">
        {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
          <button key={c} className={course === c ? 'on' : ''} onClick={() => setCourse(c)}>
            {COURSES[c].short}
          </button>
        ))}
      </div>

      <div className="grid2 insights-grid">
        <section className="insights-panel">
          <h3>Worth the most to you</h3>
          <p className="muted small">Marks per paper on this topic × how much of it you haven't mastered yet.</p>
          <div className="list mistake-list">
            {value.slice(0, 6).map((v) => (
              <button key={v.area} className="mistake-row ghost-row-btn" onClick={() => practise(v.area)}>
                <div className="row-main">
                  <div>{areaById.get(v.area)?.name}</div>
                  <div className="muted small">
                    about {Math.round(v.share * marks)} marks a paper · mastery {Math.round(v.mastery * 100)}%
                  </div>
                </div>
                <span className="gain">+{v.gain.toFixed(1)}</span>
                <Icon name="chevron" className="muted" />
              </button>
            ))}
          </div>
        </section>
        <section className="insights-panel">
          <h3>Where the marks go</h3>
          <p className="muted small">Average share of the paper, 2020–2025.</p>
          <div className="shares">
            {ts.map((t) => (
              <div key={t.code} className="share-row" title={`${t.code}: ${t.total} marks over ${ys.length} papers`}>
                <span className="share-name">{t.name}</span>
                <span className="share-bar">
                  <span style={{ width: `${(t.share / maxShare) * 100}%` }} />
                </span>
                <span className="share-pct">{Math.round(t.share * 100)}%</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <h3>Marks by year</h3>
      <div className="card heat-wrap">
        <table className="heat">
          <thead>
            <tr>
              <th />
              {ys.map((y) => (
                <th key={y}>{y}</th>
              ))}
              <th>avg</th>
            </tr>
          </thead>
          <tbody>
            {ts.map((t) => (
              <tr key={t.code}>
                <th>{t.name}</th>
                {ys.map((y) => {
                  const v = t.byYear[y] ?? 0
                  return (
                    <td key={y} style={{ ['--h' as string]: v / maxCell }} title={`${y}: ${v} of ${yearTotal(course, y)} marks`}>
                      {v ? Math.round(v) : ''}
                    </td>
                  )
                })}
                <td className="avg">{(t.total / ys.length).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Section I (multiple choice)</h3>
      <div className="card">
        <div className="chips">
          {ts
            .filter((t) => t.mcq > 0)
            .sort((a, b) => b.mcq - a.mcq)
            .map((t) => (
              <span key={t.code} className="chip">
                {t.name} <b>{Math.round((t.mcq / mcqTotal) * 100)}%</b>
              </span>
            ))}
        </div>
      </div>
      <p className="muted small">
        Source: {analysisSource} The 2024 syllabuses are first examined in 2027; most topics carry over, so these weights also steer what Smart practice and mock exams give you.
      </p>
    </div>
  )
}
