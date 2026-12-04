// The adaptive engine.
//
// Each dot-point skill has an ability estimate θ on a logit scale. A question at
// difficulty d has difficulty parameter b_d, and the chance of getting it right
// is σ(θ − b_d) (a one-parameter IRT / Elo model). After every attempt θ moves
// toward the evidence, with a step size that shrinks as evidence accumulates.
//
// On top of that:
//  • difficulty is picked so the student succeeds ~70% of the time (desirable difficulty)
//  • spaced repetition schedules skills for review, with intervals that grow on success
//  • priorities rank skills by exam weight × weakness × uncertainty, plus review due
//    and weak prerequisites (fix the foundation first)
//  • a mark predictor turns abilities into an expected HSC exam mark with a range
import { COURSES, SKILLS, skillById, skillsForCourse, skillsForStudent, type Skill } from '../data/syllabus'
import type { Attempt, CourseId, Difficulty, SkillState } from './types'
import { R } from './rng'
import { examFactor } from './analysis'

export const B: Record<Difficulty, number> = { 1: -1.4, 2: -0.4, 3: 0.6, 4: 1.6 }
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))
export const pCorrect = (theta: number, d: Difficulty) => sigmoid(theta - B[d])
const DAY = 86400000

export const emptySkill = (): SkillState => ({ theta: 0, n: 0, correct: 0, last: 0, interval: 0, streak: 0 })

/** Prior ability for a skill the student hasn't tried: borrow from related evidence */
export function priorTheta(skill: Skill, states: Record<string, SkillState>): number {
  const sameArea = SKILLS.filter((s) => s.area === skill.area && states[s.id]?.n)
  const pre = (skill.pre ?? []).filter((p) => states[p]?.n)
  const pool = [...sameArea.map((s) => states[s.id].theta), ...pre.map((p) => states[p].theta)]
  if (!pool.length) {
    const all = Object.values(states).filter((s) => s.n)
    if (!all.length) return 0
    return (all.reduce((a, s) => a + s.theta, 0) / all.length) * 0.5 - 0.2
  }
  return (pool.reduce((a, b) => a + b, 0) / pool.length) * 0.7
}

export function getState(id: string, states: Record<string, SkillState>): SkillState {
  const s = states[id]
  if (s) return s
  return { ...emptySkill(), theta: priorTheta(skillById.get(id)!, states) }
}

/** Update a skill after an attempt; score in [0, 1] (partial credit allowed) */
export function updateSkill(prev: SkillState | undefined, d: Difficulty, score: number, now = Date.now()): SkillState {
  const s = prev ?? emptySkill()
  const p = pCorrect(s.theta, d)
  const K = Math.max(0.25, 1.1 / Math.sqrt(1 + s.n / 3))
  const theta = Math.max(-4, Math.min(5, s.theta + K * (score - p) * 1.6))
  const good = score >= 0.75
  const interval = good ? Math.min(60, Math.max(1, s.interval * 2.3 + (d >= 3 ? 1 : 0))) : 0.4
  return { theta, n: s.n + 1, correct: s.correct + score, last: now, interval, streak: good ? s.streak + 1 : 0 }
}

/** Mastery = probability of success on an HSC-standard (D3) question */
export const mastery = (s: SkillState) => pCorrect(s.theta, 3)

export function chooseDifficulty(s: SkillState, seed: number, target = 0.7): Difficulty {
  const r = new R(seed)
  const ds: Difficulty[] = [1, 2, 3, 4]
  let best: Difficulty = 1
  let bestGap = 9
  for (const d of ds) {
    const gap = Math.abs(pCorrect(s.theta, d) - target)
    if (gap < bestGap) {
      bestGap = gap
      best = d
    }
  }
  // occasional stretch question, and occasional consolidation
  if (r.chance(0.18) && best < 4) best = (best + 1) as Difficulty
  else if (r.chance(0.08) && best > 1) best = (best - 1) as Difficulty
  return best
}

export type Priority = { skill: Skill; score: number; mastery: number; reason: string; due: boolean; n: number }

