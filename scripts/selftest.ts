// Self-test for every question generator.
// For each generator, difficulty and many seeds it checks that:
//  • the stem renders without NaN/undefined
//  • the stored answer passes the app's own checker
//  • derivative answers match a numerical derivative of the original function
//  • definite-integral answers match numerical integration (Simpson's rule)
//  • antiderivative answers differentiate back to the integrand
// Run: npm run selftest
import { GENS } from '../src/gen/index'
import { R } from '../src/lib/rng'
import { checkField, math, sameExpr } from '../src/lib/check'
import { CARDS } from '../src/data/recall'
import type { Difficulty, Field } from '../src/lib/types'
import { ERROR_TYPES, filterErrorLog, summariseErrorLog, type ErrorLogEntry } from '../src/lib/errorLog'
import { SUMMER_SEED, seedSummerPlan, summerProgress } from '../src/lib/summerPlan'

const SEEDS = Number(process.env.SEEDS ?? 80)
let failures = 0
let checks = 0
const fail = (msg: string) => {
  failures++
  if (failures < 60) console.log('  ✗ ' + msg)
}

const ev = (s: string, x: number) => {
  const v = math.evaluate(s, { x })
  return typeof v === 'number' ? v : NaN
}
const numDeriv = (s: string, x: number) => {
  const h = 1e-5
  return (ev(s, x + h) - ev(s, x - h)) / (2 * h)
}
function simpson(s: string, a: number, b: number): number {
  const n = 2000
  const h = (b - a) / n
  let tot = ev(s, a) + ev(s, b)
  for (let i = 1; i < n; i++) tot += (i % 2 ? 4 : 2) * ev(s, a + i * h)
  return (tot * h) / 3
}
const answerInput = (f: Field) => (Array.isArray(f.value) ? f.value.join(', ') : String(f.value))

for (const g of GENS) {
  let gFails = 0
  const before = failures
  for (let d = 1 as Difficulty; d <= 4; d = (d + 1) as Difficulty) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${g.id} d${d} seed${seed}`
      let out
      try {
        out = g.make(new R(seed * 7919 + d), d)
      } catch (e) {
        fail(`${tag}: threw ${(e as Error).message}`)
        continue
      }
      checks++
      const text = [out.stem, ...out.solution, ...out.fields.map((f) => f.tex ?? '')].join(' ')
      if (/NaN|undefined|Infinity|\[object/.test(text)) fail(`${tag}: bad text → ${text.slice(0, 160)}`)
      if (!out.fields.length) fail(`${tag}: no fields`)
      for (const f of out.fields) {
        if (f.kind === 'proof' || f.kind === 'text') continue
        if (f.kind === 'mcq') {
          const i = Number(f.value)
          if (!f.choices || !(i >= 0 && i < f.choices.length)) fail(`${tag}: bad mcq`)
          if (f.choices && new Set(f.choices).size !== f.choices.length) fail(`${tag}: duplicate mcq choices`)
          continue
        }
        const res = checkField(f, answerInput(f))
        if (!res.ok) fail(`${tag}: own answer rejected (${f.kind}) value=${answerInput(f)} msg=${res.msg}`)
        if (f.kind === 'set' && Array.isArray(f.value) && f.value.length === 0) fail(`${tag}: empty solution set`)
        // a wrong answer must be rejected
        const wrong = f.kind === 'set' ? [...(f.value as string[]).slice(1), `(${(f.value as string[])[0]})*1.3 + 0.77`].join(', ') : f.kind === 'num' ? `(${f.value})*1.3 + 0.77` : `(${f.value}) * 1.3 + 0.77*x + 0.5`
        if (checkField(f, wrong).ok) fail(`${tag}: WRONG answer accepted (${f.kind}) ${wrong}`)
      }
      const meta = (out as { meta?: { f?: string; F?: string; integrand?: string; a?: number; b?: number } }).meta
      const f0 = out.fields[0]
      if (meta?.f && f0.kind === 'expr') {
        for (const x of [0.37, 0.81, 1.23]) {
          const want = numDeriv(meta.f, x)
          const got = ev(String(f0.value), x)
          if (Number.isFinite(want) && Math.abs(want - got) > 1e-4 * Math.max(1, Math.abs(want))) {
            fail(`${tag}: derivative mismatch at x=${x}: answer ${got} vs numeric ${want}`)
            break
          }
        }
      }
      if (meta?.F && meta.integrand) {
        for (const x of [0.37, 0.81, 1.23]) {
          const want = ev(meta.integrand, x)
          const got = numDeriv(meta.F, x)
          if (Number.isFinite(want) && Math.abs(want - got) > 1e-4 * Math.max(1, Math.abs(want))) {
            fail(`${tag}: antiderivative mismatch at x=${x}: F'=${got} vs f=${want}`)
            break
          }
        }
      }
      if (meta?.integrand && meta.a !== undefined && meta.b !== undefined && !meta.F && f0.kind === 'num') {
        const want = simpson(meta.integrand, meta.a, meta.b)
        const v = math.evaluate(String(f0.value))
        const got = typeof v === 'number' ? v : NaN
        if (Math.abs(want - got) > 1e-5 * Math.max(1, Math.abs(want))) fail(`${tag}: integral mismatch: answer ${got} vs numeric ${want}`)
      }
    }
  }
  gFails = failures - before
  console.log(`${gFails ? '✗' : '✓'} ${g.id.padEnd(18)} (${g.skill})${gFails ? `  ${gFails} failures` : ''}`)
}
// ── Recall formula cards: every answer is checked against an independent form
let cardFails = 0
const before2 = failures
const SC: Record<string, number> = { a: 1.7, b: 0.6, n: 2.3, c: 0.9, d: 1.3 }
for (const c of CARDS) {
  if (c.kind === 'self' || !c.value) continue
  const f: Field = { kind: c.kind, value: c.value, vars: c.vars }
  if (!checkField(f, c.value).ok) fail(`recall ${c.id}: own answer rejected`)
  if (c.kind === 'num' && !Number.isFinite(math.evaluate(c.value))) fail(`recall ${c.id}: not a number`)
  if (c.mode === 'eq' && c.verify && !sameExpr(c.value, c.verify, c.vars ?? ['x'], 'eq')) fail(`recall ${c.id}: ${c.value} != ${c.verify}`)
  if (c.mode === 'deriv' || c.mode === 'int') {
    const [F, f2] = c.mode === 'deriv' ? [c.verify!, c.value] : [c.value, c.verify!]
    for (const x of [0.37, 0.81, 1.23]) {
      const e = (s: string, xx: number) => math.evaluate(s, { ...SC, x: xx }) as number
      const want = e(f2, x)
      const got = (e(F, x + 1e-5) - e(F, x - 1e-5)) / 2e-5
      if (!Number.isFinite(want) || Math.abs(want - got) > 1e-4 * Math.max(1, Math.abs(want))) {
        fail(`recall ${c.id}: derivative check failed at x=${x} (${got} vs ${want})`)
        break
      }
    }
  }
}
cardFails = failures - before2
console.log(`${cardFails ? '✗' : '✓'} recall cards       (${CARDS.length} cards, ${CARDS.filter((c) => c.kind !== 'self').length} auto-checked)`)

