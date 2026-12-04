// Free line-by-line marking of handwritten working. Each recognised line is
// compared with the line before it: expressions must stay equal, equations must
// keep the same solutions, and stated solutions must satisfy the equation above.
// The first line where that breaks is where the mistake is.
import { math, normalise, sameExpr, evalAt, checkField } from './check'
import type { Field } from './types'

export type LineVerdict = 'ok' | 'error' | 'unread' | 'start' | 'skip'
export type CheckedLine = { latex: string; verdict: LineVerdict; note?: string }
export type StepReport = { lines: CheckedLine[]; finalOk: boolean | null; firstError: number; final?: string }

const LABEL = /^(y|f\(x\)|g\(x\)|h\(x\)|y'|y''|f'\(x\)|f''\(x\)|dy\/dx|\(\(d\w*\)\/\(d\w\)\)|d\w\/d\w|[A-Z]|LHS|RHS|I|A|V|P\*?\(.*\)|E\*?\(X\)|Var\(X\))$/

type Kind = { type: 'expr'; parts: string[]; label?: string } | { type: 'eq'; l: string; r: string } | { type: 'sol'; vals: string[]; v: string } | { type: 'none' }

const SAMPLES = [0.37, 0.81, 1.23, -0.63, 2.29, -1.37, 0.13, 3.7, -2.6, 5.9]

function parses(s: string): boolean {
  if (!s.trim()) return false
  try {
    math.parse(s)
    return true
  } catch {
    return false
  }
}

function varsOf(...exprs: string[]): string[] {
  const out = new Set<string>()
  for (const e of exprs)
    try {
      math.parse(e).traverse((n) => {
        const nn = n as unknown as { isSymbolNode?: boolean; name?: string }
        if (nn.isSymbolNode && nn.name && !['e', 'pi', 'i', 'Infinity'].includes(nn.name) && !(nn.name in math)) out.add(nn.name)
      })
    } catch {
      /* ignore */
    }
  return out.size ? [...out] : ['x']
}

const DERIV = /^(y'|f'\(x\)|g'\(x\)|\(\(dy\)\/\(dx\)\)|dy\/dx|\(\(d\)\/\(dx\)\).*|v|a)$/
const FUNC = /^(y|f\(x\)|g\(x\)|x|s)$/

/** Turn integral notation into numbers/expressions the checker can evaluate */
function preEvaluate(latex: string): string {
  let s = latex
  // [F(x)]_a^b  ->  F(b) - F(a)
  s = s.replace(/(?:\\left)?\[([^\[\]]+)(?:\\right)?\]_\{?([^{}^\s]+)\}?\^\{?([^{}\s]+)\}?/g, (_m, F: string, a: string, b: string) => {
    const f = normalise(F)
    const sub = (v: string) => f.replace(/\bx\b/g, `(${normalise(v)})`)
    return `(${sub(b)})-(${sub(a)})`
  })
  // \int_a^b f(x) dx  ->  numeric value (Simpson's rule)
  s = s.replace(/\\int_\{?([^{}^\s]+)\}?\^\{?([^{}\s]+)\}?(.+?)d\s*x/g, (m, a: string, b: string, body: string) => {
    const A = evalAt(normalise(a))
    const Bv = evalAt(normalise(b))
    const f = normalise(body)
    if (typeof A !== 'number' || typeof Bv !== 'number' || !parses(f)) return m
    const n = 200
    const h = (Bv - A) / n
    let sum = 0
    for (let i = 0; i <= n; i++) {
      const y = evalAt(f, { x: A + i * h })
      if (typeof y !== 'number') return m
      sum += y * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2)
    }
    return String((sum * h) / 3)
  })
  return s
}

function numericDerivativeMatches(F: string, G: string): boolean | null {
  let used = 0
  for (const x of SAMPLES) {
    const h = 1e-4
    const a = evalAt(F, { x: x + h })
    const b = evalAt(F, { x: x - h })
    const g = evalAt(G, { x })
    if (typeof a !== 'number' || typeof b !== 'number' || typeof g !== 'number') continue
    const d = (a - b) / (2 * h)
    if (Math.abs(d - g) > 1e-3 * Math.max(1, Math.abs(g))) return false
    used++
  }
  return used >= 3 ? true : null
}

function classify(latex: string): Kind {
  const raw = preEvaluate(latex.replace(/\\therefore|\\Rightarrow|\\implies|\\to|∴/g, '').trim())
  // "x = 2 or x = -3" / "x = 2, -3"
  const solM = raw.match(/^([a-zA-Z])\s*=\s*(.+)$/)
  if (solM && /\b(or)\b|,|\\pm/.test(solM[2])) {
    const vals = solM[2]
      .split(/\s*(?:\bor\b|,)\s*(?:[a-zA-Z]\s*=\s*)?/)
      .flatMap((v) => (v.includes('\\pm') ? [v.replace('\\pm', '+'), v.replace('\\pm', '-')] : [v]))
      .map((v) => normalise(v))
      .filter(Boolean)
    if (vals.length && vals.every(parses)) return { type: 'sol', vals, v: solM[1] }
  }
  const parts = raw.split('=').map((p) => p.trim())
  if (parts.length === 1) {
    const n = normalise(parts[0])
    return parses(n) ? { type: 'expr', parts: [n] } : { type: 'none' }
  }
  // a leading "=" continues the previous line's chain
  if (!parts[0]) {
    const rest = parts.slice(1).map((p) => normalise(p))
    return rest.every(parses) ? { type: 'expr', parts: rest } : { type: 'none' }
  }
  const first = normalise(parts[0]).replace(/\s/g, '')
  if (LABEL.test(first) || DERIV.test(first) || !parses(first)) {
    const rest = parts.slice(1).map((p) => normalise(p))
    return rest.every(parses) ? { type: 'expr', parts: rest, label: first } : { type: 'none' }
  }
  if (parts.length === 2) {
    const l = normalise(parts[0])
    const r = normalise(parts[1])
    if (parses(l) && parses(r)) {
      if (/^[a-zA-Z]$/.test(l) && !varsOf(r).includes(l) && varsOf(r).every((v) => v === 'x') && evalAt(r) !== null) return { type: 'sol', vals: [r], v: l }
      return { type: 'eq', l, r }
    }
  }
  const all = parts.map((p) => normalise(p))
  return all.every(parses) ? { type: 'expr', parts: all } : { type: 'none' }
}


