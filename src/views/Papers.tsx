// Past papers with Proed-style topic search and a split Exam/Solutions/Writing workspace.
// Official NESA papers open from NESA; THSC stays external/protected; Drive packs stay on-device.
import { useEffect, useMemo, useState } from 'react'
import nesa from '../data/nesa-papers.json'
import { AREAS, COURSES } from '../data/syllabus'
import { store, useStore, type PaperLog, type PackItem } from '../lib/store'
import { paperItems, topicName } from '../lib/analysis'
import analysis from '../data/hsc-analysis.json'
import { Icon } from '../components/Icon'
import { TopicPicker } from '../components/TopicPicker'
import { PaperWorkspace, type WorkspaceDoc } from '../components/PaperWorkspace'
import type { CourseId } from '../lib/types'

type Thsc = { c: CourseId; k: 'hsc' | 'trial' | 'task'; t: string; v: string; y: number | null; s: string; sol: boolean }
type Tab = 'official' | 'hsc' | 'trial' | 'task' | 'drive'
const TABS: { id: Tab; label: string }[] = [
  { id: 'official', label: 'Official HSC' },
  { id: 'trial', label: 'Trials' },
  { id: 'hsc', label: 'Past HSC' },
  { id: 'task', label: 'Assessment tasks' },
  { id: 'drive', label: 'My Drive' },
]
const TASKS = ['', '1', '2', '3', '4', 'Yearly', 'Preliminary', 'Trial', 'Half Yearly']

export function thscUrl(p: Thsc): string {
  const title = p.t
    .trim()
    .replace(/\(Adv\.\)/g, '__ADV__')
    .replace(/\(Std\.\)/g, '__STD__')
    .replace(/[^A-Za-z0-9._\- ]/g, '')
    .replace(/__ADV__/g, '(Adv.)')
    .replace(/__STD__/g, '(Std.)')
  return new URL(`/s/v/${String(p.v).replace(/[^A-Za-z0-9]/g, '')}/${title}`, 'https://thsconline.github.io').href
}

function LogButton({ id, outOf }: { id: string; outOf: number }) {
  const log = useStore((s) => s.paperLog[id])
  const [open, setOpen] = useState(false)
  const [score, setScore] = useState(log?.score?.toString() ?? '')
  const [of, setOf] = useState((log?.outOf ?? outOf).toString())
  const save = (l: PaperLog | null) => {
    store.update((s) => {
      const next = { ...s.paperLog }
      if (l) next[id] = l
      else delete next[id]
      return { paperLog: next }
    })
    setOpen(false)
  }
  if (open)
    return (
      <span className="logform" onClick={(e) => e.stopPropagation()}>
        <input inputMode="decimal" placeholder="mark" value={score} onChange={(e) => setScore(e.target.value)} autoFocus />
        <span className="muted">/</span>
        <input inputMode="decimal" value={of} onChange={(e) => setOf(e.target.value)} />
        <button className="primary sm" onClick={() => save({ t: Date.now(), score: score ? Number(score) : undefined, outOf: Number(of) || outOf })}>
          Save
        </button>
        {log && (
          <button className="ghost sm" onClick={() => save(null)}>
            Clear
          </button>
        )}
      </span>
    )
  return (
    <button className={`logbtn ${log ? 'done' : ''}`} onClick={() => setOpen(true)} title="Log that you've done this paper">
      {log ? (
        log.score !== undefined ? (
          `${log.score}/${log.outOf}`
        ) : (
          <>
            <Icon name="check" size={14} /> Done
          </>
        )
      ) : (
        'Log'
      )}
    </button>
  )
}

const AREA_OF = (analysis as { area: Record<string, string> }).area

function topicsForYear(course: CourseId, year: number | string): { areaId: string; name: string; marks: number }[] {
  const items = paperItems(course, String(year))
  if (!items.length) return []
  const by = new Map<string, number>()
  for (const it of items) for (const c of it.c) {
    by.set(c, (by.get(c) ?? 0) + it.m / it.c.length)
  }
  return [...by.entries()]
    .map(([code, marks]) => ({
      areaId: AREA_OF[code] || AREAS.find((a) => a.name.toLowerCase().includes(topicName(code).toLowerCase().slice(0, 10)))?.id || code,
      name: topicName(code),
      marks,
    }))
    .sort((a, b) => b.marks - a.marks)
}

