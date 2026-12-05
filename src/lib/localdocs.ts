// On-device paper & resource library. Blobs live in IndexedDB only — never in git.
import { get as idbGet, set as idbSet, del as idbDel, keys as idbKeys } from 'idb-keyval'
import type { CourseId } from './types'

export type LocalKind = 'exam' | 'solutions' | 'resource' | 'notes'
export type LocalDocMeta = {
  id: string
  title: string
  kind: LocalKind
  course: CourseId | 'ALL'
  topics: string[]
  /** Pair exam ↔ solutions */
  pairId?: string
  source: 'upload' | 'nesa-cache' | 'url-cache'
  sourceUrl?: string
  mime: string
  size: number
  added: number
}

const META = 'gradient.localdocs.meta'
const blobKey = (id: string) => `gradient.localdoc.${id}`

let metaCache: LocalDocMeta[] | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function onLocalDocsChange(l: () => void): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export async function listLocalDocs(): Promise<LocalDocMeta[]> {
  if (!metaCache) metaCache = ((await idbGet(META)) as LocalDocMeta[] | undefined) ?? []
  return metaCache
}

async function saveMeta(list: LocalDocMeta[]) {
  metaCache = list
  await idbSet(META, list)
  emit()
}

function uid() {
  return `ld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export async function addLocalFile(
  file: File | Blob,
  opts: { title: string; kind: LocalKind; course?: CourseId | 'ALL'; topics?: string[]; pairId?: string; source?: LocalDocMeta['source']; sourceUrl?: string },
): Promise<LocalDocMeta> {
  const id = uid()
  const buf = await file.arrayBuffer()
  const meta: LocalDocMeta = {
    id,
    title: opts.title,
    kind: opts.kind,
    course: opts.course ?? 'ALL',
    topics: opts.topics ?? [],
    pairId: opts.pairId,
    source: opts.source ?? 'upload',
    sourceUrl: opts.sourceUrl,
    mime: file.type || 'application/pdf',
    size: buf.byteLength,
    added: Date.now(),
  }
  await idbSet(blobKey(id), buf)
  const list = await listLocalDocs()
  await saveMeta([meta, ...list])
  return meta
}

/** Cache a remote PDF the student opened (e.g. NESA) for local/offline viewing. */
export async function cacheRemotePdf(
  url: string,
  opts: { title: string; kind: LocalKind; course: CourseId | 'ALL'; topics?: string[] },
): Promise<LocalDocMeta | null> {
  const existing = (await listLocalDocs()).find((d) => d.sourceUrl === url)
  if (existing) return existing
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size < 1000) return null
    return addLocalFile(blob, {
      ...opts,
      source: opts.title.toLowerCase().includes('nesa') || url.includes('nsw.gov.au') ? 'nesa-cache' : 'url-cache',
      sourceUrl: url,
    })
  } catch {
    return null
  }
}

export async function getLocalBlob(id: string): Promise<Blob | null> {
  const buf = (await idbGet(blobKey(id))) as ArrayBuffer | undefined
  if (!buf) return null
  const meta = (await listLocalDocs()).find((d) => d.id === id)
  return new Blob([buf], { type: meta?.mime || 'application/pdf' })
}

export async function getLocalObjectUrl(id: string): Promise<string | null> {
  const blob = await getLocalBlob(id)
  if (!blob) return null
  return URL.createObjectURL(blob)
}

export async function removeLocalDoc(id: string) {
  await idbDel(blobKey(id))
  const list = (await listLocalDocs()).filter((d) => d.id !== id)
  await saveMeta(list)
}

export async function pairLocalDocs(examId: string, solutionsId: string) {
  const list = await listLocalDocs()
  const next = list.map((d) => {
    if (d.id === examId) return { ...d, pairId: solutionsId, kind: d.kind === 'resource' ? 'exam' : d.kind }
    if (d.id === solutionsId) return { ...d, pairId: examId, kind: 'solutions' as const }
    return d
  })
  await saveMeta(next)
}

export async function updateLocalDoc(id: string, patch: Partial<Pick<LocalDocMeta, 'title' | 'kind' | 'course' | 'topics' | 'pairId'>>) {
  const list = await listLocalDocs()
  await saveMeta(list.map((d) => (d.id === id ? { ...d, ...patch } : d)))
}

export async function localLibraryBytes(): Promise<number> {
  const list = await listLocalDocs()
  return list.reduce((a, d) => a + d.size, 0)
}

/** Drop orphaned blob keys (defensive). */
export async function pruneOrphanBlobs() {
  const list = await listLocalDocs()
  const keep = new Set(list.map((d) => blobKey(d.id)))
  const all = await idbKeys()
  for (const k of all) {
    const key = String(k)
    if (key.startsWith('gradient.localdoc.') && !keep.has(key)) await idbDel(key)
  }
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}
