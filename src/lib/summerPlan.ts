// Week 1–2 summer checklist, pre-seeded with Jayden's 2U / 3U / 4U priorities.
import type { CourseId } from './types'

export type SummerWeek = 1 | 2

export type SummerItem = {
  id: string
  week: SummerWeek
  title: string
  note?: string
  course?: CourseId | 'ALL'
  done: boolean
  seeded?: boolean
}

export const SUMMER_SEED: Omit<SummerItem, 'done'>[] = [
  {
    id: 'seed-vectors-ch9',
    week: 1,
    title: 'Vectors Ch 9',
    note: 'Term 4 lock-in',
    course: 'ME1',
    seeded: true,
  },
  {
    id: 'seed-induction',
    week: 1,
    title: 'Induction',
    note: 'Term 4 lock-in',
    course: 'ME1',
    seeded: true,
  },
  {
    id: 'seed-combinatorics',
    week: 1,
    title: 'Combinatorics',
    note: 'Term 4 lock-in',
    course: 'ME1',
    seeded: true,
  },
  {
    id: 'seed-3u-errors',
    week: 1,
    title: '3U Error Questions clearance',
    note: 'Clear every open 3U error before Week 2',
    course: 'ME1',
    seeded: true,
  },
  {
    id: 'seed-diff-logs',
    week: 2,
    title: 'Diff of Logs & Exponentials',
    note: 'Differentiation of logarithmic and exponential functions',
    course: 'MA',
    seeded: true,
  },
  {
    id: 'seed-4u-cx-proofs-1',
    week: 2,
    title: '4U Complex Numbers & Proofs Pt 1',
    course: 'ME2',
    seeded: true,
  },
  {
    id: 'seed-4u-proofs-2',
    week: 2,
    title: '4U Proofs Pt 2 Inequalities',
    course: 'ME2',
    seeded: true,
  },
]

export function seedSummerPlan(): SummerItem[] {
  return SUMMER_SEED.map((item) => ({ ...item, done: false }))
}

export function newSummerId(): string {
  return `sp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function summerProgress(items: SummerItem[]) {
  const done = items.filter((i) => i.done).length
  return { done, total: items.length, pct: items.length ? done / items.length : 0 }
}
