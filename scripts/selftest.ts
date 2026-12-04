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
import { checkField, math } from '../src/lib/check'
import type { Difficulty, Field } from '../src/lib/types'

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
console.log(`\n${GENS.length} generators, ${checks} questions built, ${failures} failures`)
process.exit(failures ? 1 : 0)
