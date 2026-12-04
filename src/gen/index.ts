import { R, newSeed } from '../lib/rng'
import type { Difficulty, Field, Question } from '../lib/types'
import { evalNumber } from '../lib/check'
import { round } from '../lib/fmt'
import { MA_GENS } from './ma'
import { ME1_GENS } from './me1'
import { ME2_GENS } from './me2'
import type { Gen } from './util'

export const GENS: Gen[] = [...MA_GENS, ...ME1_GENS, ...ME2_GENS]
const byId = new Map(GENS.map((g) => [g.id, g]))
export const gensForSkill = (skill: string) => GENS.filter((g) => g.skill === skill)
export const hasGenerator = (skill: string) => GENS.some((g) => g.skill === skill)

/** Deterministically build a question from generator id, seed and difficulty */
export function buildQuestion(genId: string, seed: number, d: Difficulty): Question | null {
  const g = byId.get(genId)
  if (!g) return null
  const out = g.make(new R(seed), d)
  const { meta: _meta, ...rest } = out as typeof out & { meta?: unknown }
  return {
    ...rest,
    marks: out.marks ?? 1,
    id: `g:${genId}:${seed}:${d}`,
    skill: g.skill,
    difficulty: d,
    source: 'generated',
  }
}

export function parseQid(qid: string): { genId: string; seed: number; d: Difficulty } | null {
  const m = /^g:([^:]+):(\d+):([1-4])$/.exec(qid)
  if (!m) return null
  return { genId: m[1], seed: Number(m[2]), d: Number(m[3]) as Difficulty }
}

export function questionFromId(qid: string): Question | null {
  const p = parseQid(qid)
  return p ? buildQuestion(p.genId, p.seed, p.d) : null
}

export function randomQuestion(skill: string, d: Difficulty, seed = newSeed()): Question | null {
  const gs = gensForSkill(skill)
  if (!gs.length) return null
  const r = new R(seed)
  const g = r.pick(gs)
  return buildQuestion(g.id, seed, d)
}

/**
 * Turn a single-answer numeric question into an HSC-style multiple-choice
 * question (Section I). Distractors model common slips: sign errors, factor
 * of 2, reciprocal, off-by-one.
 */
export function toMCQ(q: Question, seed: number): Question {
  if (q.fields.length !== 1) return q
  const f = q.fields[0]
  if (f.kind === 'mcq') return q
  if (f.kind !== 'num' || !f.tex) return q
  const v = evalNumber(String(f.value))
  if (v === null || typeof v !== 'number' || !Number.isFinite(v)) return q
  const r = new R(seed)
  const cands = [-v, 2 * v, v / 2, v + 1, v - 1, v !== 0 ? 1 / v : 3, v * v, v + 2]
  const seen = new Set([round(v, 6)])
  const ds: number[] = []
  for (const c of r.shuffle(cands)) {
    const k = round(c, 6)
    if (!Number.isFinite(c) || seen.has(k)) continue
    seen.add(k)
    ds.push(c)
    if (ds.length === 3) break
  }
  const fmtNum = (x: number) => (Number.isInteger(round(x, 9)) ? `${Math.round(x)}` : `${round(x, 4)}`)
  // If the correct answer is in exact form, show every option as a decimal so
  // the exact form doesn't give the answer away.
  const plain = /^-?\d+(\.\d+)?$/.test(f.tex.trim())
  const choices = [plain ? `$${f.tex}$` : `$${fmtNum(v)}$`, ...ds.map((x) => `$${fmtNum(x)}$`)]
  const order = r.shuffle([0, 1, 2, 3].slice(0, choices.length))
  const field: Field = { kind: 'mcq', choices: order.map((i) => choices[i]), value: String(order.indexOf(0)), tex: f.tex }
  return { ...q, id: q.id, fields: [field], marks: 1 }
}
