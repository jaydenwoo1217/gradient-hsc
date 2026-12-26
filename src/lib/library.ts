// Repo-hosted paper/resource library (public/library/manifest.json).
// Served same-origin by Vite; PDFs stay out of the JS bundle.
import type { CourseId } from './types'

export type LibraryKind = 'exam' | 'solutions' | 'resource' | 'notes'
export type LibrarySource = 'nesa' | 'thsc' | 'drive'

export type LibraryItem = {
  id: string
  title: string
  course: CourseId | 'ALL'
  kind: LibraryKind | string
  source: LibrarySource | string
  year?: number | null
  school?: string
  path: string
  bytes?: number
  pairHint?: string
  hasSolutions?: boolean
  folder?: string
  topics?: string[]
  viewno?: string
  /** THSC catalogue kind: hsc | trial | task */
  paperType?: string
}

export type LibraryManifest = {
  version: number
  updated: string | null
  items: LibraryItem[]
}

let cache: LibraryManifest | null = null

/**
 * GitHub LFS media root for production PDFs.
 * The library is ~1.6GB — too large for a GitHub Pages artifact — so prod loads
 * PDFs from the repo's LFS CDN (CORS-enabled) while the manifest stays same-origin.
 */
const GITHUB_LIBRARY_MEDIA =
  'https://media.githubusercontent.com/media/jaydenwoo1217/gradient-hsc/main/public/'

function libraryRelPath(path: string): string {
  return path.replace(/^\//, '')
}

/** GitHub LFS media URL for a packed library PDF. */
export function libraryMediaUrl(path: string): string {
  const rel = libraryRelPath(path)
  const underPublic = rel.includes('library/') ? rel.slice(rel.indexOf('library/')) : `library/${rel}`
  return `${GITHUB_LIBRARY_MEDIA}${underPublic}`
}

/** Resolve a library path for GitHub Pages (`base: './'`) and local preview. */
export function libraryAssetUrl(path: string): string {
  if (!path) return path
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) return path
  const rel = libraryRelPath(path)
  // Packed PDFs live in Git LFS. Pages artifacts keep pointer stubs, and a local
  // checkout without `git lfs pull` does too — always use the media CDN for PDFs.
  if (/\.pdf$/i.test(rel)) return libraryMediaUrl(rel)
  // BASE_URL is './' on Pages — resolve against the current document so /gradient-hsc/ works
  try {
    return new URL(rel, new URL(import.meta.env.BASE_URL || './', window.location.href)).href
  } catch {
    return rel
  }
}

function bytesLookLikePdf(buf: ArrayBuffer): boolean {
  const u = new Uint8Array(buf)
  let i = 0
  while (i < u.length && (u[i] === 0x20 || u[i] === 0x0a || u[i] === 0x0d || u[i] === 0x09)) i++
  return u[i] === 0x25 && u[i + 1] === 0x50 && u[i + 2] === 0x44 && u[i + 3] === 0x46
}

function hostedLibraryPdfPath(src: string): string | null {
  try {
    const u = new URL(src, typeof window === 'undefined' ? 'http://local.invalid/' : window.location.href)
    const idx = u.pathname.indexOf('/library/')
    if (idx >= 0 && /\.pdf$/i.test(u.pathname)) return u.pathname.slice(idx + 1)
  } catch {
    /* ignore */
  }
  if (/^library\/.+\.pdf$/i.test(src)) return src
  return null
}

