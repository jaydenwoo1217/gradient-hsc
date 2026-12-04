import { useMemo, useState } from 'react'
import { AREAS, COURSES, SKILLS } from '../data/syllabus'
import syllabus from '../data/syllabus-2024.json'
import { areaMastery, getState, mastery } from '../lib/adaptive'
import { hasGenerator } from '../gen'
import { useStore } from '../lib/store'
import { go, type Route } from '../lib/router'
import type { CourseId } from '../lib/types'
import { Bar } from './Home'

type SylFA = { year: number; name: string; outcomes: string[]; groups: { name: string; points: string[] }[] }
const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, '').trim()
const SYL = new Map<string, SylFA>()
for (const c of syllabus.courses as { id: string; focusAreas: SylFA[] }[]) for (const fa of c.focusAreas) SYL.set(`${c.id}|${norm(fa.name)}`, fa)

export function MapView({ route }: { route: Route }) {
  const profileCourse = useStore((s) => s.profile.course)
  const skills = useStore((s) => s.skills)
  const areaParam = route.params.get('area')
  const initialCourse = (areaParam ? AREAS.find((a) => a.id === areaParam)?.course : undefined) ?? profileCourse
  const [course, setCourse] = useState<CourseId>(initialCourse)
  const [showPoints, setShowPoints] = useState(false)
  const areas = AREAS.filter((a) => a.course === course)
  const sel = areaParam ? AREAS.find((a) => a.id === areaParam) : undefined
  const syl = sel ? SYL.get(`${sel.course}|${norm(sel.name)}`) : undefined
  const areaSkills = useMemo(() => (sel ? SKILLS.filter((s) => s.area === sel.id) : []), [sel])

  return (
    <div className="page">
      <h1>Syllabus map</h1>
      <p className="muted">Every focus area of the 2024 NSW syllabuses (first HSC exam 2027). Colour shows your mastery. Tap a focus area to see its dot points and practise them.</p>
      <div className="tabs">
        {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
          <button key={c} className={c === course ? 'on' : ''} onClick={() => setCourse(c)}>
            {COURSES[c].short}
          </button>
        ))}
      </div>
      {[11, 12].map((y) => {
        const list = areas.filter((a) => a.year === y)
        if (!list.length) return null
        return (
          <div key={y}>
            <h3>Year {y}</h3>
            <div className="areas">
              {list.map((a) => {
                const m = areaMastery(a.id, skills)
                const touched = SKILLS.some((s) => s.area === a.id && skills[s.id]?.n)
                return (
                  <button key={a.id} className={`card area-chip ${sel?.id === a.id ? 'sel' : ''}`} style={touched ? { borderColor: `hsl(${Math.round(m * 120)} 60% 50%)` } : undefined} onClick={() => go(`map?area=${a.id}`)}>
                    <div className="area-name">{a.name}</div>
                    <Bar v={touched ? m : 0} />
                    <div className="small muted">{touched ? `${Math.round(m * 100)}% mastery` : 'Not started'}</div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      {sel && (
        <div className="card area-detail" id="detail">
          <div className="row static">
            <div>
              <div className="small muted">
                {COURSES[sel.course].short} · Year {sel.year}
              </div>
              <h2>{sel.name}</h2>
            </div>
            <button className="primary" onClick={() => go(`practice?skill=${areaSkills.map((s) => s.id).join(',')}`)} disabled={!areaSkills.length}>
              Practise this area
            </button>
          </div>
          <div className="list">
            {areaSkills.map((s) => {
              const st = getState(s.id, skills)
              return (
                <button key={s.id} className="row" onClick={() => go(`practice?skill=${s.id}`)}>
                  <div className="row-main">
                    <div>
                      {s.name} {!hasGenerator(s.id) && <span className="tag" title="Questions for this dot point come from Claude or your imported papers">AI</span>}
                    </div>
                    <div className="muted small">{s.desc}</div>
                  </div>
                  <div className="right">
                    <Bar v={st.n ? mastery(st) : 0} className="w80" />
                    <div className="small muted">{st.n ? `${st.correct}/${st.n} correct` : 'new'}</div>
                  </div>
                </button>
              )
            })}
          </div>
          {syl && (
            <div className="dotpoints">
              <button className="ghost" onClick={() => setShowPoints((x) => !x)}>
                {showPoints ? '▾' : '▸'} Syllabus content ({syl.groups.reduce((a, g) => a + g.points.length, 0)} dot points, paraphrased)
              </button>
              {showPoints &&
                syl.groups.map((g) => (
                  <div key={g.name}>
                    <h4>{g.name}</h4>
                    <ul>
                      {g.points.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
