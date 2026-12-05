// Past papers with Proed-style topic search, repo-hosted library, and split workspace.
// Primary PDFs live under public/library/ (private repo). Device IndexedDB is a supplement.
import { useEffect, useMemo, useState } from 'react'
import nesa from '../data/nesa-papers.json'
import { AREAS, COURSES, areaById } from '../data/syllabus'
import { store, useStore, type PaperLog, type PackItem } from '../lib/store'
import { paperItems, topicName } from '../lib/analysis'
import analysis from '../data/hsc-analysis.json'
import { priorities } from '../lib/adaptive'
import {
  addLocalFile,
  formatBytes,
  listLocalDocs,
  localLibraryBytes,
  onLocalDocsChange,
  pairLocalDocs,
  removeLocalDoc,
  type LocalDocMeta,
  type LocalKind,
} from '../lib/localdocs'
import { findHostedThsc, findLibraryPair, loadLibraryManifest, type LibraryItem } from '../lib/library'
import './papers.css'
import { Icon } from '../components/Icon'
import { TopicPicker } from '../components/TopicPicker'
import { PaperWorkspace, type WorkspaceDoc } from '../components/PaperWorkspace'
import type { CourseId } from '../lib/types'

type Thsc = { c: CourseId; k: 'hsc' | 'trial' | 'task'; t: string; v: string; y: number | null; s: string; sol: boolean }
type Tab = 'smart' | 'official' | 'hsc' | 'trial' | 'task' | 'library' | 'local' | 'drive'
const TABS: { id: Tab; label: string }[] = [
  { id: 'smart', label: 'For you' },
  { id: 'official', label: 'Official HSC' },
  { id: 'library', label: 'Library' },
  { id: 'trial', label: 'Trials' },
  { id: 'hsc', label: 'Past HSC' },
  { id: 'task', label: 'Assessment tasks' },
  { id: 'local', label: 'My uploads' },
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
      {log ? log.score !== undefined ? `${log.score}/${log.outOf}` : <><Icon name="check" size={14} /> Done</> : 'Log'}
    </button>
  )
}

const AREA_OF = (analysis as { area: Record<string, string> }).area

function topicsForYear(course: CourseId, year: number | string): { areaId: string; name: string; marks: number }[] {
  const items = paperItems(course, String(year))
  if (!items.length) return []
  const by = new Map<string, number>()
  for (const it of items) for (const c of it.c) by.set(c, (by.get(c) ?? 0) + it.m / it.c.length)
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
  const selectedTopics = all.filter(
    (t) => sel.has(t.areaId) || selected.some((id) => t.name.toLowerCase().includes((AREAS.find((a) => a.id === id)?.name ?? '').toLowerCase().slice(0, 8))),
  )
  const other = all.filter((t) => !selectedTopics.includes(t))
  return { selectedTopics, other }
}

function guessKind(name: string): LocalKind {
  if (/sol|mark|guideline|answer/i.test(name)) return 'solutions'
  if (/note|booklet|summary/i.test(name)) return 'notes'
  return 'exam'
}