async function fetchPdfBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not download PDF (${res.status})`)
  return res.arrayBuffer()
}

/**
 * Load a hosted or local PDF as real bytes.
 * Retries the GitHub media CDN when the first response is an LFS pointer or not a PDF.
 */
export async function loadPdfBytes(src: string | ArrayBuffer): Promise<ArrayBuffer> {
  if (src instanceof ArrayBuffer) {
    if (!bytesLookLikePdf(src)) throw new Error('This file is not a readable PDF.')
    return src
  }
  const first = await fetchPdfBytes(src)
  if (bytesLookLikePdf(first)) return first
  const hosted = hostedLibraryPdfPath(src)
  if (hosted) {
    const media = libraryMediaUrl(hosted)
    if (media !== src) {
      const retry = await fetchPdfBytes(media)
      if (bytesLookLikePdf(retry)) return retry
    }
  }
  throw new Error('This library file is not a readable PDF.')
}

export async function loadLibraryManifest(force = false): Promise<LibraryManifest> {
  if (cache && !force) return cache
  try {
    const res = await fetch(`${libraryAssetUrl('library/manifest.json')}${force ? `?t=${Date.now()}` : ''}`)
    if (!res.ok) throw new Error(String(res.status))
    cache = (await res.json()) as LibraryManifest
  } catch {
    cache = { version: 1, updated: null, items: [] }
  }
  return cache
}

export function libraryBySource(items: LibraryItem[], source: LibrarySource) {
  return items.filter((i) => i.source === source)
}

/** Human label for a packed source. Uses only the source already on the item. */
export function sourceLabel(source: string | undefined | null): string {
  if (source === 'nesa') return 'NESA'
  if (source === 'thsc') return 'School trial'
  if (source === 'drive') return 'Drive'
  if (!source) return 'Library'
  return source
}

export function courseLabel(course: string | undefined | null): string {
  if (course === 'MA') return 'Advanced'
  if (course === 'ME1') return 'Extension 1'
  if (course === 'ME2') return 'Extension 2'
  if (course === 'ALL') return 'All courses'
  return course || ''
}

export function isSolutionsItem(it: LibraryItem): boolean {
  if (it.kind === 'solutions') return true
  if (it.kind === 'exam' || it.kind === 'notes' || it.kind === 'resource') return false
  return /solutions?|marking|guidelines?|answers?/i.test(`${it.kind} ${it.title}`)
}

/**
 * Shelf used for next/previous paper.
 * NESA: one shelf per course (one official paper per year).
 * School trial: one shelf per course + year.
 * Drive: one shelf per course + folder already on the item.
 */
export function catalogueGroupKey(it: {
  source: string
  course: string
  year?: number | null
  folder?: string | null
}): string {
  if (it.source === 'thsc') return `thsc:${it.course}:${it.year ?? 'noyear'}`
  if (it.source === 'drive') return `drive:${it.course}:${it.folder || 'files'}`
  if (it.source === 'nesa') return `nesa:${it.course}`
  return `${it.source}:${it.course}`
}

export function catalogueGroupLabel(it: {
  source: string
  course: string
  year?: number | null
  folder?: string | null
}): string {
  const src = sourceLabel(it.source)
  const course = courseLabel(it.course)
  if (it.source === 'thsc') return [src, course, it.year ?? null].filter(Boolean).join(' · ')
  if (it.source === 'drive') return [src, course, it.folder || null].filter(Boolean).join(' · ')
  return [src, course].filter(Boolean).join(' · ')
}

export type CatalogueEntry = {
  id: string
  item: LibraryItem
  solutions?: LibraryItem
  title: string
  course: CourseId | 'ALL'
  source: string
  sourceLabel: string
  year: number | null
  school: string | null
  folder: string | null
  paperType: string | null
  kind: string
  hasSolutions: boolean
  combinedSolutions: boolean
  groupKey: string
  groupLabel: string
}

function paperTypeOf(it: LibraryItem): string | null {
  if (it.paperType) return it.paperType
  const m = it.path?.match(/\/thsc\/[^/]+\/(hsc|trial|task)\//i)
  return m?.[1]?.toLowerCase() ?? null
}

function makeEntry(it: LibraryItem, solutions?: LibraryItem): CatalogueEntry {
  const combined = Boolean(it.hasSolutions) && !solutions
  return {
    id: it.id,
    item: it,
    solutions,
    title: it.title,
    course: it.course,
    source: it.source,
    sourceLabel: sourceLabel(it.source),
    year: it.year ?? null,
    school: it.school ?? null,
    folder: it.folder ?? null,
    paperType: paperTypeOf(it),
    kind: it.kind,
    hasSolutions: Boolean(solutions) || Boolean(it.hasSolutions),
    combinedSolutions: combined,
    groupKey: catalogueGroupKey(it),
    groupLabel: catalogueGroupLabel(it),
  }
}

const SOURCE_ORDER: Record<string, number> = { nesa: 0, thsc: 1, drive: 2 }

/** Pair exam + solutions when the packed data already has both. Hide the solutions file as its own card. */
export function buildCatalogue(items: LibraryItem[]): CatalogueEntry[] {
  const used = new Set<string>()
  const entries: CatalogueEntry[] = []
  const primaries = items.filter((it) => !isSolutionsItem(it))
  for (const it of primaries) {
    const pair = findLibraryPair(items, it)
    const sol = pair && isSolutionsItem(pair) && pair.path !== it.path ? pair : undefined
    used.add(it.id)
    if (sol) used.add(sol.id)
    entries.push(makeEntry(it, sol))
  }
  for (const it of items) {
    if (used.has(it.id)) continue
    entries.push(makeEntry(it))
    used.add(it.id)
  }
  return entries.sort((a, b) => {
    const sa = SOURCE_ORDER[a.source] ?? 9
    const sb = SOURCE_ORDER[b.source] ?? 9
    if (sa !== sb) return sa - sb
    if (a.course !== b.course) return String(a.course).localeCompare(String(b.course))
    const ya = a.year ?? -1
    const yb = b.year ?? -1
    if (ya !== yb) return yb - ya
    const folder = (a.folder ?? '').localeCompare(b.folder ?? '')
    if (folder) return folder
    const school = (a.school ?? '').localeCompare(b.school ?? '')
    if (school) return school
    return a.title.localeCompare(b.title)
  })
}

export function catalogueNeighbours(entries: CatalogueEntry[], id: string): {
  prev?: CatalogueEntry
  next?: CatalogueEntry
  index: number
  group: CatalogueEntry[]
} {
  const current = entries.find((e) => e.id === id || e.solutions?.id === id)
  if (!current) return { index: -1, group: [] }
  const group = entries.filter((e) => e.groupKey === current.groupKey)
  const index = group.findIndex((e) => e.id === current.id)
  return {
    prev: index > 0 ? group[index - 1] : undefined,
    next: index >= 0 && index < group.length - 1 ? group[index + 1] : undefined,
    index,
    group,
  }
}

export function findLibraryPair(items: LibraryItem[], item: LibraryItem): LibraryItem | undefined {
  if (item.pairHint) {
    const byHint = items.find((i) => i.id === item.pairHint)
    if (byHint) return byHint
  }
  // NESA-style pair: same id stem with exam↔solutions
  if (item.id.includes('-exam')) {
    return items.find((i) => i.id === item.id.replace(/-exam$/, '-solutions'))
  }
  if (item.id.includes('-solutions')) {
    return items.find((i) => i.id === item.id.replace(/-solutions$/, '-exam'))
  }
  // Title / filename heuristic for Drive packs (handles 01_Vectors ↔ 01_Vectors_Solutions)
  const normalize = (t: string) =>
    t
      .toLowerCase()
      .replace(/\.(pdf)$/i, '')
      .replace(/[_\-]+/g, ' ')
      .replace(/\b(solutions?|marking(?:\s+guidelines?)?|answers?|exam|paper|final|guidelines?)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  const stem = normalize(item.title)
  const itemIsSol = /sol|mark|guideline|answer/i.test(`${item.kind} ${item.title}`)
  return items.find((i) => {
    if (i.id === item.id || i.course !== item.course) return false
    if (item.folder && i.folder && item.folder !== i.folder && !i.folder.startsWith(item.folder) && !item.folder.startsWith(i.folder)) {
      // allow sibling folders like revision vs revision/individual when stems match
      if (!normalize(i.title) || normalize(i.title) !== stem) return false
    }
    const otherIsSol = /sol|mark|guideline|answer/i.test(`${i.kind} ${i.title}`)
    return normalize(i.title) === stem && otherIsSol !== itemIsSol
  })
}

export function guessLibraryKind(name: string): LibraryKind {
  if (/sol|mark|guideline|answer/i.test(name)) return 'solutions'
  if (/note|booklet|summary|revision/i.test(name)) return 'notes'
  if (/resource|worksheet|homework|enrichment/i.test(name)) return 'resource'
  return 'exam'
}

function slug(s: string) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

/** Resolve a THSC catalogue row to a packed library item (viewno id or path heuristics). */
export function findHostedThsc(
  items: LibraryItem[],
  p: { c: CourseId; k: string; t: string; v: string | number; y: number | null; s: string },
): LibraryItem | undefined {
  const id = `thsc-${p.v}-${slug(p.t)}`
  const byId = items.find((i) => i.id === id)
  if (byId) return byId
  const schoolSlug = slug(p.s || '')
  const titleSlug = slug(p.t || '')
  const pool = items.filter((i) => {
    if (i.source !== 'thsc' || i.course !== p.c) return false
    if (p.y && i.year && i.year !== p.y) return false
    if (p.k && i.path && !i.path.includes(`/thsc/${p.c}/${p.k}/`)) return false
    return true
  })
  const scored = pool
    .map((i) => {
      const pathSlug = slug(i.path)
      const nameSlug = slug(`${i.school ?? ''} ${i.title}`)
      let score = 0
      if (schoolSlug && (pathSlug.includes(schoolSlug) || nameSlug.includes(schoolSlug))) score += 5
      if (titleSlug && (pathSlug.includes(titleSlug.slice(0, 20)) || nameSlug.includes(titleSlug.slice(0, 20)))) score += 3
      if (i.viewno && String(i.viewno) === String(p.v)) score += 10
      return { i, score }
    })
    .filter((x) => x.score >= 5)
    .sort((a, b) => b.score - a.score)
  return scored[0]?.i
}
