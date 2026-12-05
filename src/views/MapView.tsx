import { useMemo, useRef, useState } from 'react'
import { AREAS, COURSES, SKILLS } from '../data/syllabus'
import { store, useStore } from '../lib/store'
import { buildSylMap, masteryStroke } from '../lib/sylmap'
import { go, type Route } from '../lib/router'
import type { CourseId } from '../lib/types'
import { Icon } from '../components/Icon'

export function MapView({ route }: { route: Route }) {
  const profileCourse = useStore((s) => s.profile.course)
  const skills = useStore((s) => s.skills)
  const mistakes = useStore((s) => s.mistakes)
  const checkpoints = useStore((s) => s.checkpoints)
  const areaParam = route.params.get('area')
  const initialCourse = (areaParam ? AREAS.find((a) => a.id === areaParam)?.course : undefined) ?? profileCourse
  const [course, setCourse] = useState<CourseId>(initialCourse)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(areaParam ? [areaParam] : []))
  const [selected, setSelected] = useState<string | null>(areaParam ? `area:${areaParam}` : null)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  const map = useMemo(
    () => buildSylMap(course, skills, mistakes, checkpoints, expanded),
    [course, skills, mistakes, checkpoints, expanded],
  )
  const selNode = map.nodes.find((n) => n.id === selected)
  const selArea = selNode?.areaId ? AREAS.find((a) => a.id === selNode.areaId) : undefined
  const selSkills = selArea ? SKILLS.filter((s) => s.area === selArea.id) : selNode?.skillId ? SKILLS.filter((s) => s.id === selNode.skillId) : []

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const next = Math.min(2.4, Math.max(0.45, zoom * (e.deltaY < 0 ? 1.08 : 0.92)))
    setZoom(next)
  }
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('.mmap-node')) return
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    setPan({ x: drag.current.px + (e.clientX - drag.current.x), y: drag.current.py + (e.clientY - drag.current.y) })
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const toggleExpand = (areaId: string) => {
    setExpanded((prev) => {
      const n = new Set(prev)
      if (n.has(areaId)) n.delete(areaId)
      else n.add(areaId)
      return n
    })
  }

  const tickSkill = (skillId: string) => store.toggleCheckpoint(skillId)
  const tickArea = (areaId: string) => {
    const ids = SKILLS.filter((s) => s.area === areaId).map((s) => s.id)
    const allOn = ids.every((id) => checkpoints[id])
    store.setAreaCheckpoints(ids, !allOn)
  }

  const courseAreas = AREAS.filter((a) => a.course === course)
  const courseSkillIds = new Set(SKILLS.filter((s) => courseAreas.some((a) => a.id === s.area)).map((s) => s.id))
  const touched = courseAreas.filter((a) => {
    const ids = SKILLS.filter((s) => s.area === a.id).map((s) => s.id)
    return ids.some((id) => (skills[id]?.n ?? 0) > 0 || checkpoints[id])
  }).length
  const openMistakes = mistakes.filter((m) => !m.resolved && courseSkillIds.has(m.skill)).length

  return (
    <div className="page map-page">
      <header className="pagehead map-hero">
        <h1>Syllabus map</h1>
        <p className="muted">Mastery colours the nodes. Tick checkpoints as you finish them — they stay on this device.</p>
      </header>

      <div className="map-toolbar">
        <div className="seg">
          {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
            <button
              key={c}
              className={c === course ? 'on' : ''}
              onClick={() => {
                setCourse(c)
                setExpanded(new Set())
                setSelected(null)
                setPan({ x: 0, y: 0 })
                setZoom(1)
              }}
            >
              {COURSES[c].short}
            </button>
          ))}
        </div>
        <div className="map-zoom">
          <button onClick={() => setZoom((z) => Math.max(0.45, z * 0.9))} aria-label="Zoom out">
            −
          </button>
          <button
            onClick={() => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            }}
          >
            Reset
          </button>
          <button onClick={() => setZoom((z) => Math.min(2.4, z * 1.1))} aria-label="Zoom in">
            +
          </button>
          <button
            onClick={() => {
              const ids = AREAS.filter((a) => a.course === course).map((a) => a.id)
              setExpanded(new Set(ids))
            }}
          >
            Expand all
          </button>
          <button onClick={() => setExpanded(new Set())}>Collapse</button>
        </div>
      </div>

      <div className="map-layout">
        <div
          className="mmap"
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <svg className="mmap-svg" viewBox={`0 0 ${map.width} ${map.height}`} role="img" aria-label="Syllabus mind map">
            <g transform={`translate(${map.cx + pan.x}, ${map.cy + pan.y}) scale(${zoom}) translate(${-map.cx}, ${-map.cy})`}>
              {map.edges.map((e) => {
                const a = map.nodes.find((n) => n.id === e.from)!
                const b = map.nodes.find((n) => n.id === e.to)!
                return <line key={`${e.from}-${e.to}`} className="mmap-edge" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              })}
              {map.nodes.map((n) => {
                const stroke = n.kind === 'course' ? 'var(--accent)' : masteryStroke(n.mastery, n.touched)
                const fill =
                  n.kind === 'course'
                    ? 'var(--accent-soft)'
                    : n.checked
                      ? 'var(--ok-soft)'
                      : n.touched
                        ? `color-mix(in srgb, ${stroke} 22%, var(--panel))`
                        : 'var(--panel)'
                return (
                  <g
                    key={n.id}
                    className={`mmap-node kind-${n.kind} ${selected === n.id ? 'sel' : ''}`}
                    transform={`translate(${n.x}, ${n.y})`}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      setSelected(n.id)
                      if (n.kind === 'area' && n.areaId) {
                        toggleExpand(n.areaId)
                        go(`map?area=${n.areaId}`)
                      }
                    }}
                  >
                    <circle r={n.r} fill={fill} stroke={stroke} strokeWidth={n.kind === 'course' ? 3 : 2.2} />
                    {n.checked && (
                      <text className="mmap-tick" y={4} textAnchor="middle">
                        ✓
                      </text>
                    )}
                    {n.errors > 0 && (
                      <g transform={`translate(${n.r * 0.7}, ${-n.r * 0.7})`}>
                        <circle r={11} className="mmap-err" />
                        <text className="mmap-err-n" y={4} textAnchor="middle">
                          {n.errors > 9 ? '9+' : n.errors}
                        </text>
                      </g>
                    )}
                    <foreignObject x={-72} y={n.r + 2} width={144} height={44}>
                      <div className={`mmap-label ${n.kind}`} title={n.label}>
                        {n.kind === 'skill'
                          ? n.label.length > 22
                            ? `${n.label.slice(0, 20)}…`
                            : n.label
                          : n.kind === 'area' && n.label.length > 24
                            ? `${n.label.slice(0, 22)}…`
                            : n.label}
                      </div>
                    </foreignObject>
                  </g>
                )
              })}
            </g>
          </svg>
          <div className="mmap-legend">
            <span>
              <i style={{ background: 'hsl(120 62% 46%)' }} /> Strong
            </span>
            <span>
              <i style={{ background: 'hsl(60 62% 46%)' }} /> Working
            </span>
            <span>
              <i style={{ background: 'hsl(0 62% 46%)' }} /> Weak
            </span>
            <span>
              <i className="err" /> Mistakes
            </span>
          </div>
        </div>

        <aside className="map-side">
          {!selNode && (
            <div className="map-empty">
              <Icon name="map" size={28} />
              <h2>{COURSES[course].short}</h2>
              <p className="muted small">
                {touched}/{courseAreas.length} areas started
                {openMistakes > 0 ? ` · ${openMistakes} open mistakes` : ''}
              </p>
              <p className="muted small">Tap a focus area to expand its dot points.</p>
              <button className="primary" onClick={() => go('practice')}>
                Smart practice
              </button>
            </div>
          )}
          {selNode?.kind === 'course' && (
            <div className="map-detail">
              <h2>{COURSES[course].name}</h2>
              <p className="muted small">{COURSES[course].items}</p>
              <button className="primary" onClick={() => go('practice')}>
                Smart practice
              </button>
            </div>
          )}
          {selArea && (
            <div className="map-detail">
              <div className="small muted">
                {COURSES[selArea.course].short} · Year {selArea.year}
              </div>
              <h2>{selArea.name}</h2>
              <div className="map-side-actions">
                <button className="primary" onClick={() => go(`practice?skill=${selSkills.map((s) => s.id).join(',')}`)} disabled={!selSkills.length}>
                  Practise this area
                </button>
                <button onClick={() => tickArea(selArea.id)} title="Toggle all checkpoints in this area">
                  {selSkills.every((s) => checkpoints[s.id]) ? 'Untick all' : 'Tick all'}
                </button>
              </div>
              <div className="list map-skill-list">
                {selSkills.map((s) => {
                  const errs = mistakes.filter((m) => !m.resolved && m.skill === s.id).length
                  return (
                    <div key={s.id} className="map-skill-row">
                      <button
                        className={`check-tick ${checkpoints[s.id] ? 'on' : ''}`}
                        onClick={() => tickSkill(s.id)}
                        aria-label={checkpoints[s.id] ? 'Untick checkpoint' : 'Tick checkpoint'}
                      >
                        {checkpoints[s.id] ? <Icon name="check" size={14} /> : null}
                      </button>
                      <button className="row-main ghost-row" onClick={() => go(`practice?skill=${s.id}`)}>
                        <div>
                          {s.name}
                          {errs > 0 && <span className="err-badge">{errs}</span>}
                        </div>
                        <div className="muted small">{s.desc}</div>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {selNode?.kind === 'skill' && selNode.skillId && !selArea && (
            <div className="map-detail">
              <h2>{selNode.label}</h2>
              <div className="map-side-actions">
                <button className="primary" onClick={() => go(`practice?skill=${selNode.skillId}`)}>
                  Practise
                </button>
                <button onClick={() => tickSkill(selNode.skillId!)}>{checkpoints[selNode.skillId] ? 'Untick' : 'Tick done'}</button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
