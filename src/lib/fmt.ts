// Helpers to build LaTeX (for display) and mathjs strings (for checking)
// from integer coefficients.

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a || 1
}

export type Frac = { n: number; d: number }
export const fr = (n: number, d = 1): Frac => {
  if (d < 0) {
    n = -n
    d = -d
  }
  const g = gcd(n, d)
  return { n: n / g, d: d / g }
}

/** TeX for a fraction n/d, reduced, sign in front */
export const tf = (n: number, d = 1): string => {
  const f = fr(n, d)
  if (f.d === 1) return `${f.n}`
  return `${f.n < 0 ? '-' : ''}\\frac{${Math.abs(f.n)}}{${f.d}}`
}
/** mathjs string for a fraction */
export const sf = (n: number, d = 1): string => {
  const f = fr(n, d)
  return f.d === 1 ? `${f.n}` : `(${f.n}/${f.d})`
}

/**
 * Polynomial in TeX from coefficients, highest power first.
 * polyTex([3,-2,1]) => "3x^{2} - 2x + 1"
 */
export function polyTex(c: number[], v = 'x'): string {
  const deg = c.length - 1
  const parts: string[] = []
  c.forEach((a, i) => {
    const p = deg - i
    if (a === 0) return
    const abs = Math.abs(a)
    let body: string
    if (p === 0) body = `${abs}`
    else {
      const coef = abs === 1 ? '' : `${abs}`
      body = p === 1 ? `${coef}${v}` : `${coef}${v}^{${p}}`
    }
    if (parts.length === 0) parts.push(a < 0 ? `-${body}` : body)
    else parts.push(a < 0 ? `- ${body}` : `+ ${body}`)
  })
  return parts.length ? parts.join(' ') : '0'
}

/** Polynomial as a mathjs-parseable string */
export function polyStr(c: number[], v = 'x'): string {
  const deg = c.length - 1
  const parts: string[] = []
  c.forEach((a, i) => {
    const p = deg - i
    if (a === 0) return
    parts.push(`(${a})*${v}^${p}`)
  })
  return parts.length ? parts.join(' + ') : '0'
}

/** Multiply two polynomials (coefficient arrays, highest first) */
export function polyMul(a: number[], b: number[]): number[] {
  const out = new Array(a.length + b.length - 1).fill(0)
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)))
  return out
}

/** Expand prod (x - r_i) times leading coefficient */
export function fromRoots(roots: number[], lead = 1): number[] {
  let p = [lead]
  for (const r of roots) p = polyMul(p, [1, -r])
  return p
}

export function derivCoeffs(c: number[]): number[] {
  const deg = c.length - 1
  const out = c.slice(0, -1).map((a, i) => a * (deg - i))
  return out.length ? out : [0]
}

export function evalPoly(c: number[], x: number): number {
  return c.reduce((acc, a) => acc * x + a, 0)
}

/** "+ 3" / "- 3" for appending a constant in TeX */
export const sgn = (n: number, body?: string): string => {
  const b = body ?? `${Math.abs(n)}`
  return n < 0 ? `- ${b}` : `+ ${b}`
}
/** linear ax + b in TeX */
export const linTex = (a: number, b: number, v = 'x'): string => polyTex([a, b], v)

/** a*sqrt(b) simplified: returns [outside, inside] */
export function simplifySurd(n: number): [number, number] {
  let out = 1
  let inside = n
  for (let f = 2; f * f <= inside; f++) {
    while (inside % (f * f) === 0) {
      inside /= f * f
      out *= f
    }
  }
  return [out, inside]
}
export function surdTex(n: number): string {
  const [o, i] = simplifySurd(n)
  if (i === 1) return `${o}`
  return `${o === 1 ? '' : o}\\sqrt{${i}}`
}

export const round = (x: number, dp: number) => Math.round(x * 10 ** dp) / 10 ** dp

/** nCr */
export function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0
  r = Math.min(r, n - r)
  let v = 1
  for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i
  return Math.round(v)
}
export function fact(n: number): number {
  let v = 1
  for (let i = 2; i <= n; i++) v *= i
  return v
}

/** Nice angle data for exact trig values (radians as multiples of pi/6, pi/4, pi/3) */
export const EXACT_ANGLES: { tex: string; str: string; val: number }[] = [
  { tex: '\\frac{\\pi}{6}', str: 'pi/6', val: Math.PI / 6 },
  { tex: '\\frac{\\pi}{4}', str: 'pi/4', val: Math.PI / 4 },
  { tex: '\\frac{\\pi}{3}', str: 'pi/3', val: Math.PI / 3 },
  { tex: '\\frac{2\\pi}{3}', str: '2pi/3', val: (2 * Math.PI) / 3 },
  { tex: '\\frac{3\\pi}{4}', str: '3pi/4', val: (3 * Math.PI) / 4 },
  { tex: '\\frac{5\\pi}{6}', str: '5pi/6', val: (5 * Math.PI) / 6 },
  { tex: '\\frac{7\\pi}{6}', str: '7pi/6', val: (7 * Math.PI) / 6 },
  { tex: '\\frac{5\\pi}{4}', str: '5pi/4', val: (5 * Math.PI) / 4 },
  { tex: '\\frac{4\\pi}{3}', str: '4pi/3', val: (4 * Math.PI) / 3 },
  { tex: '\\frac{5\\pi}{3}', str: '5pi/3', val: (5 * Math.PI) / 3 },
  { tex: '\\frac{7\\pi}{4}', str: '7pi/4', val: (7 * Math.PI) / 4 },
  { tex: '\\frac{11\\pi}{6}', str: '11pi/6', val: (11 * Math.PI) / 6 },
]

/** Exact TeX for common trig values, keyed by rounded numeric value */
export function exactTex(v: number): string {
  const table: [number, string][] = [
    [0, '0'],
    [0.5, '\\frac{1}{2}'],
    [Math.SQRT1_2, '\\frac{1}{\\sqrt{2}}'],
    [Math.sqrt(3) / 2, '\\frac{\\sqrt{3}}{2}'],
    [1, '1'],
    [1 / Math.sqrt(3), '\\frac{1}{\\sqrt{3}}'],
    [Math.sqrt(3), '\\sqrt{3}'],
    [2, '2'],
    [2 / Math.sqrt(3), '\\frac{2}{\\sqrt{3}}'],
    [Math.SQRT2, '\\sqrt{2}'],
  ]
  for (const [x, t] of table) {
    if (Math.abs(Math.abs(v) - x) < 1e-9) return v < 0 ? `-${t}` : t
  }
  return `${round(v, 4)}`
}