/** Equations are equivalent if (L1 - R1) / (L2 - R2) is constant: rearranging, multiplying both sides, factorising */
function sameEquation(a: { l: string; r: string }, b: { l: string; r: string }): boolean | null {
  const vars = varsOf(a.l, a.r, b.l, b.r)
  if (vars.length !== 1) return null
  const v = vars[0]
  let ratio: number | null = null
  let used = 0
  for (const x of SAMPLES) {
    const f = (e: string) => {
      const r = evalAt(e, { [v]: x })
      return typeof r === 'number' ? r : null
    }
    const p = f(`(${a.l}) - (${a.r})`)
    const q = f(`(${b.l}) - (${b.r})`)
    if (p === null || q === null) continue
    if (Math.abs(q) < 1e-9 || Math.abs(p) < 1e-9) {
      if (Math.abs(q) < 1e-9 !== Math.abs(p) < 1e-9) return false
      continue
    }
    const k = p / q
    if (ratio === null) ratio = k
    else if (Math.abs(k - ratio) > 1e-6 * Math.max(1, Math.abs(ratio))) return false
    used++
  }
  return used >= 3 ? true : null
}

function satisfies(eq: { l: string; r: string }, v: string, val: string): boolean | null {
  const x = evalAt(val)
  if (typeof x !== 'number') return null
  const p = evalAt(`(${eq.l}) - (${eq.r})`, { [v]: x })
  if (typeof p !== 'number') return null
  return Math.abs(p) < 1e-6 * Math.max(1, Math.abs(x))
}

function exprSame(a: string, b: string): boolean | null {
  const vars = varsOf(a, b)
  try {
    return sameExpr(a, b, vars, 'eq')
  } catch {
    return null
  }
}

export function checkWorking(latexLines: string[], fields: Field[]): StepReport {
  const kinds = latexLines.map(classify)
  const lines: CheckedLine[] = latexLines.map((latex) => ({ latex, verdict: 'skip' }))
  let prev: Kind | null = null
  let firstError = -1
  kinds.forEach((k, i) => {
    if (k.type === 'none') {
      lines[i].verdict = 'unread'
      lines[i].note = "Couldn't read this line as maths. Tap it to fix the text."
      return
    }
    let ok: boolean | null = null
    // within-line chains: a = b = c
    if (k.type === 'expr' && k.parts.length > 1) {
      for (let j = 1; j < k.parts.length && ok !== false; j++) {
        const r = exprSame(k.parts[j - 1], k.parts[j])
        if (r === false) ok = false
        else if (r) ok = true
      }
    }
    if (ok !== false && prev) {
      if (prev.type === 'expr' && k.type === 'expr') {
        const pl = prev.label?.replace(/\s/g, '')
        const kl = k.label?.replace(/\s/g, '')
        if (kl && pl && FUNC.test(pl) && DERIV.test(kl) && !DERIV.test(pl)) ok = numericDerivativeMatches(prev.parts[prev.parts.length - 1], k.parts[0]) ?? ok
        else if (!kl || kl === pl) ok = exprSame(prev.parts[prev.parts.length - 1], k.parts[0]) ?? ok
      }
      else if (prev.type === 'eq' && k.type === 'eq') ok = sameEquation(prev, k) ?? ok
      else if (prev.type === 'eq' && k.type === 'sol') {
        const res = k.vals.map((v) => satisfies(prev as { l: string; r: string }, k.v, v))
        ok = res.some((r) => r === false) ? false : res.every((r) => r) ? true : null
      }
    }
    if (ok === false) {
      lines[i].verdict = 'error'
      lines[i].note = 'This line doesn’t follow from the line above.'
      if (firstError < 0) firstError = i
    } else lines[i].verdict = prev ? (ok ? 'ok' : 'skip') : 'start'
    prev = k
  })

  // Final answer: last readable line
  let finalOk: boolean | null = null
  let final: string | undefined
  const last = [...kinds].reverse().find((k) => k.type !== 'none')
  const gradable = fields.filter((f) => f.kind !== 'proof' && f.kind !== 'text' && f.kind !== 'mcq')
  if (last && gradable.length === 1) {
    const f = gradable[0]
    if (last.type === 'sol') final = f.kind === 'set' ? last.vals.join(', ') : last.vals[last.vals.length - 1]
    else if (last.type === 'expr') final = last.parts[last.parts.length - 1]
    else if (last.type === 'eq') final = last.r
    if (final) finalOk = checkField(f, final).ok
  }
  return { lines, finalOk, firstError, final }
}
