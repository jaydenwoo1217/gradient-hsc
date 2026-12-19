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
import { clearPaperAttempt, listPaperAttempts, type PaperAttemptMeta } from '../lib/paperAttempts'
import {
  buildCatalogue,
  catalogueGroupLabel,
  catalogueNeighbours,
  courseLabel,
  findHostedThsc,
  findLibraryPair,
  libraryAssetUrl,
  loadLibraryManifest,
  sourceLabel,
  type CatalogueEntry,
  type LibraryItem,
} from '../lib/library'
import { buildStudyPlan } from '../lib/studyPlan'
import './papers.css'
import { Icon } from '../components/Icon'
import { TopicPicker } from '../components/TopicPicker'
import { PaperWorkspace, type WorkspaceDoc } from '../components/PaperWorkspace'
import type { CourseId } from '../lib/types'
import { useRoute } from '../lib/router'

type Thsc = { c: CourseId; k: 'hsc' | 'trial' | 'task'; t: string; v: string; y: number | null; s: string; sol: boolean }
/** Desk IA (Cycle 2): For you · Library · Browse — catalogue lives under Browse. */
type TopTab = 'smart' | 'library' | 'browse'
type BrowseSub = 'official' | 'trial' | 'hsc' | 'task' | 'local' | 'drive'
type CatalogueTab = BrowseSub | 'library' | 'smart'

