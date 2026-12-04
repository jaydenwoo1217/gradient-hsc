// Answer checking. Answers are compared by value, not by string: expressions
// are evaluated at random points, so 2(x+1), 2x+2 and (4x+4)/2 all match.
import { create, all } from 'mathjs'
import type { Field } from './types'

export const math = create(all, {})
math.import(
  {
    ln: (x: number) => math.log(x),
    cosec: (x: number) => 1 / Math.sin(x),
    csc: (x: number) => 1 / Math.sin(x),
    sec: (x: number) => 1 / Math.cos(x),
    cot: (x: number) => 1 / Math.tan(x),
    arcsin: (x: number) => Math.asin(x),
    arccos: (x: number) => Math.acos(x),
    arctan: (x: number) => Math.atan(x),
  },
  { override: true },
)

/** Convert common LaTeX / unicode / handwriting-transcription forms into mathjs syntax */
export function normalise(raw: string): string {
  let s = raw.trim()
  s = s.replace(/^\$+|\$+$/g, '')
  // LaTeX
  s = s.replace(/\\[dt]?frac\s*(\d)\s*(\d)/g, '(($1)/($2))')
  for (let i = 0; i < 4; i++) {
    s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))')
    s = s.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, 'nthRoot(($2),($1))')
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
  }
  s = s
    .replace(/\\left|\\right/g, '')
    .replace(/\\(cdot|times)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\pi/g, 'pi')
    .replace(/\\theta/g, 'theta')
    .replace(/\\infty/g, 'Infinity')
    .replace(/\\(sin|cos|tan|sec|csc|cot|ln|log|exp)\^\{?-1\}?/g, 'arc$1')
    .replace(/\\(sin|cos|tan|sec|csc|cosec|cot|ln|log|exp)/g, '$1')
    .replace(/\\,|\\;|\\!|\\ /g, '')
    .replace(/[{}]/g, (m) => (m === '{' ? '(' : ')'))
    .replace(/\\/g, '')
  // unicode
  s = s
    .replace(/[−–]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/θ/g, 'theta')
    .replace(/∞/g, 'Infinity')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([0-9a-z.]+)/gi, 'sqrt($1)')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁻¹/g, '^-1')
    .replace(/μ/g, 'mu')
    .replace(/σ/g, 'sigma')
    .replace(/α/g, 'alpha')
    .replace(/β/g, 'beta')
    .replace(/γ/g, 'gamma')
    .replace(/λ/g, 'lambda')
    .replace(/ω/g, 'omega')
  // log_a x  ->  log(x)/log(a)
  s = s.replace(/\blog_\s*\(?([a-z0-9.]+)\)?\s*(\([^()]*\)|[a-z0-9.]+)/gi, '(log($2)/log($1))')
  // sin^-1 x  -> arcsin
  s = s.replace(/\b(sin|cos|tan)\s*\^\s*\(?-1\)?/g, 'arc$1')
  // "sin x" -> "sin(x)" for single-token arguments
  s = s.replace(/\b(arcsin|arccos|arctan|sin|cos|tan|sec|cosec|csc|cot|ln|log)\s+([0-9.]*[a-z]+|[0-9.]+)\b/gi, '$1($2)')
  // e^x written as e^... is fine in mathjs; "e^(2x)" fine.
  // strip a single "lhs =" if the lhs is a simple name like y, x, f(x), dy/dx, z, k, a
  const eq = s.split('=')
  if (eq.length === 2 && /^\s*(y|x|z|k|a|b|c|m|n|r|t|p|q|v|R|f\(x\)|g\(x\)|y'|f'\(x\)|dy\/dx|d\w\/d\w|f\^-1\(x\)|arg\(z\)|\|z\|)\s*$/.test(eq[0])) {
    s = eq[1]
  }
  // remove trailing "+ C"
  s = s.replace(/\+\s*[cC]\s*$/, '')
  // |x| -> abs(x), ln|x| -> ln(abs(x))
  s = s.replace(/(ln|log)\s*\|([^|]+)\|/g, '$1(abs($2))')
  s = s.replace(/\|([^|]+)\|/g, 'abs($1)')
  s = splitGlued(s)
  // sin^2 x -> (sin(x))^2
  s = s.replace(/\b(sin|cos|tan|sec|cosec|csc|cot)\s*\^\s*\(?(\d+)\)?\s*(\([^()]*\)|[0-9.]*[a-z]+)/gi, '($1($3))^$2')
  // a single letter before a bracket is multiplication: p(1-p), x(x+1)  (f, g, h stay as function notation)
  s = s.replace(/(^|[^a-zA-Z_])([a-ei-zA-Z])\s*\(/g, '$1$2*(')
  return s.trim()
}

