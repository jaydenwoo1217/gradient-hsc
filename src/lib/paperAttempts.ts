// Persisted paper desk attempts (ink + panes) — IndexedDB, device-only.
// Lane A / Papers owns this module. InkCanvas serialize API is a shared seam for Lane C.
import { get as idbGet, set as idbSet, del as idbDel, keys as idbKeys } from 'idb-keyval'
import type { InkDocument } from '../components/InkCanvas'

export type PaperAttemptMeta = {
  paperId: string
  title: string
  course?: string
  updated: number
  started: number
  panes?: Array<'exam' | 'solutions' | 'writing'>
  writingFocus?: boolean
  timed?: boolean
  endAt?: number
  hasInk: boolean
}

export type PaperAttempt = PaperAttemptMeta & {
  ink: InkDocument
}

const META = 'gradient.paperAttempts.meta'
const LAST = 'gradient.lastPaperAttempt'
const docKey = (id: string) => `gradient.paperAttempt.${id}`

let metaCache: PaperAttemptMeta[] | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function onPaperAttemptsChange(l: () => void): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

async function loadMeta(): Promise<PaperAttemptMeta[]> {
  if (!metaCache) metaCache = ((await idbGet(META)) as PaperAttemptMeta[] | undefined) ?? []
  return metaCache
}

async function saveMeta(list: PaperAttemptMeta[]) {
  metaCache = list
  await idbSet(META, list)
  emit()
}

export async function listPaperAttempts(): Promise<PaperAttemptMeta[]> {
  const list = await loadMeta()
  return list.slice().sort((a, b) => b.updated - a.updated)
}

export async function getPaperAttempt(paperId: string): Promise<PaperAttempt | null> {
  const doc = (await idbGet(docKey(paperId))) as PaperAttempt | undefined
  return doc ?? null
}

export async function hasPaperAttempt(paperId: string): Promise<boolean> {
  const list = await loadMeta()
  return list.some((m) => m.paperId === paperId && m.hasInk)
}

export async function savePaperAttempt(attempt: PaperAttempt): Promise<void> {
  const meta: PaperAttemptMeta = {
    paperId: attempt.paperId,
    title: attempt.title,
    course: attempt.course,
    updated: Date.now(),
    started: attempt.started,
    panes: attempt.panes,
    writingFocus: attempt.writingFocus,
    timed: attempt.timed,
    endAt: attempt.endAt,
    hasInk: Boolean(attempt.ink?.strokes?.length),
  }
  await idbSet(docKey(attempt.paperId), { ...attempt, ...meta, ink: attempt.ink })
  const list = await loadMeta()
  await saveMeta([meta, ...list.filter((m) => m.paperId !== attempt.paperId)].slice(0, 80))
  try {
    localStorage.setItem(
      LAST,
      JSON.stringify({ paperId: attempt.paperId, title: attempt.title, updated: meta.updated }),
    )
  } catch {
    /* ignore quota */
  }
}

export async function clearPaperAttempt(paperId: string): Promise<void> {
  await idbDel(docKey(paperId))
  const list = await loadMeta()
  await saveMeta(list.filter((m) => m.paperId !== paperId))
}

/** Lane B Home can read this for a “Continue paper” affordance without owning Papers. */
export function peekLastPaperAttempt(): { paperId: string; title: string; updated: number } | null {
  try {
    const raw = localStorage.getItem(LAST)
    return raw ? (JSON.parse(raw) as { paperId: string; title: string; updated: number }) : null
  } catch {
    return null
  }
}

export async function pruneOrphanAttempts(): Promise<void> {
  const list = await loadMeta()
  const allKeys = await idbKeys()
  const want = new Set(list.map((m) => docKey(m.paperId)))
  for (const k of allKeys) {
    if (typeof k === 'string' && k.startsWith('gradient.paperAttempt.') && !want.has(k)) await idbDel(k)
  }
}
