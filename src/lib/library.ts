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

/** Resolve a library path for GitHub Pages (`base: './'`) and local preview. */
export function libraryAssetUrl(path: string): string {
  if (!path) return path
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) return path
  const rel = path.replace(/^\//, '')
  // Prod: real LFS PDFs via GitHub media (Pages deploy keeps pointer stubs only)
  if (import.meta.env.PROD && /\.pdf$/i.test(rel)) {
    const underPublic = rel.startsWith('library/') ? rel : `library/${rel}`
    return `${GITHUB_LIBRARY_MEDIA}${underPublic}`
  }
  // BASE_URL is './' on Pages — resolve against the current document so /gradient-hsc/ works
  try {
    return new URL(rel, new URL(import.meta.env.BASE_URL || './', window.location.href)).href
  } catch {
    return rel
  }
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