export function Papers() {
  const profile = useStore((s) => s.profile)
  const packs = useStore((s) => s.packs)
  const paperLog = useStore((s) => s.paperLog)
  const skills = useStore((s) => s.skills)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const [tab, setTab] = useState<Tab>('smart')
  const [all, setAll] = useState<Thsc[] | null>(null)
  const [q, setQ] = useState('')
  const [school, setSchool] = useState('')
  const [task, setTask] = useState('')
  const [year, setYear] = useState('')
  const [solOnly, setSolOnly] = useState(false)
  const [topics, setTopics] = useState<string[]>([])
  const [searched, setSearched] = useState(false)
  const [limit, setLimit] = useState(60)
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null)
  const [localDocs, setLocalDocs] = useState<LocalDocMeta[]>([])
  const [localBytes, setLocalBytes] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [libSource, setLibSource] = useState<'all' | 'nesa' | 'thsc' | 'drive'>('all')
  const [libKind, setLibKind] = useState<'all' | 'exam' | 'solutions' | 'notes'>('all')
  const [packedOnly, setPackedOnly] = useState(false)

  useEffect(() => {
    if ((tab === 'hsc' || tab === 'trial' || tab === 'task') && !all) {
      import('../data/thsc-papers.json').then((m) => setAll((m.default ?? m) as unknown as Thsc[]))
    }
  }, [tab, all])
  useEffect(() => {
    loadLibraryManifest().then((m) => setLibrary(m.items))
  }, [])
  useEffect(() => setLimit(60), [tab, course, q, year, solOnly, topics, school, task, searched, libSource, libKind, packedOnly])
  useEffect(() => {
    const load = () => {
      listLocalDocs().then(setLocalDocs)
      localLibraryBytes().then(setLocalBytes)
    }
    load()
    return onLocalDocsChange(load)
  }, [])

  // Seed topic picker from weak areas when visiting “For you”
  useEffect(() => {
    if (tab !== 'smart' || topics.length) return
    const weakAreas = [
      ...new Set(
        priorities(course, skills)
          .filter((p) => p.mastery < 0.55)
          .slice(0, 6)
          .map((p) => p.skill.area),
      ),
    ]
    if (weakAreas.length) {
      setTopics(weakAreas)
      setSearched(true)
    }
  }, [tab, course, skills, topics.length])

  const weakPri = useMemo(() => priorities(course, skills).filter((p) => p.mastery < 0.6).slice(0, 5), [course, skills])

  const hostedThscIds = useMemo(() => new Set(library.filter((i) => i.source === 'thsc').map((i) => i.id)), [library])

  const list = useMemo(() => {
    if (!all || tab === 'official' || tab === 'drive' || tab === 'local' || tab === 'smart' || tab === 'library') return []
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const schoolQ = school.toLowerCase().trim()
    const taskQ = task.toLowerCase().trim()
    const isPacked = (p: Thsc) => {
      const id = `thsc-${p.v}-${p.t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)}`
      return hostedThscIds.has(id) || Boolean(findHostedThsc(library, p))
    }
    return all
      .filter((p) => {
        if (p.c !== course || p.k !== tab) return false
        if (solOnly && !p.sol) return false
        if (year && String(p.y) !== year) return false
        if (schoolQ && !`${p.s} ${p.t}`.toLowerCase().includes(schoolQ)) return false
        if (taskQ && !`${p.t} ${p.k}`.toLowerCase().includes(taskQ)) return false
        if (packedOnly && !isPacked(p)) return false
        return words.every((w) => `${p.s} ${p.t} ${p.y ?? ''}`.toLowerCase().includes(w))
      })
      .sort((a, b) => {
        const ah = isPacked(a) ? 1 : 0
        const bh = isPacked(b) ? 1 : 0
        if (ah !== bh) return bh - ah
        return (b.y ?? 0) - (a.y ?? 0) || a.s.localeCompare(b.s)
      })
  }, [all, tab, course, q, year, solOnly, school, task, packedOnly, library, hostedThscIds])

  const libraryYears = useMemo(
    () =>
      [...new Set(library.filter((it) => it.course === course || it.course === 'ALL').map((it) => it.year).filter(Boolean) as number[])].sort(
        (a, b) => b - a,
      ),
    [library, course],
  )

  const libraryItems = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const schoolQ = school.toLowerCase().trim()
    return library
      .filter((it) => {
        if (it.course !== course && it.course !== 'ALL') return false
        if (libSource !== 'all' && it.source !== libSource) return false
        if (libKind !== 'all' && it.kind !== libKind) return false
        if (year && String(it.year ?? '') !== year) return false
        if (schoolQ && !`${it.school ?? ''} ${it.title} ${it.folder ?? ''}`.toLowerCase().includes(schoolQ)) return false
        return words.every((w) => `${it.title} ${it.school ?? ''} ${it.folder ?? ''} ${it.kind} ${it.source}`.toLowerCase().includes(w))
      })
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title))
  }, [library, course, q, year, libSource, libKind, school])

  const hostedNesa = useMemo(() => {
    const map = new Map<string, LibraryItem>()
    for (const it of library) if (it.source === 'nesa') map.set(it.id, it)
    return map
  }, [library])

  const yearsAvail = useMemo(
    () => [...new Set((all ?? []).filter((p) => p.c === course && p.k === tab && p.y).map((p) => p.y!))].sort((a, b) => b - a),
    [all, course, tab],
  )

  const driveItems = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return packs
      .flatMap((p) => p.items)
      .filter((it) => (it.course === course || it.course === 'ALL') && words.every((w) => `${it.title} ${it.folder ?? ''} ${it.kind}`.toLowerCase().includes(w)))
  }, [packs, course, q])

  type NesaRow = { c: CourseId; y: number; paper: string; mg: string; feedback: string; pack: string }
  const scorePaper = (p: NesaRow) => {
    const examined = topicsForYear(course, p.y)
    if (!topics.length) return { score: 0, examined }
    let score = 0
    for (const t of examined) if (topics.includes(t.areaId)) score += t.marks
    // Boost if weak skills map into these areas
    for (const wp of weakPri) if (examined.some((t) => t.areaId === wp.skill.area)) score += 4 * (1 - wp.mastery)
    const done = paperLog[`nesa:${course}:${p.y}`]
    if (done) score *= 0.35
    return { score, examined }
  }

  const official = useMemo(() => {
    const rows = (nesa as NesaRow[]).filter((p) => p.c === course)
    return rows
      .map((p) => ({ p, ...scorePaper(p) }))
      .sort((a, b) => b.score - a.score || b.p.y - a.p.y)
  }, [course, topics, searched, paperLog, weakPri])

  const localFiltered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return localDocs.filter(
      (d) =>
        (d.course === course || d.course === 'ALL') &&
        (!topics.length || topics.some((t) => d.topics.includes(t))) &&
        words.every((w) => d.title.toLowerCase().includes(w)),
    )
  }, [localDocs, course, q, topics])

  const done = Object.keys(paperLog).length
  const scored = Object.values(paperLog).filter((l) => l.score !== undefined && l.outOf)
  const avg = scored.length ? scored.reduce((a, l) => a + l.score! / l.outOf!, 0) / scored.length : null

  const openLibrary = (it: LibraryItem) => {
    const pair = findLibraryPair(library, it)
    const titleLooksSol = /sol|mark|guideline|answer/i.test(`${it.kind} ${it.title}`)
    const exam = titleLooksSol && pair ? pair : it
    const solCandidate =
      titleLooksSol && pair
        ? it
        : pair && /sol|mark|guideline|answer/i.test(`${pair.kind} ${pair.title}`)
          ? pair
          : undefined
    // Combined "w. sol" PDFs are one file — don't open the same PDF in both panes
    const sol = solCandidate && solCandidate.path !== exam.path ? solCandidate : undefined
    const combined = titleLooksSol && !sol
    setWorkspace({
      title: exam.title,
      examUrl: exam.path,
      solutionsUrl: sol?.path,
      examExternal: false,
      solutionsExternal: false,
      course,
      note: combined
        ? `Served from the Gradient library (${it.source}). Solutions are in the same PDF — scroll within Exam.`
        : `Served from the Gradient library (${it.source}).`,
    })
  }

  const openThsc = (p: Thsc) => {
    const hosted = findHostedThsc(library, p)
    if (hosted) {
      openLibrary(hosted)
      return
    }
    setWorkspace({
      title: `${p.y ?? ''} ${p.s} ${p.t}`.trim(),
      examUrl: thscUrl(p),
      examExternal: true,
      note: 'Not yet packed in the repo library — opens THSC’s viewer with lined writing paper beside it.',
    })
  }

  const openNesa = (p: NesaRow) => {
    const examined = topicsForYear(course, p.y)
    const libExam = hostedNesa.get(`nesa-${course}-${p.y}-exam`)
    const libSol = hostedNesa.get(`nesa-${course}-${p.y}-solutions`)
    const cachedExam = localDocs.find((d) => d.sourceUrl === p.paper)
    const cachedSol = localDocs.find((d) => d.sourceUrl === p.mg)
    if (libExam) {
      setWorkspace({
        title: `${p.y} HSC ${COURSES[course].name}`,
        examUrl: libExam.path,
        solutionsUrl: libSol?.path,
        examExternal: false,
        solutionsExternal: false,
        course,
        topics: examined.map((t) => t.name),
        note: 'Official NESA paper from the Gradient library.',
      })
      return
    }
    setWorkspace({
      title: `${p.y} HSC ${COURSES[course].name}`,
      examUrl: p.paper,
      solutionsUrl: p.mg,
      examLocalId: cachedExam?.id,
      solutionsLocalId: cachedSol?.id,
      examExternal: !cachedExam,
      solutionsExternal: !cachedSol,
      cacheable: true,
      course,
      topics: examined.map((t) => t.name),
      note: cachedExam ? 'Exam PDF is on this device.' : 'Save the NESA PDFs on this device for offline split-screen practice.',
    })
  }

  const openLocal = (it: LocalDocMeta) => {
    const pair = it.pairId ? localDocs.find((d) => d.id === it.pairId) : localDocs.find((d) => d.pairId === it.id)
    const exam = it.kind === 'solutions' ? pair : it
    const sol = it.kind === 'solutions' ? it : pair?.kind === 'solutions' ? pair : undefined
    setWorkspace({
      title: exam?.title ?? it.title,
      examLocalId: exam?.id,
      solutionsLocalId: sol?.id,
      note: 'Hosted on this device only — never uploaded.',
    })
  }

  const openDrive = (it: PackItem, siblings: PackItem[]) => {
    const sol = siblings.find((s) => s.id !== it.id && /sol/i.test(s.kind + s.title) && (s.folder === it.folder || !it.folder))
    setWorkspace({
      title: it.title,
      examUrl: it.url,
      examExternal: true,
      solutionsUrl: sol?.url,
      solutionsExternal: Boolean(sol),
      note: 'From your private Drive pack links on this device. Upload the PDFs under “On this device” for true local hosting.',
    })
  }

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading(true)
    setUploadMsg('')
    try {
      const added: LocalDocMeta[] = []
      for (const f of [...files]) {
        if (f.size > 40 * 1024 * 1024) throw new Error(`${f.name} is over 40 MB`)
        added.push(
          await addLocalFile(f, {
            title: f.name.replace(/\.[^.]+$/, ''),
            kind: guessKind(f.name),
            course,
            topics,
          }),
        )
      }
      // Auto-pair exam + solutions by similar title
      if (added.length >= 2) {
        const exam = added.find((d) => d.kind === 'exam')
        const sol = added.find((d) => d.kind === 'solutions')
        if (exam && sol) await pairLocalDocs(exam.id, sol.id)
      }
      setUploadMsg(`Saved ${added.length} file${added.length === 1 ? '' : 's'} on this device.`)
      setTab('local')
    } catch (e) {
      setUploadMsg((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  if (workspace)
    return (
      <PaperWorkspace
        doc={workspace}
        onClose={() => setWorkspace(null)}
        onDocChange={setWorkspace}
      />
    )

  return (
    <div className="page papers-page">
      <header className="pagehead papers-hero">
        <div>
          <h1>Papers</h1>
          <p className="muted">
            Topic search, smart picks, and a packed PDF library for split Exam / Solutions / Writing paper.
            {library.length > 0 && ` ${library.length.toLocaleString()} files in library.`}
            {done > 0 && ` You've logged ${done}${avg !== null ? `, avg ${Math.round(avg * 100)}%` : ''}.`}
          </p>
        </div>
        <label className="button upload-cta">
          <Icon name="upload" size={16} /> {uploading ? 'Saving…' : 'Upload extras'}
          <input type="file" accept="application/pdf" multiple hidden disabled={uploading} onChange={(e) => uploadFiles(e.target.files)} />
        </label>
      </header>
      {uploadMsg && <p className="muted small">{uploadMsg}</p>}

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
            {t.id === 'local' && <Icon name="device" size={14} />}
            {t.id === 'library' && <Icon name="library" size={14} />}
            {t.id === 'smart' && <Icon name="recommend" size={14} />}
            {t.label}
            {t.id === 'local' && localDocs.length > 0 && <span className="tab-count">{localDocs.length}</span>}
            {t.id === 'library' && library.length > 0 && <span className="tab-count">{library.length}</span>}
          </button>
        ))}
      </div>

      {tab !== 'local' && (
        <div className="card paper-search">
          <TopicPicker course={course} value={topics} onChange={setTopics} />
          <div className="paper-meta">
            <label>
              Task
              <select value={task} onChange={(e) => setTask(e.target.value)}>
                <option value="">Any</option>
                {TASKS.filter(Boolean).map((t) => (
                  <option key={t} value={t}>{t}</option>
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
                  <option key={c} value={c}>{COURSES[c].name}</option>
                ))}
              </select>
            </label>
            {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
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
            {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
              <label className="check">
                <input type="checkbox" checked={solOnly} onChange={(e) => setSolOnly(e.target.checked)} /> With solutions
              </label>
            )}
            {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
              <label className="check">
                <input type="checkbox" checked={packedOnly} onChange={(e) => setPackedOnly(e.target.checked)} /> In library only
              </label>
            )}
            {tab === 'library' && (
              <label>
                Year
                <select value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="">All years</option>
                  {libraryYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="filters">
            <label className="search">
              <Icon name="search" />
              <input
                placeholder={tab === 'library' ? 'Search title, school, folder…' : 'Extra keywords…'}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <button className="primary search-cta" onClick={() => { setSearched(true); if (tab === 'smart') setTab('official') }}>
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
                setPackedOnly(false)
                setLibKind('all')
                setSearched(false)
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {tab === 'smart' && (
        <div className="smart-strip card">
          <div className="smart-head">
            <Icon name="spark" size={18} />
            <strong>Suggested from your mastery</strong>
          </div>
          {weakPri.length ? (
            <div className="chip-row">
              {weakPri.map((p) => (
                <button
                  key={p.skill.id}
                  type="button"
                  className="chip sel"
                  onClick={() => {
                    const a = areaById.get(p.skill.area)?.id
                    if (a) setTopics((t) => (t.includes(a) ? t : [...t, a]))
                    setSearched(true)
                    setTab('official')
                  }}
                >
                  {p.skill.name} · {Math.round(p.mastery * 100)}%
                </button>
              ))}
            </div>
          ) : (
            <p className="muted small">Practise a few questions and we’ll rank papers against your weak topics.</p>
          )}
          <div className="paper-results" style={{ marginTop: 12 }}>
            {official.slice(0, 4).map(({ p, score, examined }) => {
              const { selectedTopics, other } = splitTopics(
                examined.map((t) => ({ areaId: t.areaId, name: t.name })),
                topics,
              )
              return (
                <div key={p.y} className="paper-card card">
                  <div className="paper-card-top">
                    <div className="paper-year">{p.y}</div>
                    <div>
                      <div className="paper-title">{p.y} HSC {COURSES[course].name}</div>
                      <div className="muted small">Match score {Math.round(score)} · tap Start to open locally</div>
                    </div>
                    <span className="grow" />
                    <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                  </div>
                  <div className="topic-split">
                    <div>
                      <div className="topic-split-h">Selected topics</div>
                      {selectedTopics.length ? selectedTopics.map((t) => <span key={t.name} className="chip sel">{t.name}</span>) : <span className="muted small">—</span>}
                    </div>
                    <div>
                      <div className="topic-split-h">Other topics</div>
                      {other.slice(0, 6).map((t) => (
                        <span key={t.name} className="chip">{t.name}</span>
                      ))}
                    </div>
                  </div>
                  <button className="primary start-btn" onClick={() => openNesa(p)}>
                    Start
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'official' && (
        <div className="paper-results">
          {official.map(({ p, examined }) => {
            const { selectedTopics, other } = splitTopics(
              examined.map((t) => ({ areaId: t.areaId, name: t.name })),
              topics,
            )
            const cached = localDocs.some((d) => d.sourceUrl === p.paper)
            const packed = hostedNesa.has(`nesa-${course}-${p.y}-exam`)
            return (
              <div key={p.y} className="paper-card card">
                <div className="paper-card-top">
                  <div className="paper-year">{p.y}</div>
                  <div>
                    <div className="paper-title">
                      {p.y} HSC {COURSES[course].name}
                      {packed ? <span className="tag ok">in library</span> : cached ? <span className="tag ok">on device</span> : null}
                    </div>
                    <div className="links">
                      <a href={p.paper} target="_blank" rel="noreferrer">Paper <Icon name="external" size={13} /></a>
                      <a href={p.mg} target="_blank" rel="noreferrer">Marking guidelines <Icon name="external" size={13} /></a>
                    </div>
                  </div>
                  <span className="grow" />
                  <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                </div>
                {(searched && topics.length > 0) && (
                  <div className="topic-split">
                    <div>
                      <div className="topic-split-h">Selected topics</div>
                      {selectedTopics.length ? selectedTopics.map((t) => <span key={t.name} className="chip sel">{t.name}</span>) : <span className="muted small">—</span>}
                    </div>
                    <div>
                      <div className="topic-split-h">Other topics</div>
                      {other.slice(0, 8).map((t) => (
                        <span key={t.name} className="chip">{t.name}</span>
                      ))}
                    </div>
                  </div>
                )}
                <button className="primary start-btn" onClick={() => openNesa(p)}>Start</button>
              </div>
            )
          })}
          <p className="muted small">Papers © NSW Education Standards Authority. Packed copies live in the private Gradient library.</p>
        </div>
      )}

      {tab === 'library' && (
        <div className="library-panel">
          <div className="seg lib-source">
            {(['all', 'nesa', 'thsc', 'drive'] as const).map((s) => (
              <button key={s} className={libSource === s ? 'on' : ''} onClick={() => setLibSource(s)}>
                {s === 'all' ? 'All' : s === 'nesa' ? 'Official' : s === 'thsc' ? 'THSC' : 'Drive maths'}
              </button>
            ))}
          </div>
          <div className="seg lib-kind">
            {(['all', 'exam', 'solutions', 'notes'] as const).map((k) => (
              <button key={k} className={libKind === k ? 'on' : ''} onClick={() => setLibKind(k)}>
                {k === 'all' ? 'Any kind' : k}
              </button>
            ))}
          </div>
          <div className="muted small listcount">
            {libraryItems.length.toLocaleString()} packed file{libraryItems.length === 1 ? '' : 's'} for {COURSES[course].short}
            {year ? ` · ${year}` : ''}
            {school ? ` · “${school}”` : ''}
          </div>
          <div className="paper-results">
            {libraryItems.slice(0, limit).map((it) => (
              <div key={it.id} className="paper-card">
                <div className="paper-card-top">
                  <span className={`tag kind-${it.kind}`}>{it.kind}</span>
                  <div className="paper-card-body">
                    <div className="paper-title">
                      {it.title}
                      <span className="tag ok">{it.source}</span>
                    </div>
                    <div className="muted small">
                      {it.year ?? ''} {it.school ?? ''} {it.folder ? `· ${it.folder}` : ''}
                      {it.bytes ? ` · ${formatBytes(it.bytes)}` : ''}
                    </div>
                  </div>
                </div>
                <div className="paper-card-foot">
                  <LogButton id={`lib:${it.id}`} outOf={COURSES[course].examMarks} />
                  <button className="primary start-btn" onClick={() => openLibrary(it)}>
                    Open in workspace
                  </button>
                </div>
              </div>
            ))}
          </div>
          {libraryItems.length > limit && (
            <button className="ghost more" onClick={() => setLimit((l) => l + 120)}>
              Show more ({(libraryItems.length - limit).toLocaleString()} left)
            </button>
          )}
          {!libraryItems.length && (
            <div className="empty-state">
              <Icon name="library" size={28} />
              <h3>Library still packing</h3>
              <p className="muted small">NESA, THSC, and Drive maths resources sync into the packed library.</p>
            </div>
          )}
        </div>
      )}

      {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
        <>
          {!all ? (
            <p className="muted">Loading the catalogue…</p>
          ) : (
            <div className="paper-results">
              <div className="muted small listcount">{list.length.toLocaleString()} papers</div>
              {list.slice(0, limit).map((p) => {
                const id = `thsc:${p.v}:${p.t}`
                const packed = Boolean(findHostedThsc(library, p))
                const examined = p.y ? topicsForYear(course, p.y) : []
                const { selectedTopics, other } = splitTopics(
                  examined.map((t) => ({ areaId: t.areaId, name: t.name })),
                  topics,
                )
                return (
                  <div key={id} className={`paper-card ${packed ? 'packed' : ''}`}>
                    <div className="paper-card-top">
                      <div className="paper-year">{p.y ?? '—'}</div>
                      <div>
                        <div className="paper-title">
                          {tab === 'hsc' ? p.t : p.s}
                          {packed && <span className="tag ok">in library</span>}
                        </div>
                        <div className="muted small">{tab !== 'hsc' && p.t} {p.sol && <span className="tag ok">solutions</span>}</div>
                      </div>
                      <span className="grow" />
                      <LogButton id={id} outOf={COURSES[course].examMarks} />
                    </div>
                    {searched && topics.length > 0 && (
                      <div className="topic-split">
                        <div>
                          <div className="topic-split-h">Selected topics</div>
                          {selectedTopics.length ? selectedTopics.map((t) => <span key={t.name} className="chip sel">{t.name}</span>) : <span className="muted small">Not tagged</span>}
                        </div>
                        <div>
                          <div className="topic-split-h">Other topics</div>
                          {other.length ? other.slice(0, 6).map((t) => <span key={t.name} className="chip">{t.name}</span>) : <span className="muted small">—</span>}
                        </div>
                      </div>
                    )}
                    <button className="primary start-btn" onClick={() => openThsc(p)}>Start</button>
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
          <p className="muted small">Packed THSC papers open from the Gradient library; others still open in THSC’s viewer.</p>
        </>
      )}

      {tab === 'local' && (
        <div className="local-lib">
          <div className="local-lib-head card">
            <div>
              <strong>My uploads</strong>
              <p className="muted small">
                {localDocs.length} file{localDocs.length === 1 ? '' : 's'} · {formatBytes(localBytes)}. Extra PDFs you add on this device (supplement to the packed library).
              </p>
            </div>
            <label className="button">
              <Icon name="upload" size={14} /> Upload PDF
              <input type="file" accept="application/pdf" multiple hidden onChange={(e) => uploadFiles(e.target.files)} />
            </label>
          </div>
          <div className="filters">
            <label className="search">
              <Icon name="search" />
              <input placeholder="Search local files" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>
          {!localFiltered.length && (
            <div className="empty-state">
              <Icon name="folder" size={28} />
              <h3>No uploads yet</h3>
              <p className="muted small">Add your own exam PDFs here, or open an Official HSC paper and save it on this device.</p>
            </div>
          )}
          <div className="paper-results">
            {localFiltered.map((d) => (
              <div key={d.id} className="paper-card card">
                <div className="paper-card-top">
                  <span className={`tag kind-${d.kind}`}>{d.kind}</span>
                  <div>
                    <div className="paper-title">{d.title}</div>
                    <div className="muted small">
                      {formatBytes(d.size)} · {d.source === 'nesa-cache' ? 'Cached NESA' : d.source === 'upload' ? 'Uploaded' : 'Cached'}
                      {d.topics.length > 0 && ` · ${d.topics.length} topics`}
                    </div>
                  </div>
                  <span className="grow" />
                  <button className="ghost sm" onClick={() => removeLocalDoc(d.id)} title="Remove from this device">
                    <Icon name="trash" size={14} />
                  </button>
                </div>
                <button className="primary start-btn" onClick={() => openLocal(d)}>
                  Open locally
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'drive' && (
        <div className="paper-results">
          <div className="muted small listcount">
            {driveItems.length} link{driveItems.length === 1 ? '' : 's'} from {packs.map((p) => p.name).join(', ') || 'your packs'}. Prefer the Library tab for packed Drive maths resources.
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
              <button className="primary start-btn" onClick={() => openDrive(it, driveItems)}>Start</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
