// Shared Study plan seam (Cycle 5) — 3 skills + 1 paper.
// Lane A owns the paper pick. Home / Insights (Lane B) can import without owning Papers.
import nesa from '../data/nesa-papers.json'
import { COURSES } from '../data/syllabus'
import { priorities } from './adaptive'
import { paperItems } from './analysis'
import type { CourseId, SkillState } from './types'
import { peekLastPaperAttempt } from './paperAttempts'

export type StudyPlanSkill = {
  id: string
  name: string
  area: string
  mastery: number
}

export type StudyPlanPaper = {
  paperId: string
  title: string
  year: number
  course: CourseId
  timedMins: number
  /** Deep link into Papers For you */
  href: string
}

export type StudyPlan = {
  updated: number
  skills: StudyPlanSkill[]
  paper: StudyPlanPaper | null
  continuePaper: { paperId: string; title: string; updated: number } | null
}

type NesaRow = { c: CourseId; y: number; paper: string; mg: string }

/** Build a calm “this session” plan from mastery + NESA years. Pure — no React. */
export function buildStudyPlan(course: CourseId, states: Record<string, SkillState>): StudyPlan {
  const weak = priorities(course, states)
    .filter((p) => p.mastery < 0.65)
    .slice(0, 3)
    .map((p) => ({
      id: p.skill.id,
      name: p.skill.name,
      area: p.skill.area,
      mastery: p.mastery,
    }))

  const weakAreas = new Set(weak.map((w) => w.area))
  const rows = (nesa as NesaRow[]).filter((p) => p.c === course)
  let best: { p: NesaRow; score: number } | null = null
  for (const p of rows) {
    const examined = paperItems(course, String(p.y))
    let score = (p.y - 2010) * 0.15
    if (examined.length) score += 2
    for (const it of examined) {
      for (const code of it.c ?? []) {
        // boost overlap with weak skill areas when analysis codes map loosely
        if (weakAreas.size && [...weakAreas].some((a) => a.includes(code) || code.includes(a.slice(0, 4)))) {
          score += 0.4
        }
      }
    }
    if (!best || score > best.score) best = { p, score }
  }

  const paper: StudyPlanPaper | null = best
    ? {
        paperId: `nesa:${course}:${best.p.y}`,
        title: `${best.p.y} HSC ${COURSES[course].name}`,
        year: best.p.y,
        course,
        timedMins: COURSES[course].examMins,
        href: 'papers?tab=smart',
      }
    : null

  return {
    updated: Date.now(),
    skills: weak,
    paper,
    continuePaper: peekLastPaperAttempt(),
  }
}