const NAMES = ['Infinity', 'arcsin', 'arccos', 'arctan', 'nthRoot', 'lambda', 'cosec', 'theta', 'sigma', 'alpha', 'gamma', 'omega', 'sqrt', 'beta', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'log', 'exp', 'abs', 'ln', 'mu', 'pi']
const FNS = new Set(['arcsin', 'arccos', 'arctan', 'nthRoot', 'cosec', 'sqrt', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'log', 'exp', 'abs', 'ln'])
/** Split glued letters the way they're handwritten: 2sinxcosx -> 2 sin(x) cos(x), np -> n p */
function splitGlued(s: string): string {
  return s.replace(/[a-zA-Z]+/g, (run) => {
    if (run.length === 1 || NAMES.includes(run) || run in math) return run
    const toks: string[] = []
    for (let i = 0; i < run.length; ) {
      const n = NAMES.find((nm) => run.startsWith(nm, i))
      toks.push(n ?? run[i])
      i += n ? n.length : 1
    }
    const out: string[] = []
    for (let k = 0; k < toks.length; k++) {
      if (FNS.has(toks[k]) && k + 1 < toks.length && !FNS.has(toks[k + 1])) {
        out.push(`${toks[k]}(${toks[k + 1]})`)
        k++
      } else out.push(toks[k])
    }
    return out.join(' ')
  })
}

type Val = number | { re: number; im: number }

function toVal(v: unknown): Val | null {
  if (typeof v === 'number') return v
  if (v && typeof v === 'object' && 're' in (v as object) && 'im' in (v as object)) {
    const c = v as { re: number; im: number }
    if (Math.abs(c.im) < 1e-12) return c.re
    return { re: c.re, im: c.im }
  }
  if (v && typeof v === 'object' && 'toNumber' in (v as object)) {
    try {
      return (v as { toNumber: () => number }).toNumber()
    } catch {
      return null
    }
  }
  return null
}

export function evalAt(expr: string, scope: Record<string, number> = {}): Val | null {
  try {
    const v = math.evaluate(expr, { ...scope })
    return toVal(v)
  } catch {
    return null
  }
}

function close(a: Val, b: Val, tol?: number): boolean {
  const ar = typeof a === 'number' ? a : a.re
  const ai = typeof a === 'number' ? 0 : a.im
  const br = typeof b === 'number' ? b : b.re
  const bi = typeof b === 'number' ? 0 : b.im
  if (![ar, ai, br, bi].every(Number.isFinite)) return false
  const diff = Math.hypot(ar - br, ai - bi)
  if (tol !== undefined) return diff <= tol + 1e-9
  return diff <= 1e-6 * Math.max(1, Math.hypot(br, bi))
}

export function evalNumber(s: string): Val | null {
  const n = normalise(s)
  if (!n) return null
  return evalAt(n)
}

// Sample points spread across scales so restricted domains (√(−x), cos⁻¹(5x), ln(x − 4)…)
// still get enough valid evaluations.
const SAMPLE = [0.37, 0.81, 1.23, 1.71, 2.29, 2.83, -0.63, -1.37, 0.13, -0.17, 0.071, -0.093, 0.031, -0.043, 3.7, -2.6, 5.9, -4.3, 7.3, -6.1, 11.3, -9.7, 13.7, -15.1, 19.3, 29.7, -23.9]

export function sameExpr(user: string, ans: string, vars: string[], mode: 'eq' | 'const'): boolean {
  let valid = 0
  let offset: number | null = null
  for (let i = 0; i < SAMPLE.length && valid < 8; i++) {
    const scope: Record<string, number> = {}
    vars.forEach((v, j) => (scope[v] = SAMPLE[(i + j * 3) % SAMPLE.length] + j * 0.11))
    const a = evalAt(ans, scope)
    if (a === null || typeof a !== 'number' || !Number.isFinite(a)) continue
    const u = evalAt(user, scope)
    if (u === null) return false
    if (typeof u !== 'number') return false
    if (mode === 'eq') {
      if (!close(u, a)) return false
    } else {
      const d = u - a
      if (offset === null) offset = d
      else if (Math.abs(d - offset) > 1e-6 * Math.max(1, Math.abs(a))) return false
    }
    valid++
  }
  return valid >= 3
}

