import { R } from '../lib/rng'
import type { Difficulty, Field, GenOut } from '../lib/types'
import { fr, gcd, tf } from '../lib/fmt'

export type Gen = {
  id: string
  skill: string
  make: (r: R, d: Difficulty) => GenOut & { meta?: Meta }
}
/** Optional data used only by the self-test to independently verify answers */
export type Meta = {
  f?: string // function whose derivative is the answer (field 0)
  F?: string // antiderivative used to verify an integral answer: F' = f
  integrand?: string
  a?: number
  b?: number // definite integral bounds
}

/** k*pi/den as TeX, reduced */
export function piTex(k: number, den: number): string {
  if (k === 0) return '0'
  const f = fr(k, den)
  const sign = f.n < 0 ? '-' : ''
  const n = Math.abs(f.n)
  const num = n === 1 ? '\\pi' : `${n}\\pi`
  return f.d === 1 ? `${sign}${num}` : `${sign}\\frac{${num}}{${f.d}}`
}
export function piStr(k: number, den: number): string {
  const f = fr(k, den)
  return `(${f.n}*pi/${f.d})`
}

/** Find all x = k*pi/den in [lo, hi] (given as multiples of pi/den) where |h(x)| < eps */
export function scanPi(h: (x: number) => number, den: number, kLo: number, kHi: number): number[] {
  const ks: number[] = []
  for (let k = kLo; k <= kHi; k++) {
    const v = h((k * Math.PI) / den)
    if (Number.isFinite(v) && Math.abs(v) < 1e-9) ks.push(k)
  }
  return ks
}

/** Build a multiple-choice field. `choices[0]` must be the correct answer. */
export function mcq(r: R, choices: string[]): Field {
  const uniq = Array.from(new Set(choices))
  const order = r.shuffle(uniq.map((_, i) => i))
  return { kind: 'mcq', choices: order.map((i) => uniq[i]), value: String(order.indexOf(0)), tex: uniq[0] }
}

export const num = (value: string | number, tex: string, extra: Partial<Field> = {}): Field => ({
  kind: 'num',
  value: String(value),
  tex,
  ...extra,
})
export const expr = (value: string, tex: string, extra: Partial<Field> = {}): Field => ({ kind: 'expr', value, tex, ...extra })
export const set = (values: (string | number)[], tex: string, extra: Partial<Field> = {}): Field => ({
  kind: 'set',
  value: values.map(String),
  tex,
  ...extra,
})

/** Exact rational arithmetic for small integer work */
export class Q {
  n: number
  d: number
  constructor(n: number, d = 1) {
    const f = fr(n, d)
    this.n = f.n
    this.d = f.d
  }
  add(o: Q | number): Q {
    const q = typeof o === 'number' ? new Q(o) : o
    return new Q(this.n * q.d + q.n * this.d, this.d * q.d)
  }
  sub(o: Q | number): Q {
    const q = typeof o === 'number' ? new Q(o) : o
    return this.add(new Q(-q.n, q.d))
  }
  mul(o: Q | number): Q {
    const q = typeof o === 'number' ? new Q(o) : o
    return new Q(this.n * q.n, this.d * q.d)
  }
  div(o: Q | number): Q {
    const q = typeof o === 'number' ? new Q(o) : o
    return new Q(this.n * q.d, this.d * q.n)
  }
  get tex() {
    return tf(this.n, this.d)
  }
  get str() {
    return this.d === 1 ? `${this.n}` : `(${this.n}/${this.d})`
  }
  get val() {
    return this.n / this.d
  }
}

/** Definite integral of polynomial (coeffs high->low) from a to b, exact */
export function polyIntegral(c: number[], a: number, b: number): Q {
  const deg = c.length - 1
  let tot = new Q(0)
  c.forEach((coef, i) => {
    const p = deg - i
    tot = tot.add(new Q(coef * (b ** (p + 1) - a ** (p + 1)), p + 1))
  })
  return tot
}

/** Antiderivative TeX of polynomial (no +C) */
export function polyAntiTex(c: number[], v = 'x'): string {
  const deg = c.length - 1
  const parts: string[] = []
  c.forEach((coef, i) => {
    const p = deg - i + 1
    if (coef === 0) return
    const q = new Q(coef, p)
    const abs = new Q(Math.abs(q.n), q.d)
    const coefTex = abs.n === 1 && abs.d === 1 ? '' : abs.tex
    const body = `${coefTex}${v}${p === 1 ? '' : `^{${p}}`}`
    parts.push(parts.length ? (q.n < 0 ? `- ${body}` : `+ ${body}`) : q.n < 0 ? `-${body}` : body)
  })
  return parts.join(' ')
}
export function polyAntiStr(c: number[], v = 'x'): string {
  const deg = c.length - 1
  return c.map((coef, i) => `(${coef}/${deg - i + 1})*${v}^${deg - i + 1}`).join(' + ')
}

export { gcd }
