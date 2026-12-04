// Every HSC, trial and assessment paper we can point to. Official NESA papers
// open from NESA; trials and past papers open in the THSC Online viewer, where
// they're hosted. Nothing is copied. Your Drive pack stays on this device.
import { useEffect, useMemo, useState } from 'react'
import nesa from '../data/nesa-papers.json'
import { COURSES } from '../data/syllabus'
import { store, useStore, type PaperLog } from '../lib/store'
import { paperItems, topicName } from '../lib/analysis'
import { Icon } from '../components/Icon'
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
        <button className="primary sm" onClick={() => save({ t: Date.now(), score: score ? Number(score) : undefined, outOf: Number(of) || outOf })}>Save</button>
        {log && <button className="ghost sm" onClick={() => save(null)}>Clear</button>}
      </span>
    )
  return (
    <button className={`logbtn ${log ? 'done' : ''}`} onClick={() => setOpen(true)} title="Log that you've done this paper">
      {log ? (log.score !== undefined ? `${log.score}/${log.outOf}` : <><Icon name="check" size={14} /> Done</>) : 'Log'}
    </button>
  )
}

export function Papers() {
  const profile = useStore((s) => s.profile)
  const packs = useStore((s) => s.packs)
  const paperLog = useStore((s) => s.paperLog)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const [tab, setTab] = useState<Tab>('official')
  const [all, setAll] = useState<Thsc[] | null>(null)
  const [q, setQ] = useState('')
  const [year, setYear] = useState('')
  const [solOnly, setSolOnly] = useState(false)
  const [limit, setLimit] = useState(60)
  const [openYear, setOpenYear] = useState<number | null>(null)

  useEffect(() => {
    if (tab === 'official' || tab === 'drive' || all) return
    import('../data/thsc-papers.json').then((m) => setAll((m.default ?? m) as unknown as Thsc[]))
  }, [tab, all])
  useEffect(() => setLimit(60), [tab, course, q, year, solOnly])

  const list = useMemo(() => {
    if (!all || tab === 'official' || tab === 'drive') return []
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return all
      .filter((p) => p.c === course && p.k === tab && (!solOnly || p.sol) && (!year || String(p.y) === year) && words.every((w) => `${p.s} ${p.t} ${p.y ?? ''}`.toLowerCase().includes(w)))
      .sort((a, b) => (b.y ?? 0) - (a.y ?? 0) || a.s.localeCompare(b.s))
  }, [all, tab, course, q, year, solOnly])
  const yearsAvail = useMemo(() => [...new Set((all ?? []).filter((p) => p.c === course && p.k === tab && p.y).map((p) => p.y!))].sort((a, b) => b - a), [all, course, tab])

  const driveItems = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return packs
      .flatMap((p) => p.items)
      .filter((it) => (it.course === course || it.course === 'ALL') && words.every((w) => `${it.title} ${it.folder ?? ''} ${it.kind}`.toLowerCase().includes(w)))
  }, [packs, course, q])

  const done = Object.keys(paperLog).length
  const scored = Object.values(paperLog).filter((l) => l.score !== undefined && l.outOf)
  const avg = scored.length ? scored.reduce((a, l) => a + l.score! / l.outOf!, 0) / scored.length : null

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Papers</h1>
        <p className="muted">
          Every NESA HSC paper with marking guidelines, plus {all ? all.length.toLocaleString() : '4,000+'} trials, past papers and assessment tasks. Log a mark to track your progress.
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

      {tab === 'official' && (
        <div className="paperlist">
          {(nesa as { c: CourseId; y: number; paper: string; mg: string; feedback: string; pack: string }[])
            .filter((p) => p.c === course)
            .map((p) => {
              const items = paperItems(course, String(p.y))
              const by = new Map<string, number>()
              for (const it of items) for (const c of it.c) by.set(c, (by.get(c) ?? 0) + it.m / it.c.length)
              const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
              return (
                <div key={p.y} className="paper card">
                  <div className="paper-main">
                    <div className="paper-year">{p.y}</div>
                    <div>
                      <div className="paper-title">{p.y} HSC {COURSES[course].name}</div>
                      <div className="links">
                        <a href={p.paper} target="_blank" rel="noreferrer">Paper <Icon name="external" size={13} /></a>
                        <a href={p.mg} target="_blank" rel="noreferrer">Marking guidelines <Icon name="external" size={13} /></a>
                        <a href={p.feedback} target="_blank" rel="noreferrer">Marker feedback <Icon name="external" size={13} /></a>
                        {items.length > 0 && (
                          <button className="linkish" onClick={() => setOpenYear(openYear === p.y ? null : p.y)}>
                            {openYear === p.y ? 'Hide topics' : 'What it examined'}
                          </button>
                        )}
                      </div>
                    </div>
                    <span className="grow" />
                    <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                  </div>
                  {openYear === p.y && (
                    <div className="examined">
                      {top.map(([c, m]) => (
                        <span key={c} className="chip">
                          {topicName(c)} <b>{Math.round(m)}</b>
                        </span>
                      ))}
                      <div className="qmap">
                        {items.map((it) => (
                          <span key={it.q} className={`qcell s${it.s}`} title={`Q${it.q} · ${it.m} mark${it.m === 1 ? '' : 's'} · ${it.c.map(topicName).join(', ')}`}>
                            {it.q}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          <p className="muted small">
            Papers © NSW Education Standards Authority, opened from nsw.gov.au. Pre-2020 papers are under Past HSC.
          </p>
        </div>
      )}

      {tab !== 'official' && (
        <div className="filters">
          <label className="search">
            <Icon name="search" />
            <input placeholder={tab === 'drive' ? 'Search your Drive files' : 'Search school or year, e.g. "James Ruse 2022"'} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {tab !== 'drive' && (
            <>
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">All years</option>
                {yearsAvail.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              <label className="check">
                <input type="checkbox" checked={solOnly} onChange={(e) => setSolOnly(e.target.checked)} /> With solutions
              </label>
            </>
          )}
        </div>
      )}

      {tab !== 'official' && tab !== 'drive' && (
        <>
          {!all ? (
            <p className="muted">Loading the catalogue…</p>
          ) : (
            <div className="card list papers-table">
              <div className="muted small listcount">{list.length.toLocaleString()} papers</div>
              {list.slice(0, limit).map((p) => {
                const id = `thsc:${p.v}:${p.t}`
                return (
                  <div key={id} className="prow">
                    <a className="prow-main" href={thscUrl(p)} target="_blank" rel="noreferrer">
                      <span className="prow-year">{p.y ?? '—'}</span>
                      <span className="prow-title">{tab === 'hsc' ? p.t : p.s}</span>
                      {p.sol && <span className="tag ok">solutions</span>}
                      <Icon name="external" size={14} className="muted" />
                    </a>
                    <LogButton id={id} outOf={COURSES[course].examMarks} />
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
          <p className="muted small">Hosted by THSC Online; opens in their viewer. Gradient doesn't copy or store these papers.</p>
        </>
      )}

      {tab === 'drive' && (
        <div className="card list papers-table">
          <div className="muted small listcount">
            {driveItems.length} files from {packs.map((p) => p.name).join(', ')}. Private to this device.
          </div>
          {driveItems.map((it) => (
            <div key={it.id} className="prow">
              <a className="prow-main" href={it.url} target="_blank" rel="noreferrer">
                <span className={`tag kind-${it.kind}`}>{it.kind}</span>
                <span className="prow-title">
                  {it.title}
                  {it.folder && <span className="muted small"> · {it.folder}</span>}
                </span>
                <Icon name="external" size={14} className="muted" />
              </a>
              <LogButton id={`drive:${it.id}`} outOf={COURSES[course].examMarks} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