export type CheckResult = { ok: boolean; msg?: string; parsed?: boolean }

export function splitList(s: string): string[] {
  return s
    .split(/,|;|\bor\b|\band\b/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export function checkField(f: Field, input: string): CheckResult {
  const raw = (input ?? '').trim()
  if (!raw) return { ok: false, msg: 'No answer entered.', parsed: false }
  if (f.kind === 'mcq') return { ok: raw === String(f.value) }
  if (f.kind === 'proof' || f.kind === 'text') return { ok: false, msg: 'Needs marking.', parsed: false }

  if (f.forbid) {
    for (const rule of f.forbid) {
      if (new RegExp(rule.re).test(raw)) {
        const val = f.kind === 'num' ? evalNumber(raw) : null
        const ans = f.kind === 'num' ? evalNumber(String(f.value)) : null
        if (val !== null && ans !== null && close(val, ans)) return { ok: false, msg: rule.msg, parsed: true }
      }
    }
  }

  if (f.kind === 'num') {
    const u = evalNumber(raw)
    if (u === null) return { ok: false, msg: "I couldn't read that as a number.", parsed: false }
    const a = evalNumber(String(f.value))
    if (a === null) return { ok: false, msg: 'Answer key error.', parsed: true }
    if (close(u, a, f.tol)) return { ok: true, parsed: true }
    if (f.tol === undefined && typeof u === 'number' && typeof a === 'number' && Math.abs(u - a) < 0.006 * Math.max(1, Math.abs(a)))
      return { ok: false, msg: 'Very close: this looks like a rounded decimal, but an exact answer is required.', parsed: true }
    return { ok: false, parsed: true }
  }

  if (f.kind === 'expr' || f.kind === 'antideriv') {
    const u = normalise(raw)
    const vars = f.vars ?? ['x']
    try {
      math.parse(u)
    } catch {
      return { ok: false, msg: "I couldn't read that expression. Check brackets and operators.", parsed: false }
    }
    const ok = sameExpr(u, String(f.value), vars, f.kind === 'antideriv' ? 'const' : 'eq')
    if (!ok && f.kind === 'expr' && sameExpr(u, String(f.value), vars, 'const'))
      return { ok: false, msg: 'Off by a constant: check your constant term.', parsed: true }
    return { ok, parsed: true }
  }

  if (f.kind === 'set') {
    const want = (Array.isArray(f.value) ? f.value : [f.value]).map((v) => evalNumber(v))
    if (want.some((w) => w === null)) return { ok: false, msg: 'Answer key error.' }
    if (/no (real )?solution|none|∅|\\emptyset/i.test(raw)) return { ok: want.length === 0, parsed: true }
    const got = splitList(raw).map((p) => evalNumber(p))
    if (got.some((g) => g === null)) return { ok: false, msg: "I couldn't read one of your values. Separate answers with commas.", parsed: false }
    const used = new Array(want.length).fill(false)
    let matched = 0
    for (const g of got) {
      const i = want.findIndex((w, j) => !used[j] && close(g as Val, w as Val, f.tol))
      if (i >= 0) {
        used[i] = true
        matched++
      }
    }
    if (matched === want.length && got.length === want.length) return { ok: true, parsed: true }
    if (matched === want.length && got.length > want.length) return { ok: false, msg: 'You have extra solutions. Check the domain/restrictions.', parsed: true }
    if (matched > 0) return { ok: false, msg: `${matched} of ${want.length} solutions correct.`, parsed: true }
    return { ok: false, parsed: true }
  }
  return { ok: false }
}

/** Score a whole question: fraction of fields correct (proof fields excluded) */
export function scoreQuestion(fields: Field[], inputs: string[]): { score: number; results: CheckResult[] } {
  const results = fields.map((f, i) => checkField(f, inputs[i] ?? ''))
  const gradable = fields.map((f, i) => ({ f, r: results[i] })).filter(({ f }) => f.kind !== 'proof' && f.kind !== 'text')
  if (!gradable.length) return { score: 0, results }
  const score = gradable.filter((g) => g.r.ok).length / gradable.length
  return { score, results }
}

/** Render a mathjs string as TeX (for live preview of typed answers) */
export function toTex(input: string): string | null {
  try {
    const n = normalise(input)
    if (!n) return null
    return splitList(n)
      .map((p) => math.parse(p).toTex({ parenthesis: 'auto', implicit: 'hide' }))
      .join(',\\;')
  } catch {
    return null
  }
}
