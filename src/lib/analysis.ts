// What the HSC actually examines: marks per topic in every NESA paper 2020–2025,
// read from the official marking-guideline mapping grids.
import data from '../data/hsc-analysis.json'
import { AREAS } from '../data/syllabus'
import type { CourseId } from './types'

type Item = { q: string; m: number; c: string[]; s: number }
const D = data as unknown as {
  source: string
  names: Record<string, string>
  area: Record<string, string>
  courses: Record<CourseId, Record<string, Item[]>>
  summary: Record<CourseId, Record<string, Record<string, number>>>
}

export const analysisSource = D.source
export type Topic = { code: string; name: string; area: string; share: number; byYear: Record<string, number>; total: number; mcq: number }

export function years(course: CourseId): string[] {
  return Object.keys(D.courses[course]).sort()
}

export function yearTotal(course: CourseId, y: string): number {
  return D.courses[course][y].reduce((a, it) => a + it.m, 0)
}

export function topics(course: CourseId): Topic[] {
  const ys = years(course)
  const grand = ys.reduce((a, y) => a + yearTotal(course, y), 0)
  const mcq: Record<string, number> = {}
  for (const y of ys) for (const it of D.courses[course][y]) if (it.s === 1) for (const c of it.c) mcq[c] = (mcq[c] ?? 0) + 1 / it.c.length
  return Object.entries(D.summary[course])
    .map(([code, byYear]) => {
      const total = Object.values(byYear).reduce((a, b) => a + b, 0)
      return { code, name: D.names[code] ?? code, area: D.area[code], share: total / grand, byYear, total, mcq: mcq[code] ?? 0 }
    })
    .sort((a, b) => b.share - a.share)
}

/** Share of the paper's marks that each 2024-syllabus focus area received, on average */
export function areaShares(course: CourseId): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of topics(course)) if (t.area) m.set(t.area, (m.get(t.area) ?? 0) + t.share)
  return m
}

const factorCache = new Map<string, number>()
/** How much the HSC rewards a focus area compared with an average area of its course (1 = average) */
export function examFactor(areaId: string): number {
  if (factorCache.has(areaId)) return factorCache.get(areaId)!
  const area = AREAS.find((a) => a.id === areaId)
  if (!area) return 1
  const shares = areaShares(area.course)
  const n = AREAS.filter((a) => a.course === area.course).length
  const s = shares.get(areaId)
  // Areas with no 2020–25 data (new in the 2024 syllabus, or folded into another topic) count as slightly below average
  const f = s === undefined ? 0.8 : Math.max(0.35, Math.min(2.6, s * n))
  factorCache.set(areaId, f)
  return f
}

/** Questions in a paper, for showing what a given year examined */
export function paperItems(course: CourseId, y: string): Item[] {
  return D.courses[course][y] ?? []
}
export const topicName = (code: string) => D.names[code] ?? code
