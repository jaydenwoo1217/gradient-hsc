import { updateSkill, getState, chooseDifficulty, pickSkill } from './adaptive'
import { store, getBank, addToBank } from './store'
import type { Attempt, CourseId, Difficulty, Question } from './types'
import { hasGenerator, randomQuestion, questionFromId } from '../gen'
import { newSeed, R } from './rng'
import { aiAvailable, generateQuestion } from './ai'
import { skillById } from '../data/syllabus'

export function recordAttempt(q: Question, score: number, mode: Attempt['mode'], extra: { ms?: number; error?: string } = {}) {
  store.update((s) => {
    const skills = { ...s.skills, [q.skill]: updateSkill(s.skills[q.skill] ?? getState(q.skill, s.skills), q.difficulty, score) }
    const attempts = [...s.attempts, { t: Date.now(), qid: q.id, skill: q.skill, d: q.difficulty, score, mode, ...extra }].slice(-5000)
    let mistakes = s.mistakes
    const existing = mistakes.find((m) => m.qid === q.id)
    if (score < 0.999) {
      if (!existing) mistakes = [{ qid: q.id, t: Date.now(), skill: q.skill, error: extra.error }, ...mistakes].slice(0, 500)
      else mistakes = mistakes.map((m) => (m.qid === q.id ? { ...m, t: Date.now(), resolved: false, error: extra.error ?? m.error } : m))
    } else if (existing) {
      mistakes = mistakes.map((m) => (m.qid === q.id ? { ...m, resolved: true } : m))
    }
    return { skills, attempts, mistakes }
  })
}

export async function loadQuestion(qid: string): Promise<Question | null> {
  if (qid.startsWith('g:')) return questionFromId(qid)
  const bank = await getBank()
  return bank.find((q) => q.id === qid) ?? null
}

export type NextOpts = { course: CourseId; skill?: string; skills?: string[]; difficulty?: Difficulty; preferAI?: boolean; avoid?: Set<string> }

/**
 * Choose the next question: adaptive skill and difficulty, then a source.
 * Sources: offline generator (instant, verified), the student's imported bank,
 * or a fresh Claude-written question (when a key is set, per the AI mix setting).
 */
export async function nextQuestion(o: NextOpts): Promise<Question> {
  const st = store.get()
  const seed = newSeed()
  const r = new R(seed)
  const bank = await getBank()
  const bankSkills = new Set(bank.map((q) => q.skill))
  const ai = aiAvailable()
  const usable = (id: string) => hasGenerator(id) || bankSkills.has(id) || ai
  const only = o.skills?.length ? new Set(o.skills) : null
  const skill = o.skill ?? pickSkill(o.course, st.skills, seed, (id) => usable(id) && (!only || only.has(id)))?.id ?? (only ? r.pick([...only]) : undefined)
  if (!skill) throw new Error('No questions available. Add an API key or import a paper.')
  const d = o.difficulty ?? chooseDifficulty(getState(skill, st.skills), seed + 1)

  const fromBank = bank.filter((q) => q.skill === skill && !o.avoid?.has(q.id))
  const wantAI = ai && (o.preferAI || !hasGenerator(skill) || r.chance(st.settings.aiMix))
  if (fromBank.length && r.chance(hasGenerator(skill) ? 0.3 : 0.6)) return r.pick(fromBank)
  if (wantAI) {
    try {
      const sk = skillById.get(skill)!
      const s = st.skills[skill]
      const note = s ? `Current mastery of this dot point about ${Math.round(100 / (1 + Math.exp(-(s.theta - 0.6))))}% after ${s.n} attempts.` : 'First attempt at this dot point.'
      const q = await generateQuestion(skill, d, `${note} Topic: ${sk.name}.`)
      await addToBank([q])
      return q
    } catch (e) {
      if (!hasGenerator(skill) || o.preferAI) throw e
    }
  }
  const q = randomQuestion(skill, d, seed)
  if (q) return q
  if (fromBank.length) return r.pick(fromBank)
  throw new Error('No question source for this dot point yet. Add an API key in Settings or import a paper.')
}