export function priorities(course: CourseId, states: Record<string, SkillState>, now = Date.now()): Priority[] {
  const skills = skillsForStudent(course)
  const out: Priority[] = skills.map((sk) => {
    const st = getState(sk.id, states)
    const m = mastery(st)
    const unc = 1 / Math.sqrt(1 + st.n)
    const due = st.n > 0 && now - st.last > st.interval * DAY
    // extension courses weight their own content higher than assumed Advanced content
    // ...and topics the HSC gives more marks to (NESA papers 2020–25) count for more
    const w = (sk.weight ?? 1) * (0.5 + 0.5 * examFactor(sk.area))
    let score = w * (1 - m) * (0.7 + 0.6 * unc)
    if (due) score += 0.25 * w
    let reason = st.n === 0 ? 'Not started yet' : due ? `Due for review (${Math.round(m * 100)}%)` : `Mastery ${Math.round(m * 100)}%`
    if (st.n > 0 && m < 0.45) reason = `Weak area (${Math.round(m * 100)}%)`
    return { skill: sk, score, mastery: m, reason, due, n: st.n }
  })
  // boost weak prerequisites of weak skills
  const bySkill = new Map(out.map((p) => [p.skill.id, p]))
  for (const p of out) {
    if (p.mastery > 0.55 || !p.n) continue
    for (const pre of p.skill.pre ?? []) {
      const q = bySkill.get(pre)
      if (q && q.mastery < 0.6) {
        q.score += 0.3 * (p.skill.weight ?? 1)
        q.reason = `Foundation for "${p.skill.name}"`
      }
    }
  }
  return out.sort((a, b) => b.score - a.score)
}

/** Pick the next skill to practise: sample from the top priorities (softmax) */
export function pickSkill(course: CourseId, states: Record<string, SkillState>, seed: number, allowed?: (id: string) => boolean): Skill | null {
  const ps = priorities(course, states).filter((p) => !allowed || allowed(p.skill.id)).slice(0, 8)
  if (!ps.length) return null
  const r = new R(seed)
  const ws = ps.map((p) => Math.exp(p.score * 3))
  let x = r.next() * ws.reduce((a, b) => a + b, 0)
  for (let i = 0; i < ps.length; i++) {
    x -= ws[i]
    if (x <= 0) return ps[i].skill
  }
  return ps[0].skill
}

const MIX: [Difficulty, number][] = [
  [1, 0.15],
  [2, 0.35],
  [3, 0.35],
  [4, 0.15],
]

export type Prediction = { mark: number; lo: number; hi: number; outOf: number; coverage: number; pct: number }

/** Expected mark on the HSC paper for `course` (that paper's own content), with a ~95% range */
export function predict(course: CourseId, states: Record<string, SkillState>): Prediction {
  const skills = skillsForCourse(course)
  // Extension papers also assume knowledge of the lower course; blend it in lightly
  const assumed = course === 'ME1' ? skillsForCourse('MA') : course === 'ME2' ? skillsForCourse('ME1') : []
  let W = 0
  let E = 0
  let V = 0
  let seen = 0
  const add = (sk: Skill, scale: number) => {
    const st = getState(sk.id, states)
    const w = (sk.weight ?? 1) * scale
    const exp = MIX.reduce((acc, [d, f]) => acc + f * pCorrect(st.theta, d), 0)
    const sd = 1.4 / Math.sqrt(1 + st.n)
    const slope = MIX.reduce((acc, [d, f]) => acc + f * pCorrect(st.theta, d) * (1 - pCorrect(st.theta, d)), 0)
    W += w
    E += w * exp
    V += (w * slope * sd) ** 2
    if (st.n) seen += scale
  }
  skills.forEach((s) => add(s, 1))
  assumed.forEach((s) => add(s, 0.15))
  const pct = E / W
  const se = Math.sqrt(V) / W + 0.04
  const outOf = COURSES[course].examMarks
  return {
    pct,
    mark: Math.round(pct * outOf),
    lo: Math.max(0, Math.round((pct - 1.96 * se) * outOf)),
    hi: Math.min(outOf, Math.round((pct + 1.96 * se) * outOf)),
    outOf,
    coverage: seen / (skills.length + assumed.length * 0.15),
  }
}

export function areaMastery(areaId: string, states: Record<string, SkillState>): number {
  const sks = SKILLS.filter((s) => s.area === areaId)
  return sks.reduce((a, s) => a + mastery(getState(s.id, states)), 0) / sks.length
}

export function streakDays(attempts: Attempt[]): number {
  const days = new Set(attempts.map((a) => new Date(a.t).toDateString()))
  let n = 0
  const d = new Date()
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1)
  while (days.has(d.toDateString())) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}
