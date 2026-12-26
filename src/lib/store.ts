// Local-first persistence. Everything lives on the student's device:
// small state in localStorage, question banks in IndexedDB.
import { useSyncExternalStore } from 'react'
import { get as idbGet, set as idbSet } from 'idb-keyval'
import type { Attempt, CourseId, Question, SkillState } from './types'
import type { ErrorLogEntry } from './errorLog'
import { seedSummerPlan, type SummerItem } from './summerPlan'

export type Settings = {
  apiKey: string
  model: string
  baseURL: string
  aiMix: number // fraction of practice questions written fresh by Claude (when a key is set)
  pencilOnly: boolean
  theme: 'auto' | 'light' | 'dark'
}
export type Profile = {
  name: string
  course: CourseId
  examDate: string // ISO date of HSC exam / next assessment
  goal: number // target exam %
  onboarded: boolean
}
export type PaperLog = { score?: number; outOf?: number; t: number; note?: string }
export type PackItem = { id: string; title: string; folder?: string; course: 'MA' | 'ME1' | 'ME2' | 'ALL'; kind: string; url: string; modified?: string }
export type Pack = { name: string; created?: string; items: PackItem[] }
export type RecallCard = { box: number; due: number; seen: number; right: number }
export type Mistake = { qid: string; t: number; skill: string; note?: string; error?: string; resolved?: boolean }

type State = {
  settings: Settings
  profile: Profile
  skills: Record<string, SkillState>
  attempts: Attempt[]
  mistakes: Mistake[]
  paperLog: Record<string, PaperLog>
  packs: Pack[]
  recall: Record<string, RecallCard>
  /** Syllabus mind-map checkpoints — skill ids the student has ticked as done */
  checkpoints: Record<string, boolean>
  /** Manual error log (papers / trials / homework), stored on this device */
  errorLog: ErrorLogEntry[]
  /** Week 1–2 summer checklist. Missing on first load → seeded. Empty array is kept. */
  summerPlan: SummerItem[]
}

const DEFAULTS: State = {
  settings: { apiKey: '', model: 'claude-opus-5-5', baseURL: '', aiMix: 0.25, pencilOnly: false, theme: 'dark' },
  profile: { name: '', course: 'ME1', examDate: '2027-10-20', goal: 90, onboarded: false },
  skills: {},
  attempts: [],
  mistakes: [],
  paperLog: {},
  packs: [],
  recall: {},
  checkpoints: {},
  errorLog: [],
  summerPlan: seedSummerPlan(),
}

const KEY = 'gradient.v1'
function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULTS)
    const s = JSON.parse(raw)
    return {
      ...structuredClone(DEFAULTS),
      ...s,
      settings: { ...DEFAULTS.settings, ...s.settings },
      profile: { ...DEFAULTS.profile, ...s.profile },
      errorLog: Array.isArray(s.errorLog) ? s.errorLog : [],
      summerPlan: Array.isArray(s.summerPlan) ? s.summerPlan : seedSummerPlan(),
    }
  } catch {
    return structuredClone(DEFAULTS)
  }
}

let state: State = load()
const listeners = new Set<() => void>()
function emit() {
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export const store = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  update(fn: (s: State) => Partial<State>) {
    state = { ...state, ...fn(state) }
    emit()
  },
  setSettings(p: Partial<Settings>) {
    store.update((s) => ({ settings: { ...s.settings, ...p } }))
  },
  setProfile(p: Partial<Profile>) {
    store.update((s) => ({ profile: { ...s.profile, ...p } }))
  },
  toggleCheckpoint(skillId: string, on?: boolean) {
    store.update((s) => {
      const next = { ...s.checkpoints }
      const want = on ?? !next[skillId]
      if (want) next[skillId] = true
      else delete next[skillId]
      return { checkpoints: next }
    })
  },
  setAreaCheckpoints(skillIds: string[], on: boolean) {
    store.update((s) => {
      const next = { ...s.checkpoints }
      for (const id of skillIds) {
        if (on) next[id] = true
        else delete next[id]
      }
      return { checkpoints: next }
    })
  },
  exportJSON(): string {
    const { settings, ...rest } = state
    return JSON.stringify({ app: 'gradient-hsc', version: 1, exported: new Date().toISOString(), ...rest, settings: { ...settings, apiKey: '' } }, null, 2)
  },
  importJSON(text: string) {
    const d = JSON.parse(text)
    if (d.app !== 'gradient-hsc') throw new Error('Not a Gradient progress file')
    state = {
      ...state,
      profile: { ...state.profile, ...d.profile },
      skills: d.skills ?? {},
      attempts: d.attempts ?? [],
      mistakes: d.mistakes ?? [],
      paperLog: d.paperLog ?? state.paperLog,
      recall: d.recall ?? state.recall,
      packs: d.packs ?? state.packs,
      checkpoints: d.checkpoints ?? state.checkpoints,
      errorLog: Array.isArray(d.errorLog) ? d.errorLog : state.errorLog,
      summerPlan: Array.isArray(d.summerPlan) ? d.summerPlan : state.summerPlan,
    }
    emit()
  },
  reset() {
    const settings = state.settings
    state = { ...structuredClone(DEFAULTS), settings, packs: state.packs, summerPlan: seedSummerPlan() }
    emit()
  },
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(state))
}

// ── Question bank (AI-generated and imported questions), IndexedDB
const BANK = 'gradient.bank'
let bankCache: Question[] | null = null
const bankListeners = new Set<() => void>()
export async function getBank(): Promise<Question[]> {
  if (!bankCache) bankCache = ((await idbGet(BANK)) as Question[] | undefined) ?? []
  return bankCache
}
export async function addToBank(qs: Question[]) {
  const b = await getBank()
  const ids = new Set(b.map((q) => q.id))
  bankCache = [...b, ...qs.filter((q) => !ids.has(q.id))]
  await idbSet(BANK, bankCache)
  bankListeners.forEach((l) => l())
}
export async function removeFromBank(pred: (q: Question) => boolean) {
  const b = await getBank()
  bankCache = b.filter((q) => !pred(q))
  await idbSet(BANK, bankCache)
  bankListeners.forEach((l) => l())
}
export const onBankChange = (l: () => void) => {
  bankListeners.add(l)
  return () => bankListeners.delete(l)
}
