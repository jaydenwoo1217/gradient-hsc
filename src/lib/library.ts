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
}

export type LibraryManifest = {
  version: number
  updated: string | null
  items: LibraryItem[]
}

let cache: LibraryManifest | null = null

export async function loadLibraryManifest(force = false): Promise<LibraryManifest> {
  if (cache && !force) return cache
  try {
    const res = await fetch(`/library/manifest.json?t=${force ? Date.now() : '1'}`)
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
