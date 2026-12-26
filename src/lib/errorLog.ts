// Manual error log for wrong HSC questions (papers, trials, homework).
// Distinct from the auto Mistakes list, which is filled by practice attempts.
import type { CourseId } from './types'

export const ERROR_TYPES = ['concept', 'setup-reading', 'calculation', 'incomplete', 'exam technique', 'time'] as const
export type ErrorType = (typeof ERROR_TYPES)[number]

export const ERROR_TYPE_LABEL: Record<ErrorType, string> = {
  concept: 'Concept',
  'setup-reading': 'Setup / reading',
  calculation: 'Calculation',
  incomplete: 'Incomplete',
  'exam technique': 'Exam technique',
  time: 'Time',
}

export const ERROR_TOPICS = [
  'Vectors',
  'Induction',
  'Combinatorics',
  'Complex Numbers',
  'Proofs',
  'Calculus',
  'Logs & Exponentials',
  'Trigonometry',
  'Functions',
  'Probability',
  'Mechanics',
  'Other',
] as const
export type ErrorTopic = (typeof ERROR_TOPICS)[number]

export const COURSE_LABEL: Record<CourseId, string> = {
  MA: '2U Advanced',
  ME1: '3U Extension 1',
  ME2: '4U Extension 2',
}

export type ErrorLogEntry = {
  id: string
  t: number
  course: CourseId
  topic: string
  errorType: ErrorType
  question: string
  note?: string
  resolved: boolean
}

export type ErrorLogFilter = {
  course?: CourseId | 'all'
  topic?: string | 'all'
  errorType?: ErrorType | 'all'
  status?: 'all' | 'open' | 'resolved'
}

export function isErrorType(v: string): v is ErrorType {
  return (ERROR_TYPES as readonly string[]).includes(v)
}

export function newErrorId(): string {
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function filterErrorLog(entries: ErrorLogEntry[], f: ErrorLogFilter): ErrorLogEntry[] {
  return entries.filter((e) => {
    if (f.course && f.course !== 'all' && e.course !== f.course) return false
    if (f.topic && f.topic !== 'all' && e.topic !== f.topic) return false
    if (f.errorType && f.errorType !== 'all' && e.errorType !== f.errorType) return false
    if (f.status === 'open' && e.resolved) return false
    if (f.status === 'resolved' && !e.resolved) return false
    return true
  })
}

export function countBy<K extends string>(entries: ErrorLogEntry[], key: (e: ErrorLogEntry) => K): { key: K; n: number }[] {
  const map = new Map<K, number>()
  for (const e of entries) map.set(key(e), (map.get(key(e)) ?? 0) + 1)
  return [...map.entries()]
    .map(([k, n]) => ({ key: k, n }))
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
}

export function summariseErrorLog(entries: ErrorLogEntry[]) {
  const open = entries.filter((e) => !e.resolved)
  return {
    total: entries.length,
    open: open.length,
    resolved: entries.length - open.length,
    byType: countBy(open, (e) => e.errorType),
    byTopic: countBy(open, (e) => e.topic),
  }
}