const wantTypes = ['concept', 'setup-reading', 'calculation', 'incomplete', 'exam technique', 'time']
if (ERROR_TYPES.join('|') !== wantTypes.join('|')) fail(`error types drifted: ${ERROR_TYPES.join(', ')}`)
const sample: ErrorLogEntry[] = [
  { id: '1', t: 1, course: 'ME1', topic: 'Vectors', errorType: 'concept', question: 'Q1', resolved: false },
  { id: '2', t: 2, course: 'ME2', topic: 'Proofs', errorType: 'incomplete', question: 'Q2', resolved: true },
  { id: '3', t: 3, course: 'ME1', topic: 'Vectors', errorType: 'calculation', question: 'Q3', resolved: false },
]
const sum = summariseErrorLog(sample)
if (sum.open !== 2 || sum.resolved !== 1) fail(`error log summary counts ${JSON.stringify(sum)}`)
if (sum.byTopic[0]?.key !== 'Vectors' || sum.byTopic[0]?.n !== 2) fail('error log topic counts')
if (filterErrorLog(sample, { course: 'ME1', status: 'open' }).length !== 2) fail('error log course/status filter')
const seeded = seedSummerPlan()
if (seeded.length !== SUMMER_SEED.length || seeded.some((i) => i.done)) fail('summer plan seed')
const titles = seeded.map((i) => i.title).join(' | ')
for (const need of ['Vectors Ch 9', 'Induction', 'Combinatorics', '3U Error Questions clearance', 'Diff of Logs & Exponentials', '4U Complex Numbers & Proofs Pt 1', '4U Proofs Pt 2 Inequalities']) {
  if (!titles.includes(need)) fail(`summer plan missing ${need}`)
}
if (summerProgress(seeded.map((i, n) => (n === 0 ? { ...i, done: true } : i))).done !== 1) fail('summer plan progress')
console.log(`✓ error log & summer plan`)
console.log(`\n${GENS.length} generators, ${checks} questions built, ${failures} failures`)
process.exit(failures ? 1 : 0)
