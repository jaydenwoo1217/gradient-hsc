// Persist practice writing ink on-device (IndexedDB). Keyed by question/attempt id.
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'

export type StoredPt = { x: number; y: number; p: number }
export type StoredStroke = {
  pts: StoredPt[]
  color: string
  w: number
  tool: 'pen' | 'highlighter'
}

export type InkSnapshot = {
  pages: number
  strokes: StoredStroke[]
  updated: number
}

const keyOf = (id: string) => `gradient.ink.${id}`

export async function loadInk(id: string): Promise<InkSnapshot | null> {
  if (!id) return null
  try {
    return ((await idbGet(keyOf(id))) as InkSnapshot | undefined) ?? null
  } catch {
    return null
  }
}

export async function saveInk(id: string, snap: Omit<InkSnapshot, 'updated'>): Promise<void> {
  if (!id) return
  try {
    await idbSet(keyOf(id), { ...snap, updated: Date.now() } satisfies InkSnapshot)
  } catch {
    /* quota / private mode — writing still works in-memory */
  }
}

export async function clearInk(id: string): Promise<void> {
  if (!id) return
  try {
    await idbDel(keyOf(id))
  } catch {
    /* ignore */
  }
}