function splitTopics(all: { areaId: string; name: string }[], selected: string[]) {
  const sel = new Set(selected)
  const selectedTopics = all.filter((t) => sel.has(t.areaId) || selected.some((id) => t.name.toLowerCase().includes((AREAS.find((a) => a.id === id)?.name ?? '').toLowerCase().slice(0, 8))))
  const other = all.filter((t) => !selectedTopics.includes(t))
  return { selectedTopics, other }
}

export function Papers() {
  const profile = useStore((s) => s.profile)
  const packs = useStore((s) => s.packs)
  const paperLog = useStore((s) => s.paperLog)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const [tab, setTab] = useState<Tab>('official')
  const [all, setAll] = useState<Thsc[] | null>(null)
  const [q, setQ] = useState('')
  const [school, setSchool] = useState('')
  const [task, setTask] = useState('')
  const [year, setYear] = useState('')
  const [solOnly, setSolOnly] = useState(false)
  const [topics, setTopics] = useState<string[]>([])
  const [searched, setSearched] = useState(false)
  const [limit, setLimit] = useState(60)
  const [openYear, setOpenYear] = useState<number | null>(null)
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null)

  useEffect(() => {
    if (tab === 'official' || tab === 'drive' || all) return
    import('../data/thsc-papers.json').then((m) => setAll((m.default ?? m) as unknown as Thsc[]))
  }, [tab, all])
  useEffect(() => setLimit(60), [tab, course, q, year, solOnly, topics, school, task, searched])

  const areaName = (id: string) => AREAS.find((a) => a.id === id)?.name ?? id

  const list = useMemo(() => {
    if (!all || tab === 'official' || tab === 'drive') return []
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const schoolQ = school.toLowerCase().trim()
    const taskQ = task.toLowerCase().trim()
    return all
      .filter((p) => {
        if (p.c !== course || p.k !== tab) return false
        if (solOnly && !p.sol) return false
        if (year && String(p.y) !== year) return false
        if (schoolQ && !`${p.s} ${p.t}`.toLowerCase().includes(schoolQ)) return false
        if (taskQ && !`${p.t} ${p.k}`.toLowerCase().includes(taskQ)) return false
        if (!words.every((w) => `${p.s} ${p.t} ${p.y ?? ''}`.toLowerCase().includes(w))) return false
        if (searched && topics.length) {
          // Soft filter: prefer titles/schools that mention a selected topic keyword; keep if no keyword match data
          const hay = `${p.t} ${p.s}`.toLowerCase()
          const hit = topics.some((id) => {
            const n = areaName(id).toLowerCase()
            const key = n.split(/\s+/).slice(0, 2).join(' ')
            return key.length > 3 && hay.includes(key.slice(0, 8))
          })
          // Don't hide everything — rank later; only hard-filter when a clear hit exists in the catalogue for this query
          return hit || topics.length > 0 // keep list, annotate cards
        }
        return true
      })
      .sort((a, b) => (b.y ?? 0) - (a.y ?? 0) || a.s.localeCompare(b.s))
  }, [all, tab, course, q, year, solOnly, school, task, topics, searched])

  const yearsAvail = useMemo(() => [...new Set((all ?? []).filter((p) => p.c === course && p.k === tab && p.y).map((p) => p.y!))].sort((a, b) => b - a), [all, course, tab])

  const driveItems = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return packs
      .flatMap((p) => p.items)
      .filter((it) => (it.course === course || it.course === 'ALL') && words.every((w) => `${it.title} ${it.folder ?? ''} ${it.kind}`.toLowerCase().includes(w)))
  }, [packs, course, q])

  const official = useMemo(() => {
    const rows = (nesa as { c: CourseId; y: number; paper: string; mg: string; feedback: string; pack: string }[]).filter((p) => p.c === course)
    if (!searched || !topics.length) return rows
    return rows
      .map((p) => {
        const examined = topicsForYear(course, p.y)
        const { selectedTopics } = splitTopics(
          examined.map((t) => ({ areaId: t.areaId, name: t.name })),
          topics,
        )
        const score = selectedTopics.reduce((a, t) => a + (examined.find((x) => x.name === t.name)?.marks ?? 0), 0)
        return { p, score, examined }
      })
      .filter((x) => x.score > 0 || !topics.length)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p)
  }, [course, topics, searched])

  const done = Object.keys(paperLog).length
  const scored = Object.values(paperLog).filter((l) => l.score !== undefined && l.outOf)
  const avg = scored.length ? scored.reduce((a, l) => a + l.score! / l.outOf!, 0) / scored.length : null

  const openThsc = (p: Thsc) => {
    setWorkspace({
      title: `${p.y ?? ''} ${p.s} ${p.t}`.trim(),
      examUrl: thscUrl(p),
      examExternal: true,
      note: 'THSC hosts this paper. Gradient opens their viewer and gives you lined writing paper beside it — nothing is copied.',
    })
  }
  const openNesa = (p: { y: number; paper: string; mg: string }) => {
    setWorkspace({
      title: `${p.y} HSC ${COURSES[course].name}`,
      examUrl: p.paper,
      examExternal: true,
      solutionsUrl: p.mg,
      note: 'NESA paper and marking guidelines open from nsw.gov.au. Use Writing paper for your working.',
    })
  }
  const openDrive = (it: PackItem, siblings: PackItem[]) => {
    const sol = siblings.find((s) => s.id !== it.id && /sol/i.test(s.kind + s.title) && (s.folder === it.folder || !it.folder))
    setWorkspace({
      title: it.title,
      examUrl: it.url,
      examExternal: true,
      solutionsUrl: sol?.url,
      note: 'From your private Drive pack on this device.',
    })
  }

  if (workspace) return <PaperWorkspace doc={workspace} onClose={() => setWorkspace(null)} />

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Papers</h1>
        <p className="muted">
          Tick topics, set school/task filters, then search — like Proed. Open a paper into a split Exam / Solutions / Writing paper workspace.
          {done > 0 && ` You've done ${done}${avg !== null ? `, averaging ${Math.round(avg * 100)}%` : ''}.`}
        </p>
      </header>

      <div className="seg">
        {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
          <button key={c} className={course === c ? 'on' : ''} onClick={() => setCourse(c)}>
            {COURSES[c].short}
          </button>
        ))}
      </div>
      <div className="tabs">
        {TABS.filter((t) => t.id !== 'drive' || packs.length).map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="card paper-search">
        <TopicPicker course={course} value={topics} onChange={setTopics} />
        <div className="paper-meta">
          <label>
            Task
            <select value={task} onChange={(e) => setTask(e.target.value)}>
              <option value="">Any</option>
              {TASKS.filter(Boolean).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            School
            <input placeholder="e.g. North Sydney Boys" value={school} onChange={(e) => setSchool(e.target.value)} />
          </label>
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
          {tab !== 'official' && tab !== 'drive' && (
            <label>
              Year
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">All years</option>
                {yearsAvail.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
          )}
          {tab !== 'official' && tab !== 'drive' && (
            <label className="check">
              <input type="checkbox" checked={solOnly} onChange={(e) => setSolOnly(e.target.checked)} /> With solutions
            </label>
          )}
        </div>
        <div className="filters">
          <label className="search">
            <Icon name="search" />
            <input placeholder={tab === 'drive' ? 'Search your Drive files' : 'Extra keywords…'} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <button
            className="primary search-cta"
            onClick={() => setSearched(true)}
          >
            Search
          </button>
          <button
            className="ghost"
            onClick={() => {
              setTopics([])
              setSchool('')
              setTask('')
              setYear('')
              setQ('')
              setSolOnly(false)
              setSearched(false)
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {tab === 'official' && (
        <div className="paper-results">
          {official.map((p) => {
            const examined = topicsForYear(course, p.y).map((t) => ({ areaId: t.areaId, name: t.name, marks: t.marks }))
            const { selectedTopics, other } = splitTopics(
              examined.map((t) => ({ areaId: t.areaId, name: t.name })),
              topics,
            )
            return (
              <div key={p.y} className="paper-card card">
                <div className="paper-card-top">
                  <div className="paper-year">{p.y}</div>
                  <div>
                    <div className="paper-title">
                      {p.y} HSC {COURSES[course].name}
                    </div>
                    <div className="links">
                      <a href={p.paper} target="_blank" rel="noreferrer">
                        Paper <Icon name="external" size={13} />
                      </a>
                      <a href={p.mg} target="_blank" rel="noreferrer">
                        Marking guidelines <Icon name="external" size={13} />
                      </a>
                      <button className="linkish" onClick={() => setOpenYear(openYear === p.y ? null : p.y)}>
                        {openYear === p.y ? 'Hide map' : 'What it examined'}
                      </button>
                    </div>
                  </div>
                  <span className="grow" />
                  <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                </div>
                {(searched && topics.length > 0) || openYear === p.y ? (
                  <div className="topic-split">
                    <div>
                      <div className="topic-split-h">Selected topics</div>
                      {selectedTopics.length ? selectedTopics.map((t) => <span key={t.areaId + t.name} className="chip sel">{t.name}</span>) : <span className="muted small">—</span>}
                    </div>
                    <div>
                      <div className="topic-split-h">Other topics</div>
                      {other.slice(0, 8).map((t) => (
                        <span key={t.areaId + t.name} className="chip">
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                <button className="primary start-btn" onClick={() => openNesa(p)}>
                  Start
                </button>
              </div>
            )
          })}
          <p className="muted small">Papers © NSW Education Standards Authority, opened from nsw.gov.au.</p>
        </div>
      )}

      {tab !== 'official' && tab !== 'drive' && (
        <>
          {!all ? (
            <p className="muted">Loading the catalogue…</p>
          ) : (
            <div className="paper-results">
              <div className="muted small listcount">{list.length.toLocaleString()} papers</div>
              {list.slice(0, limit).map((p) => {
                const id = `thsc:${p.v}:${p.t}`
                const examined = p.y ? topicsForYear(course, p.y) : []
                const { selectedTopics, other } = splitTopics(
                  examined.map((t) => ({ areaId: t.areaId, name: t.name })),
                  topics,
                )
                return (
                  <div key={id} className="paper-card card">
                    <div className="paper-card-top">
                      <div className="paper-year">{p.y ?? '—'}</div>
                      <div>
                        <div className="paper-title">{tab === 'hsc' ? p.t : p.s}</div>
                        <div className="muted small">
                          {tab !== 'hsc' && p.t} {p.sol && <span className="tag ok">solutions</span>}
                        </div>
                      </div>
                      <span className="grow" />
                      <LogButton id={id} outOf={COURSES[course].examMarks} />
                    </div>
                    {searched && topics.length > 0 && (
                      <div className="topic-split">
                        <div>
                          <div className="topic-split-h">Selected topics</div>
                          {selectedTopics.length ? selectedTopics.map((t) => <span key={t.name} className="chip sel">{t.name}</span>) : <span className="muted small">Not tagged in catalogue</span>}
                        </div>
                        <div>
                          <div className="topic-split-h">Other topics</div>
                          {other.length ? other.slice(0, 6).map((t) => <span key={t.name} className="chip">{t.name}</span>) : <span className="muted small">—</span>}
                        </div>
                      </div>
                    )}
                    <button className="primary start-btn" onClick={() => openThsc(p)}>
                      Start
                    </button>
                  </div>
                )
              })}
              {list.length > limit && (
                <button className="ghost more" onClick={() => setLimit((l) => l + 120)}>
                  Show more ({(list.length - limit).toLocaleString()} left)
                </button>
              )}
            </div>
          )}
          <p className="muted small">Hosted by THSC Online; opens in their viewer. Gradient doesn&apos;t copy or store these papers.</p>
        </>
      )}

      {tab === 'drive' && (
        <div className="paper-results">
          <div className="muted small listcount">
            {driveItems.length} files from {packs.map((p) => p.name).join(', ') || 'your packs'}. Private to this device.
          </div>
          {driveItems.map((it) => (
            <div key={it.id} className="paper-card card">
              <div className="paper-card-top">
                <span className={`tag kind-${it.kind}`}>{it.kind}</span>
                <div className="paper-title">
                  {it.title}
                  {it.folder && <span className="muted small"> · {it.folder}</span>}
                </div>
                <span className="grow" />
                <LogButton id={`drive:${it.id}`} outOf={COURSES[course].examMarks} />
              </div>
              <button className="primary start-btn" onClick={() => openDrive(it, driveItems)}>
                Start
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