const TOP_TABS: { id: TopTab; label: string }[] = [
  { id: 'smart', label: 'For you' },
  { id: 'library', label: 'Library' },
  { id: 'browse', label: 'Browse' },
]
const BROWSE_SUBS: { id: BrowseSub; label: string }[] = [
  { id: 'official', label: 'Official HSC' },
  { id: 'trial', label: 'Trials' },
  { id: 'hsc', label: 'Past HSC' },
  { id: 'task', label: 'Tasks' },
  { id: 'local', label: 'Uploads' },
  { id: 'drive', label: 'Drive' },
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

function relativeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`
  return new Date(ts).toLocaleDateString()
}

export function Papers() {
  const route = useRoute()
  const profile = useStore((s) => s.profile)
  const packs = useStore((s) => s.packs)
  const paperLog = useStore((s) => s.paperLog)
  const skills = useStore((s) => s.skills)
  const [course, setCourse] = useState<CourseId>(profile.course)
  const [topTab, setTopTab] = useState<TopTab>(() => {
    const t = route.params.get('tab')
    if (t === 'smart' || t === 'library' || t === 'browse') return t
    return 'library'
  })
  const [browseSub, setBrowseSub] = useState<BrowseSub>(() => {
    const b = route.params.get('browse') as BrowseSub | null
    if (b && BROWSE_SUBS.some((s) => s.id === b)) return b
    return 'official'
  })
  const tab: CatalogueTab = topTab === 'browse' ? browseSub : topTab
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
  const [readerIds, setReaderIds] = useState<string[] | null>(null)
  const [readerId, setReaderId] = useState<string | null>(null)
  const [localDocs, setLocalDocs] = useState<LocalDocMeta[]>([])
  const [localBytes, setLocalBytes] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [libLoading, setLibLoading] = useState(true)
  const [libSource, setLibSource] = useState<'all' | 'nesa' | 'thsc' | 'drive'>('all')
  const [libKind, setLibKind] = useState<'all' | 'exam' | 'solutions' | 'notes'>('all')
  const [packedOnly, setPackedOnly] = useState(false)
  const [attempts, setAttempts] = useState<PaperAttemptMeta[]>([])
  const attemptIds = useMemo(() => new Set(attempts.filter((a) => a.hasInk).map((a) => a.paperId)), [attempts])

  useEffect(() => {
    if ((tab === 'hsc' || tab === 'trial' || tab === 'task') && !all) {
      import('../data/thsc-papers.json').then((m) => setAll((m.default ?? m) as unknown as Thsc[]))
    }
  }, [tab, all])
  useEffect(() => {
    let dead = false
    setLibLoading(true)
    loadLibraryManifest().then((m) => {
      if (dead) return
      setLibrary(m.items)
      setLibLoading(false)
    })
    return () => {
      dead = true
    }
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
  useEffect(() => {
    const load = () => listPaperAttempts().then(setAttempts)
    load()
    const onVis = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [workspace])

  // Deep links (Exam → Sit a library paper)
  useEffect(() => {
    const t = route.params.get('tab')
    if (t === 'smart' || t === 'library' || t === 'browse') setTopTab(t)
    const b = route.params.get('browse') as BrowseSub | null
    if (b && BROWSE_SUBS.some((s) => s.id === b)) setBrowseSub(b)
  }, [route])

  // Seed topic picker from weak areas when visiting “For you”
  useEffect(() => {
    if (topTab !== 'smart' || topics.length) return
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
  }, [topTab, course, skills, topics.length])

  const weakPri = useMemo(() => priorities(course, skills).filter((p) => p.mastery < 0.6).slice(0, 5), [course, skills])
  /** Cycle 5 seam — Lane B Home/Insights can call buildStudyPlan the same way */
  const studyPlan = useMemo(() => buildStudyPlan(course, skills), [course, skills])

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

  const catalogue = useMemo(() => buildCatalogue(library), [library])

  const catalogueItems = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const schoolQ = school.toLowerCase().trim()
    return catalogue.filter((it) => {
      if (it.course !== course && it.course !== 'ALL') return false
      if (libSource !== 'all' && it.source !== libSource) return false
      if (libKind === 'exam' && it.kind !== 'exam') return false
      if (libKind === 'notes' && it.kind !== 'notes') return false
      if (libKind === 'solutions' && !it.hasSolutions) return false
      if (year && it.year && String(it.year) !== year) return false
      if (schoolQ && !`${it.school ?? ''} ${it.title} ${it.folder ?? ''} ${it.solutions?.title ?? ''}`.toLowerCase().includes(schoolQ)) return false
      return words.every((w) =>
        `${it.title} ${it.school ?? ''} ${it.folder ?? ''} ${it.kind} ${it.source} ${it.sourceLabel} ${it.solutions?.title ?? ''} ${courseLabel(it.course)}`
          .toLowerCase()
          .includes(w),
      )
    })
  }, [catalogue, course, q, year, libSource, libKind, school])

  const catalogueGroups = useMemo(() => {
    const groups: { key: string; label: string; year: number | null; items: CatalogueEntry[] }[] = []
    const index = new Map<string, number>()
    for (const it of catalogueItems) {
      const at = index.get(it.groupKey)
      if (at === undefined) {
        index.set(it.groupKey, groups.length)
        groups.push({ key: it.groupKey, label: it.groupLabel, year: it.year, items: [it] })
      } else groups[at].items.push(it)
    }
    return groups
  }, [catalogueItems])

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

  const openWorkspace = (doc: WorkspaceDoc, continueAttempt = false) => {
    setWorkspace({ ...doc, continueAttempt })
  }

  const withCatalogue = (doc: WorkspaceDoc, it: LibraryItem, entry?: CatalogueEntry): WorkspaceDoc => ({
    ...doc,
    source: it.source,
    sourceLabel: sourceLabel(it.source),
    school: it.school,
    year: it.year ?? null,
    groupLabel: entry?.groupLabel ?? catalogueGroupLabel(it),
  })

  const openLibrary = (it: LibraryItem, opts?: { continueAttempt?: boolean; timedMins?: number; shelf?: CatalogueEntry[] }) => {
    const pair = findLibraryPair(library, it)
    const entry = catalogue.find((e) => e.id === it.id || e.solutions?.id === it.id)
    const titleLooksSol = /sol|mark|guideline|answer/i.test(`${it.kind} ${it.title}`) && it.kind !== 'exam'
    const exam = titleLooksSol && pair ? pair : entry?.item ?? it
    const solCandidate = entry?.solutions
      ? entry.solutions
      : titleLooksSol && pair
        ? it
        : pair && pair.kind === 'solutions'
          ? pair
          : undefined
    // Combined "w. sol" PDFs are one file — don't open the same PDF in both panes
    const sol = solCandidate && solCandidate.path !== exam.path ? solCandidate : undefined
    const combined = Boolean(exam.hasSolutions) && !sol
    const paperId = `lib:${exam.id}`
    const shelf = opts?.shelf ?? catalogueItems
    setReaderIds(shelf.map((e) => e.id))
    setReaderId(entry?.id ?? exam.id)
    openWorkspace(
      withCatalogue(
        {
          paperId,
          title: exam.title,
          examUrl: libraryAssetUrl(exam.path),
          solutionsUrl: sol ? libraryAssetUrl(sol.path) : undefined,
          examExternal: false,
          solutionsExternal: false,
          course,
          timedMins: opts?.timedMins,
          note: combined
            ? `Solutions are in the same PDF — scroll the exam.`
            : sol
              ? `Paired with ${sol.title}. Ink auto-saves on this device.`
              : 'Ink auto-saves on this device.',
        },
        exam,
        entry,
      ),
      opts?.continueAttempt,
    )
  }

  const openThsc = (p: Thsc, opts?: { continueAttempt?: boolean; timedMins?: number }) => {
    const hosted = findHostedThsc(library, p)
    if (hosted) {
      const shelf = catalogue.filter((e) => e.source === 'thsc' && e.course === p.c && (p.y == null || e.year === p.y))
      openLibrary(hosted, { ...opts, shelf })
      return
    }
    const paperId = `thsc:${p.v}`
    openWorkspace(
      {
        paperId,
        title: `${p.y ?? ''} ${p.s} ${p.t}`.trim(),
        examUrl: thscUrl(p),
        examExternal: true,
        course,
        timedMins: opts?.timedMins,
        note: 'Not yet packed in the repo library — opens THSC’s viewer with lined writing paper beside it.',
        source: 'thsc',
        sourceLabel: 'School trial',
        school: p.s,
        year: p.y,
        groupLabel: catalogueGroupLabel({ source: 'thsc', course: p.c, year: p.y }),
      },
      opts?.continueAttempt,
    )
  }

  const openNesa = (p: NesaRow, opts?: { continueAttempt?: boolean; timedMins?: number }) => {
    const examined = topicsForYear(course, p.y)
    const libExam = hostedNesa.get(`nesa-${course}-${p.y}-exam`)
    const libSol = hostedNesa.get(`nesa-${course}-${p.y}-solutions`)
    const cachedExam = localDocs.find((d) => d.sourceUrl === p.paper)
    const cachedSol = localDocs.find((d) => d.sourceUrl === p.mg)
    const paperId = `nesa:${course}:${p.y}`
    const topicNames = examined.map((t) => t.name)
    if (libExam) {
      openWorkspace(
        {
          paperId,
          title: `${p.y} HSC ${COURSES[course].name}`,
          examUrl: libraryAssetUrl(libExam.path),
          solutionsUrl: libSol ? libraryAssetUrl(libSol.path) : undefined,
          examExternal: false,
          solutionsExternal: false,
          course,
          topics: topicNames,
          timedMins: opts?.timedMins,
          note: 'Official NESA paper from the Gradient library. Ink auto-saves on this device.',
          source: 'nesa',
          sourceLabel: 'NESA',
          year: p.y,
          groupLabel: catalogueGroupLabel({ source: 'nesa', course }),
        },
        opts?.continueAttempt,
      )
      const nesaShelf = catalogue.filter((e) => e.source === 'nesa' && (e.course === course || e.course === 'ALL'))
      setReaderIds(nesaShelf.map((e) => e.id))
      setReaderId(libExam.id)
      return
    }
    openWorkspace(
      {
        paperId,
        title: `${p.y} HSC ${COURSES[course].name}`,
        examUrl: p.paper,
        solutionsUrl: p.mg,
        examLocalId: cachedExam?.id,
        solutionsLocalId: cachedSol?.id,
        examExternal: !cachedExam,
        solutionsExternal: !cachedSol,
        cacheable: true,
        course,
        topics: topicNames,
        timedMins: opts?.timedMins,
        note: cachedExam ? 'Exam PDF is on this device.' : 'Save the NESA PDFs on this device for offline split-screen practice.',
        source: 'nesa',
        sourceLabel: 'NESA',
        year: p.y,
        groupLabel: catalogueGroupLabel({ source: 'nesa', course }),
      },
      opts?.continueAttempt,
    )
  }

  const StartContinue = ({
    paperId,
    onStart,
    onContinue,
    timedMins,
    preferTimed,
  }: {
    paperId: string
    onStart: (o?: { timedMins?: number }) => void
    onContinue: () => void
    timedMins?: number
    /** Monetisable For-you hero: Timed is the primary sit */
    preferTimed?: boolean
  }) => {
    const has = attemptIds.has(paperId)
    const canTime = typeof timedMins === 'number'
    return (
      <div className="paper-card-foot">
        {has ? (
          <button className="primary start-btn" onClick={onContinue}>
            Continue
          </button>
        ) : preferTimed && canTime ? (
          <button className="primary start-btn" title="Sit with exam timer" onClick={() => onStart({ timedMins })}>
            Timed sit · {timedMins} min
          </button>
        ) : (
          <button className="primary start-btn" onClick={() => onStart()}>
            Start
          </button>
        )}
        {!has && preferTimed && canTime && (
          <button className="ghost" onClick={() => onStart()}>
            Untimed
          </button>
        )}
        {!has && !preferTimed && canTime && (
          <button className="ghost" title="Sit with exam timer" onClick={() => onStart({ timedMins })}>
            Timed
          </button>
        )}
        {has && (
          <button
            className="ghost"
            title="Clear saved writing for this paper"
            onClick={() => {
              void clearPaperAttempt(paperId).then(() => listPaperAttempts().then(setAttempts))
            }}
          >
            Fresh
          </button>
        )}
      </div>
    )
  }

  const openLocal = (it: LocalDocMeta, opts?: { continueAttempt?: boolean }) => {
    const pair = it.pairId ? localDocs.find((d) => d.id === it.pairId) : localDocs.find((d) => d.pairId === it.id)
    const exam = it.kind === 'solutions' ? pair : it
    const sol = it.kind === 'solutions' ? it : pair?.kind === 'solutions' ? pair : undefined
    openWorkspace(
      {
        paperId: `local:${exam?.id ?? it.id}`,
        title: exam?.title ?? it.title,
        examLocalId: exam?.id,
        solutionsLocalId: sol?.id,
        course,
        note: 'Hosted on this device only — never uploaded. Ink auto-saves.',
      },
      opts?.continueAttempt,
    )
  }

  const openDrive = (it: PackItem, siblings: PackItem[], opts?: { continueAttempt?: boolean }) => {
    const sol = siblings.find((s) => s.id !== it.id && /sol/i.test(s.kind + s.title) && (s.folder === it.folder || !it.folder))
    openWorkspace(
      {
        paperId: `drive:${it.id}`,
        title: it.title,
        examUrl: it.url,
        examExternal: true,
        solutionsUrl: sol?.url,
        solutionsExternal: Boolean(sol),
        course,
        note: 'Drive link — writing paper still auto-saves on this device.',
      },
      opts?.continueAttempt,
    )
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
      setTopTab('browse')
      setBrowseSub('local')
    } catch (e) {
      setUploadMsg((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const readerEntries = (readerIds ?? catalogueItems.map((e) => e.id))
    .map((id) => catalogue.find((e) => e.id === id))
    .filter((e): e is CatalogueEntry => Boolean(e))
  const readerNav = readerId ? catalogueNeighbours(readerEntries.length ? readerEntries : catalogue, readerId) : { index: -1, group: [] as CatalogueEntry[] }

  const openReaderNeighbour = (entry: CatalogueEntry | undefined) => {
    if (!entry) return
    const has = attemptIds.has(`lib:${entry.id}`)
    openLibrary(entry.item, { continueAttempt: has, shelf: readerEntries.length ? readerEntries : catalogueItems })
  }

  if (workspace)
    return (
      <PaperWorkspace
        key={workspace.paperId || workspace.title}
        doc={workspace}
        onClose={() => {
          setWorkspace(null)
          setReaderIds(null)
          setReaderId(null)
        }}
        onDocChange={setWorkspace}
        onPrevPaper={readerNav.prev ? () => openReaderNeighbour(readerNav.prev) : undefined}
        onNextPaper={readerNav.next ? () => openReaderNeighbour(readerNav.next) : undefined}
        prevTitle={readerNav.prev?.title}
        nextTitle={readerNav.next?.title}
      />
    )

  const continueStrip = attempts.filter((a) => a.hasInk).slice(0, 4)

  return (
    <div className={`page papers-page ${tab === 'library' ? 'catalogue-desk' : ''}`}>
      <header className="pagehead papers-hero">
        <div>
          <h1>Papers</h1>
          <p className="muted">
            Catalogue by source, course, year, and school. Open a paper and scroll every page.
            {catalogue.length > 0 && ` ${catalogue.length.toLocaleString()} papers packed.`}
            {done > 0 && ` Logged ${done}${avg !== null ? `, avg ${Math.round(avg * 100)}%` : ''}.`}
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
      <div className="tabs papers-top-tabs">
        {TOP_TABS.map((t) => (
          <button key={t.id} className={topTab === t.id ? 'on' : ''} onClick={() => setTopTab(t.id)}>
            {t.id === 'library' && <Icon name="library" size={14} />}
            {t.id === 'smart' && <Icon name="recommend" size={14} />}
            {t.id === 'browse' && <Icon name="search" size={14} />}
            {t.label}
            {t.id === 'library' && catalogue.length > 0 && <span className="tab-count">{catalogue.length}</span>}
          </button>
        ))}
      </div>
      {topTab === 'browse' && (
        <div className="seg browse-subs">
          {BROWSE_SUBS.filter((s) => s.id !== 'drive' || packs.length).map((s) => (
            <button key={s.id} className={browseSub === s.id ? 'on' : ''} onClick={() => setBrowseSub(s.id)}>
              {s.label}
              {s.id === 'local' && localDocs.length > 0 && <span className="tab-count">{localDocs.length}</span>}
            </button>
          ))}
        </div>
      )}

      {continueStrip.length > 0 && topTab !== 'browse' && (
        <div className="continue-strip">
          <div className="continue-head">
            <Icon name="write" size={16} />
            <strong>Continue writing</strong>
          </div>
          <div className="continue-row">
            {continueStrip.map((a) => (
              <button
                key={a.paperId}
                type="button"
                className="continue-chip"
                title={a.title}
                onClick={() => {
                  const lib = library.find((i) => `lib:${i.id}` === a.paperId)
                  if (lib) {
                    openLibrary(lib, { continueAttempt: true, shelf: catalogue })
                    return
                  }
                  const nesaMatch = a.paperId.match(/^nesa:([^:]+):(\d+)$/)
                  if (nesaMatch) {
                    const c = nesaMatch[1] as CourseId
                    const y = Number(nesaMatch[2])
                    const hit = (nesa as NesaRow[]).find((p) => p.c === c && p.y === y)
                    if (hit) {
                      if (c !== course) setCourse(c)
                      openNesa(hit, { continueAttempt: true })
                      return
                    }
                  }
                  const thscMatch = a.paperId.match(/^thsc:(.+)$/)
                  if (thscMatch && all) {
                    const hit = all.find((p) => String(p.v) === thscMatch[1])
                    if (hit) {
                      openThsc(hit, { continueAttempt: true })
                      return
                    }
                  }
                  const local = localDocs.find((d) => `local:${d.id}` === a.paperId)
                  if (local) {
                    openLocal(local, { continueAttempt: true })
                    return
                  }
                  setTopTab('library')
                }}
              >
                <span className="continue-chip-title">{a.title}</span>
                <span className="continue-chip-ago muted">{relativeAgo(a.updated)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab !== 'local' && tab !== 'smart' && (
        <div className={`paper-search ${tab === 'library' ? 'library-search' : ''}`}>
          {topTab === 'browse' && browseSub === 'official' && (
            <TopicPicker course={course} value={topics} onChange={setTopics} />
          )}
          <div className="paper-meta">
            {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
              <>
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
              </>
            )}
            {tab === 'library' && (
              <label>
                School
                <input placeholder="e.g. North Sydney Boys" value={school} onChange={(e) => setSchool(e.target.value)} />
              </label>
            )}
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
            {topTab === 'browse' && browseSub === 'official' && (
              <button
                className="primary search-cta"
                onClick={() => {
                  setSearched(true)
                }}
              >
                Rank papers
              </button>
            )}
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

      {tab === 'smart' && (() => {
        const next = official[0]
        const more = official.slice(1, 4)
        const nextExamined = next?.examined ?? []
        const nextTopics = next
          ? splitTopics(
              nextExamined.map((t) => ({ areaId: t.areaId, name: t.name })),
              topics,
            )
          : null
        const showNextTopics = Boolean(topics.length && nextExamined.length)
        return (
          <div className="for-you papers-panel">
            {next ? (
              <div className="next-paper">
                <div className="next-paper-kicker">
                  <Icon name="recommend" size={16} />
                  <strong>Sit this next</strong>
                </div>
                <p className="for-you-lede muted">
                  One past paper for your weak topics — timed exam conditions, ink auto-saves on this device.
                  {studyPlan.skills.length > 0 && (
                    <> Focus skills: {studyPlan.skills.map((s) => s.name).slice(0, 3).join(' · ')}.</>
                  )}
                </p>
                <div className="paper-card next-paper-card">
                  <div className="paper-card-top">
                    <div className="paper-year">{next.p.y}</div>
                    <div>
                      <div className="paper-title">
                        {next.p.y} HSC {COURSES[course].name}
                        <span className="tag ok">NESA</span>
                      </div>
                      <div className="muted small">
                        Best match for your focus · {COURSES[course].examMins} min timed sit
                        {hostedNesa.has(`nesa-${course}-${next.p.y}-exam`) ? ' · in library' : ''}
                      </div>
                    </div>
                    <span className="grow" />
                    <LogButton id={`nesa:${course}:${next.p.y}`} outOf={COURSES[course].examMarks} />
                  </div>
                  {showNextTopics && nextTopics && (
                    <div className="topic-split">
                      <div>
                        <div className="topic-split-h">Your weak topics in this paper</div>
                        {nextTopics.selectedTopics.length
                          ? nextTopics.selectedTopics.map((t) => (
                              <span key={t.name} className="chip sel">
                                {t.name}
                              </span>
                            ))
                          : <span className="muted small">—</span>}
                      </div>
                    </div>
                  )}
                  <StartContinue
                    paperId={`nesa:${course}:${next.p.y}`}
                    timedMins={COURSES[course].examMins}
                    preferTimed
                    onStart={(o) => openNesa(next.p, o)}
                    onContinue={() => openNesa(next.p, { continueAttempt: true })}
                  />
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <Icon name="paper" size={28} />
                <h3>No official papers for this course yet</h3>
                <p className="muted small">Open Library for packed trials, or Browse the catalogue.</p>
              </div>
            )}
            {weakPri.length > 0 && (
              <div className="for-you-focus">
                <div className="muted small">Focus from your mastery</div>
                <div className="chip-row for-you-weak">
                  {weakPri.map((p) => {
                    const a = areaById.get(p.skill.area)?.id
                    const on = a ? topics.includes(a) : false
                    return (
                      <button
                        key={p.skill.id}
                        type="button"
                        className={`chip ${on ? 'sel' : ''}`}
                        onClick={() => {
                          if (!a) return
                          setTopics((t) => (t.includes(a) ? t.filter((x) => x !== a) : [...t, a]))
                          setSearched(true)
                        }}
                      >
                        {p.skill.name} · {Math.round(p.mastery * 100)}%
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {!weakPri.length && (
              <p className="muted small">Practise a few questions and we’ll retarget this paper to your weak topics.</p>
            )}
            <details className="for-you-refine">
              <summary>Refine syllabus topics</summary>
              <TopicPicker course={course} value={topics} onChange={(v) => { setTopics(v); setSearched(true) }} />
            </details>
            {more.length > 0 && (
              <div className="for-you-more">
                <h3 className="for-you-more-h">Also strong matches</h3>
                <div className="paper-results">
                  {more.map(({ p, examined }) => {
                    const { selectedTopics } = splitTopics(
                      examined.map((t) => ({ areaId: t.areaId, name: t.name })),
                      topics,
                    )
                    const showTopics = topics.length > 0 && examined.length > 0
                    return (
                      <div key={p.y} className="paper-card">
                        <div className="paper-card-top">
                          <div className="paper-year">{p.y}</div>
                          <div>
                            <div className="paper-title">
                              {p.y} HSC {COURSES[course].name}
                            </div>
                            {showTopics && selectedTopics.length > 0 && (
                              <div className="muted small">{selectedTopics.map((t) => t.name).slice(0, 3).join(' · ')}</div>
                            )}
                          </div>
                          <span className="grow" />
                          <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                        </div>
                        <StartContinue
                          paperId={`nesa:${course}:${p.y}`}
                          timedMins={COURSES[course].examMins}
                          onStart={(o) => openNesa(p, o)}
                          onContinue={() => openNesa(p, { continueAttempt: true })}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )
      })()}

      {tab === 'official' && (
        <div className="paper-results">
          {official.map(({ p, examined }) => {
            const { selectedTopics, other } = splitTopics(
              examined.map((t) => ({ areaId: t.areaId, name: t.name })),
              topics,
            )
            const cached = localDocs.some((d) => d.sourceUrl === p.paper)
            const packed = hostedNesa.has(`nesa-${course}-${p.y}-exam`)
            const showTopics = searched && topics.length > 0 && examined.length > 0
            return (
              <div key={p.y} className="paper-card">
                <div className="paper-card-top">
                  <div className="paper-year">{p.y}</div>
                  <div>
                    <div className="paper-title">
                      {p.y} HSC {COURSES[course].name}
                      <span className="tag ok">NESA</span>
                      {packed ? <span className="tag ok">in library</span> : cached ? <span className="tag ok">on device</span> : null}
                    </div>
                    <div className="links">
                      <a href={p.paper} target="_blank" rel="noreferrer">
                        Paper <Icon name="external" size={13} />
                      </a>
                      <a href={p.mg} target="_blank" rel="noreferrer">
                        Marking guidelines <Icon name="external" size={13} />
                      </a>
                    </div>
                  </div>
                  <span className="grow" />
                  <LogButton id={`nesa:${course}:${p.y}`} outOf={COURSES[course].examMarks} />
                </div>
                {showTopics && (
                  <div className="topic-split">
                    <div>
                      <div className="topic-split-h">Selected topics</div>
                      {selectedTopics.length ? selectedTopics.map((t) => <span key={t.name} className="chip sel">{t.name}</span>) : <span className="muted small">—</span>}
                    </div>
                    <div>
                      <div className="topic-split-h">Other topics</div>
                      {other.slice(0, 8).map((t) => (
                        <span key={t.name} className="chip">
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <StartContinue
                  paperId={`nesa:${course}:${p.y}`}
                  timedMins={COURSES[course].examMins}
                  onStart={(o) => openNesa(p, o)}
                  onContinue={() => openNesa(p, { continueAttempt: true })}
                />
              </div>
            )
          })}
          <p className="muted small">Papers © NSW Education Standards Authority. Packed copies live in the Gradient library.</p>
        </div>
      )}

      {tab === 'library' && (
        <div className="library-panel papers-panel">
          <div className="seg lib-source">
            {(['all', 'nesa', 'thsc', 'drive'] as const).map((s) => (
              <button key={s} className={libSource === s ? 'on' : ''} onClick={() => setLibSource(s)}>
                {s === 'all' ? 'All' : s === 'nesa' ? 'NESA' : s === 'thsc' ? 'School trial' : 'Drive'}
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
          {libLoading ? (
            <div className="lib-skel" aria-busy="true">
              <div className="lib-skel-row" />
              <div className="lib-skel-row" />
              <div className="lib-skel-row" />
              <p className="muted small">Loading packed library…</p>
            </div>
          ) : (
            <>
              <div className="muted small listcount">
                {catalogueItems.length.toLocaleString()} paper{catalogueItems.length === 1 ? '' : 's'} for {COURSES[course].short}
                {year ? ` · ${year}` : ''}
                {school ? ` · “${school}”` : ''}
              </div>
              <div className="catalogue-scroll" tabIndex={0} aria-label="Paper catalogue">
                {catalogueGroups.map((group) => (
                  <section key={group.key} className="catalogue-group">
                    <h2 className="catalogue-group-h">
                      {group.label}
                      <span className="muted small"> · {group.items.length}</span>
                    </h2>
                    <div className="catalogue-list">
                      {group.items.map((it) => {
                        const ptype = it.paperType
                        const paperId = `lib:${it.id}`
                        const hasAttempt = attemptIds.has(paperId)
                        return (
                          <div key={it.id} className="catalogue-row">
                            <button
                              type="button"
                              className="catalogue-row-main"
                              onClick={() => openLibrary(it.item, { continueAttempt: hasAttempt, shelf: catalogueItems })}
                            >
                              <span className="catalogue-row-title" title={it.title}>{it.title}</span>
                              <span className="catalogue-row-meta">
                                <span className="tag ok">{it.sourceLabel}</span>
                                <span>{courseLabel(it.course)}</span>
                                {it.year ? <span>{it.year}</span> : null}
                                {it.school ? <span>{it.school}</span> : <span className="muted">No school listed</span>}
                                {ptype ? <span>{ptype}</span> : null}
                                {it.folder ? <span>{it.folder}</span> : null}
                                {it.hasSolutions ? <span>{it.combinedSolutions ? 'solutions in paper' : 'exam + solutions'}</span> : null}
                              </span>
                            </button>
                            <div className="catalogue-row-actions">
                              <LogButton id={paperId} outOf={COURSES[course].examMarks} />
                              {hasAttempt ? (
                                <button
                                  type="button"
                                  className="primary sm"
                                  onClick={() => openLibrary(it.item, { continueAttempt: true, shelf: catalogueItems })}
                                >
                                  Continue
                                </button>
                              ) : (
                                <button type="button" className="primary sm" onClick={() => openLibrary(it.item, { shelf: catalogueItems })}>
                                  Open
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
              {!catalogueItems.length && (
                <div className="empty-state">
                  <Icon name="library" size={28} />
                  <h3>{library.length ? 'No files match these filters' : 'Library still packing'}</h3>
                  <p className="muted small">
                    {library.length
                      ? 'Clear year, source, or keywords to see the packed desk again.'
                      : 'NESA, THSC, and Drive maths resources sync into the packed library.'}
                  </p>
                  {library.length > 0 && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => {
                        setLibSource('all')
                        setLibKind('all')
                        setYear('')
                        setSchool('')
                        setQ('')
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {(tab === 'hsc' || tab === 'trial' || tab === 'task') && (
        <div className="papers-panel">
          {!all ? (
            <div className="lib-skel" aria-busy="true">
              <div className="lib-skel-row" />
              <div className="lib-skel-row" />
              <p className="muted small">Loading the catalogue…</p>
            </div>
          ) : (
            <>
              <div className="muted small listcount">
                {list.length.toLocaleString()} papers{packedOnly ? ' in library' : ''}
              </div>
              <div className="paper-results">
                {list.slice(0, limit).map((p) => {
                  const id = `thsc:${p.v}:${p.t}`
                  const hosted = findHostedThsc(library, p)
                  const packed = Boolean(hosted)
                  const paperId = hosted ? `lib:${hosted.id}` : `thsc:${p.v}`
                  return (
                    <div key={id} className={`paper-card ${packed ? 'packed' : ''}`}>
                      <div className="paper-card-top">
                        <div className="paper-year">{p.y ?? '—'}</div>
                        <div>
                          <div className="paper-title">
                            {tab === 'hsc' ? p.t : p.s}
                            <span className="tag ok">School trial</span>
                            {packed && <span className="tag ok">in library</span>}
                          </div>
                          <div className="muted small">
                            {tab !== 'hsc' && p.t} {p.sol && <span className="tag ok">solutions</span>}
                          </div>
                        </div>
                        <span className="grow" />
                        <LogButton id={id} outOf={COURSES[course].examMarks} />
                      </div>
                      <StartContinue
                        paperId={paperId}
                        timedMins={COURSES[course].examMins}
                        onStart={(o) => openThsc(p, o)}
                        onContinue={() => openThsc(p, { continueAttempt: true })}
                      />
                    </div>
                  )
                })}
                {list.length > limit && (
                  <button className="ghost more" onClick={() => setLimit((l) => l + 120)}>
                    Show more ({(list.length - limit).toLocaleString()} left)
                  </button>
                )}
              </div>
              {!list.length && (
                <div className="empty-state">
                  <Icon name="search" size={28} />
                  <h3>No papers match</h3>
                  <p className="muted small">Try clearing school, year, or “In library only” — or open the packed Library desk.</p>
                  <button type="button" className="ghost" onClick={() => setTopTab('library')}>
                    Open Library
                  </button>
                </div>
              )}
            </>
          )}
          <p className="muted small">Packed THSC papers open from the Gradient library; others still open in THSC’s viewer.</p>
        </div>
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
                <StartContinue
                  paperId={`local:${d.id}`}
                  onStart={() => openLocal(d)}
                  onContinue={() => openLocal(d, { continueAttempt: true })}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'drive' && (
        <div className="papers-panel">
          <div className="muted small listcount">
            {driveItems.length} link{driveItems.length === 1 ? '' : 's'} from {packs.map((p) => p.name).join(', ') || 'your packs'}. Prefer the Library desk for packed Drive maths.
          </div>
          {!driveItems.length ? (
            <div className="empty-state">
              <Icon name="drive" size={28} />
              <h3>No Drive links on this device</h3>
              <p className="muted small">Packed Drive maths already live under Library · Drive maths.</p>
              <button type="button" className="ghost" onClick={() => { setTopTab('library'); setLibSource('drive') }}>
                Open Library · Drive
              </button>
            </div>
          ) : (
            <div className="paper-results">
              {driveItems.map((it) => (
                <div key={it.id} className="paper-card">
                  <div className="paper-card-top">
                    <span className={`tag kind-${it.kind}`}>{it.kind}</span>
                    <div className="paper-title">
                      {it.title}
                      <span className="tag ok">Drive</span>
                      {it.folder && <span className="muted small"> · {it.folder}</span>}
                    </div>
                    <span className="grow" />
                    <LogButton id={`drive:${it.id}`} outOf={COURSES[course].examMarks} />
                  </div>
                  <StartContinue
                    paperId={`drive:${it.id}`}
                    onStart={() => openDrive(it, driveItems)}
                    onContinue={() => openDrive(it, driveItems, { continueAttempt: true })}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
