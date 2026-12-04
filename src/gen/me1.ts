// Mathematics Extension 1 question generators.
import { exactTex, fact, fromRoots, nCr, polyStr, polyTex, round, sgn, tf } from '../lib/fmt'
import type { Field } from '../lib/types'
import type { Gen } from './util'
import { Q, expr, mcq, num, piStr, piTex, scanPi, set } from './util'

const lin = (a: number, b: number) => polyTex([a, b])
const proof = (tex: string): Field => ({ kind: 'proof', value: '', tex })

const WORDS_REP = ['BANANA', 'PARALLEL', 'STATISTICS', 'MISSISSIPPI', 'COMMITTEE', 'CALCULUS', 'INEQUALITY', 'PEPPER']
const WORDS_DISTINCT: [string, number][] = [
  ['EQUATION', 5],
  ['NUMBERS', 2],
  ['TRIANGLE', 3],
  ['PLANETS', 2],
  ['FACTORISE'.slice(0, 0) || 'GRAPHED', 2],
]

function arrangements(word: string): { count: number; tex: string } {
  const counts: Record<string, number> = {}
  for (const ch of word) counts[ch] = (counts[ch] ?? 0) + 1
  let c = fact(word.length)
  const den: string[] = []
  for (const k of Object.values(counts)) {
    c /= fact(k)
    if (k > 1) den.push(`${k}!`)
  }
  return { count: Math.round(c), tex: den.length ? `\\frac{${word.length}!}{${den.join('\\,')}}` : `${word.length}!` }
}

export const ME1_GENS: Gen[] = [
  // ───────────────────────── Further work with functions
  {
    id: 'me1.inv',
    skill: 'me1.fn.inv',
    make: (r, d) => {
      if (d === 1) {
        const a = r.nz(-5, 5)
        const b = r.int(-6, 6)
        return {
          stem: `Find the inverse function of $f(x) = ${lin(a, b)}$.`,
          fields: [expr(`(x - (${b}))/(${a})`, `\\frac{x ${sgn(-b)}}{${a}}`, { placeholder: 'f^-1(x) = ...' })],
          solution: [`Swap $x$ and $y$: $x = ${a}y ${sgn(b)}$`, `Make $y$ the subject: $f^{-1}(x) = \\dfrac{x ${sgn(-b)}}{${a}}$`],
          marks: 1,
        }
      }
      if (d === 2 || d === 3) {
        const a = r.int(1, 4)
        const b = r.nz(-5, 5)
        const c = r.nz(1, 3)
        let e = r.int(-4, 4)
        if (a * e - b * c === 0) e += 1
        return {
          stem: `Find $f^{-1}(x)$ for $f(x) = \\dfrac{${lin(a, b)}}{${lin(c, e)}}$.`,
          fields: [expr(`(${b} - ${e}*x)/(${c}*x - ${a})`, `\\frac{${b} ${sgn(-e, `${Math.abs(e)}x`)}}{${lin(c, -a)}}`)],
          solution: [`Swap: $x = \\dfrac{${lin(a, b)}}{${lin(c, e)}}$`.replace(/x\)/g, 'y)').replace('$x = \\dfrac{', '$x = \\dfrac{'), `$x(${c}y ${sgn(e)}) = ${a}y ${sgn(b)}$`, `$y(${c}x - ${a}) = ${b} ${sgn(-e, `${Math.abs(e)}x`)}$`, `$f^{-1}(x) = \\dfrac{${b} ${sgn(-e, `${Math.abs(e)}x`)}}{${lin(c, -a)}}$`],
          marks: 2,
        }
      }
      const a = r.int(1, 5)
      const b = r.int(-4, 4)
      return {
        stem: `$f(x) = ${a} + \\sqrt{x ${sgn(-b)}}$ for $x \\ge ${b}$. Find $f^{-1}(x)$ and state its domain as $x \\ge c$.`,
        fields: [expr(`(x - ${a})^2 + (${b})`, `(x - ${a})^2 ${sgn(b)}`, { label: 'f⁻¹(x) =' }), num(a, `${a}`, { label: 'c =' })],
        solution: [`Swap: $x = ${a} + \\sqrt{y ${sgn(-b)}}$`, `$y = (x - ${a})^2 ${sgn(b)}$`, `Domain of $f^{-1}$ = range of $f$: $x \\ge ${a}$.`],
        marks: 3,
      }
    },
  },
  {
    id: 'me1.param',
    skill: 'me1.fn.param',
    make: (r, d) => {
      if (d <= 2) {
        const a = r.int(1, 4)
        return {
          stem: `Find the Cartesian equation of the curve $x = ${2 * a}t$, $y = ${a}t^2$, expressing $y$ in terms of $x$.`,
          fields: [expr(`x^2/${4 * a}`, `y = \\frac{x^2}{${4 * a}}`, { placeholder: 'y = ...' })],
          solution: [`$t = \\dfrac{x}{${2 * a}}$, so $y = ${a}\\left(\\dfrac{x}{${2 * a}}\\right)^2 = \\dfrac{x^2}{${4 * a}}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        const a = r.nz(-3, 4)
        const b = r.int(-4, 4)
        const c = r.int(-4, 4)
        return {
          stem: `Eliminate the parameter: $x = ${lin(a, b)}$ (written with $t$ as the parameter, i.e. $x = ${polyTex([a, b], 't')}$), $y = t^2 ${sgn(c)}$. Express $y$ in terms of $x$.`,
          fields: [expr(`((x - (${b}))/(${a}))^2 + (${c})`, `y = \\left(\\frac{x ${sgn(-b)}}{${a}}\\right)^2 ${sgn(c)}`)],
          solution: [`$t = \\dfrac{x ${sgn(-b)}}{${a}}$`, `Substitute into $y$.`],
          marks: 2,
        }
      }
      const h = r.int(-4, 4)
      const k = r.int(-4, 4)
      const rad = r.int(2, 6)
      return {
        stem: `The curve $x = ${h} + ${rad}\\cos\\theta$, $y = ${k} + ${rad}\\sin\\theta$ is a circle. Find its centre $(h, k)$ and radius.`,
        fields: [num(h, `${h}`, { label: 'h =' }), num(k, `${k}`, { label: 'k =' }), num(rad, `${rad}`, { label: 'radius =' })],
        solution: [`$(x - ${h})^2 + (y - ${k})^2 = ${rad}^2(\\cos^2\\theta + \\sin^2\\theta) = ${rad * rad}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.ineq',
    skill: 'me1.fn.ineq',
    make: (r, d) => {
      if (d === 1) {
        const a = r.int(-5, 5)
        const b = r.int(1, 6)
        return {
          stem: `Solve $|x ${sgn(-a)}| < ${b}$.`,
          fields: [mcq(r, [`$${a - b} < x < ${a + b}$`, `$x < ${a - b}$ or $x > ${a + b}$`, `$${-a - b} < x < ${-a + b}$`, `$x < ${a + b}$`])],
          solution: [`$-${b} < x ${sgn(-a)} < ${b}$`, `$${a - b} < x < ${a + b}$`],
          marks: 1,
        }
      }
      if (d === 2 || d === 3) {
        const p = r.int(-4, 4)
        const c = r.pick([1, 2, 4])
        const edge = new Q(p).add(new Q(1, c))
        return {
          stem: `Solve $\\dfrac{1}{x ${sgn(-p)}} \\le ${c}$.`,
          fields: [mcq(r, [`$x < ${p}$ or $x \\ge ${edge.tex}$`, `$${p} < x \\le ${edge.tex}$`, `$x \\le ${p}$ or $x \\ge ${edge.tex}$`, `$x \\ge ${edge.tex}$`])],
          solution: [
            `$x \\ne ${p}$. Multiply both sides by $(x ${sgn(-p)})^2$ (positive):`,
            `$x ${sgn(-p)} \\le ${c}(x ${sgn(-p)})^2 \\Rightarrow (x ${sgn(-p)})[${c}(x ${sgn(-p)}) - 1] \\ge 0$`,
            `Critical values $x = ${p}$ (excluded) and $x = ${edge.tex}$.`,
            `Solution: $x < ${p}$ or $x \\ge ${edge.tex}$`,
          ],
          hints: ['Never multiply an inequality by an expression that could be negative. Multiply by its square instead.'],
          marks: 3,
        }
      }
      const roots = [r.int(-5, -1), r.int(0, 2), r.int(3, 6)]
      const [a, b, c] = roots
      return {
        stem: `Solve $${polyTex(fromRoots(roots))} \\ge 0$, given that it factorises as $(x ${sgn(-a)})(x ${sgn(-b)})(x ${sgn(-c)})$.`,
        fields: [mcq(r, [`$${a} \\le x \\le ${b}$ or $x \\ge ${c}$`, `$x \\le ${a}$ or $${b} \\le x \\le ${c}$`, `$x \\ge ${c}$`, `$${a} \\le x \\le ${c}$`])],
        solution: ['A positive cubic: negative to the left of the smallest root, then alternates sign at each root.', `$\\ge 0$ on $[${a}, ${b}]$ and $[${c}, \\infty)$.`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Polynomials
  {
    id: 'me1.poly.rem',
    skill: 'me1.poly.rem',
    make: (r, d) => {
      const a = r.int(-4, 4)
      const b = r.int(-6, 6)
      const c = r.int(-8, 8)
      const k = r.nz(-3, 3)
      const P = (x: number) => x ** 3 + a * x * x + b * x + c
      if (d === 1)
        return {
          stem: `Find the remainder when $P(x) = ${polyTex([1, a, b, c])}$ is divided by $(x ${sgn(-k)})$.`,
          fields: [num(P(k), `${P(k)}`)],
          solution: [`Remainder theorem: remainder $= P(${k}) = ${P(k)}$`],
          marks: 1,
        }
      if (d <= 3) {
        // find m so that (x - k) is a factor of x^3 + m x^2 + bx + c  =>  m = -(k^3 + bk + c)/k^2
        const m = r.int(-5, 5)
        const cc = -(k ** 3 + m * k * k + b * k)
        return {
          stem: `$(x ${sgn(-k)})$ is a factor of $P(x) = x^3 + mx^2 ${sgn(b, `${Math.abs(b)}x`)} ${sgn(cc)}$. Find $m$.`,
          fields: [num(m, `${m}`)],
          solution: [`Factor theorem: $P(${k}) = 0$`, `$${k ** 3} + ${k * k}m ${sgn(b * k)} ${sgn(cc)} = 0 \\Rightarrow m = ${m}$`],
          marks: 2,
        }
      }
      // two conditions: P(x) = x^3 + px^2 + qx + 6, (x - u) factor, remainder R when divided by (x - v)
      const u = r.nz(-3, 3)
      const v = r.intNot(-3, 3, [u, 0])
      const p = r.int(-4, 4)
      const q = r.int(-6, 6)
      const const6 = -(u ** 3 + p * u * u + q * u)
      const Rv = v ** 3 + p * v * v + q * v + const6
      // unknowns p, q given constant term const6 fixed?  Instead keep constant term as given number and solve linear system
      return {
        stem: `$P(x) = x^3 + px^2 + qx ${sgn(const6)}$. $(x ${sgn(-u)})$ is a factor of $P(x)$, and the remainder when $P(x)$ is divided by $(x ${sgn(-v)})$ is $${Rv}$. Find $p$ and $q$.`,
        fields: [num(p, `${p}`, { label: 'p =' }), num(q, `${q}`, { label: 'q =' })],
        solution: [`$P(${u}) = 0$: $${u * u}p ${sgn(u)}q = ${-(u ** 3) - const6}$`, `$P(${v}) = ${Rv}$: $${v * v}p ${sgn(v)}q = ${Rv - v ** 3 - const6}$`, `Solve simultaneously: $p = ${p}$, $q = ${q}$.`],
        marks: 3,
      }
    },
  },
  {
    id: 'me1.poly.roots',
    skill: 'me1.poly.roots',
    make: (r, d) => {
      const a = r.pick([1, 2, 3])
      const b = r.int(-6, 6)
      const c = r.nz(-6, 6)
      const dd = r.nz(-8, 8)
      const s1 = new Q(-b, a)
      const s2 = new Q(c, a)
      const s3 = new Q(-dd, a)
      const sq = s1.mul(s1).sub(s2.mul(2))
      const rec = s2.div(s3)
      const fields: Field[] = [num(s1.str, s1.tex, { label: 'α + β + γ =' })]
      if (d >= 2) fields.push(num(s3.str, s3.tex, { label: 'αβγ =' }))
      if (d >= 3) fields.push(num(sq.str, sq.tex, { label: 'α² + β² + γ² =' }))
      if (d >= 4) fields.push(num(rec.str, rec.tex, { label: '1/α + 1/β + 1/γ =' }))
      return {
        stem: `$\\alpha$, $\\beta$, $\\gamma$ are the roots of $${polyTex([a, b, c, dd])} = 0$. Find:`,
        fields,
        solution: [
          `$\\sum\\alpha = -\\frac{b}{a} = ${s1.tex}$, $\\sum\\alpha\\beta = \\frac{c}{a} = ${s2.tex}$, $\\alpha\\beta\\gamma = -\\frac{d}{a} = ${s3.tex}$`,
          `$\\alpha^2 + \\beta^2 + \\gamma^2 = (\\sum\\alpha)^2 - 2\\sum\\alpha\\beta = ${sq.tex}$`,
          `$\\frac1\\alpha + \\frac1\\beta + \\frac1\\gamma = \\dfrac{\\sum\\alpha\\beta}{\\alpha\\beta\\gamma} = ${rec.tex}$`,
        ],
        marks: fields.length,
      }
    },
  },
  // ───────────────────────── Further trigonometry
  {
    id: 'me1.trig.comp',
    skill: 'me1.trig.comp',
    make: (r, d) => {
      if (d <= 2) {
        const opts: [string, number, string][] = [
          ['\\sin 75^\\circ', Math.sin((75 * Math.PI) / 180), '\\frac{\\sqrt6 + \\sqrt2}{4}'],
          ['\\cos 75^\\circ', Math.cos((75 * Math.PI) / 180), '\\frac{\\sqrt6 - \\sqrt2}{4}'],
          ['\\sin 15^\\circ', Math.sin((15 * Math.PI) / 180), '\\frac{\\sqrt6 - \\sqrt2}{4}'],
          ['\\cos 15^\\circ', Math.cos((15 * Math.PI) / 180), '\\frac{\\sqrt6 + \\sqrt2}{4}'],
          ['\\tan 75^\\circ', Math.tan((75 * Math.PI) / 180), '2 + \\sqrt3'],
          ['\\tan 15^\\circ', Math.tan((15 * Math.PI) / 180), '2 - \\sqrt3'],
          ['\\cos 105^\\circ', Math.cos((105 * Math.PI) / 180), '\\frac{\\sqrt2 - \\sqrt6}{4}'],
        ]
        const [t, v, ex] = r.pick(opts)
        return {
          stem: `Find the exact value of $${t}$.`,
          fields: [num(`${v}`, ex)],
          solution: ['Write the angle as a sum or difference of $30^\\circ, 45^\\circ, 60^\\circ$ and use the compound angle formula.', `$${t} = ${ex}$`],
          marks: 2,
        }
      }
      const triples: [number, number, number][] = [
        [3, 4, 5],
        [5, 12, 13],
        [8, 15, 17],
        [7, 24, 25],
      ]
      const [p1, q1, h1] = r.pick(triples)
      const [p2, q2, h2] = r.pick(triples)
      // sin A = p1/h1, cos A = q1/h1 ; cos B = q2/h2, sin B = p2/h2 (A, B acute)
      const which = d === 3 ? r.pick(['sin(A + B)', 'cos(A - B)']) : r.pick(['sin 2A', 'tan(A + B)'])
      let val: Q
      if (which === 'sin(A + B)') val = new Q(p1 * q2 + q1 * p2, h1 * h2)
      else if (which === 'cos(A - B)') val = new Q(q1 * q2 + p1 * p2, h1 * h2)
      else if (which === 'sin 2A') val = new Q(2 * p1 * q1, h1 * h1)
      else {
        const tA = new Q(p1, q1)
        const tB = new Q(p2, q2)
        val = tA.add(tB).div(new Q(1).sub(tA.mul(tB)))
      }
      return {
        stem: `$A$ and $B$ are acute angles with $\\sin A = \\dfrac{${p1}}{${h1}}$ and $\\cos B = \\dfrac{${q2}}{${h2}}$. Find the exact value of $\\${which.replace('(', '\\left(').replace(')', '\\right)')}$.`,
        fields: [num(val.str, val.tex)],
        solution: [`From right triangles: $\\cos A = \\dfrac{${q1}}{${h1}}$, $\\sin B = \\dfrac{${p2}}{${h2}}$.`, 'Apply the compound/double angle formula.', `$= ${val.tex}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.trig.aux',
    skill: 'me1.trig.aux',
    make: (r, d) => {
      const pairs: [number, number][] = [
        [1, 1],
        [1, Math.sqrt(3)],
        [Math.sqrt(3), 1],
        [3, 4],
        [4, 3],
        [5, 12],
        [2, 2],
      ]
      const [a, b] = r.pick(pairs)
      const at = Number.isInteger(a) ? `${a}` : '\\sqrt3'
      const bt = Number.isInteger(b) ? `${b}` : '\\sqrt3'
      const R = Math.hypot(a, b)
      const alpha = Math.atan2(b, a)
      const Rtex = Number.isInteger(R) ? `${R}` : `${round(R, 4)}`
      const nice = Math.abs((alpha * 12) / Math.PI - Math.round((alpha * 12) / Math.PI)) < 1e-9
      const alphaTex = nice ? piTex(Math.round((alpha * 12) / Math.PI), 12) : `\\tan^{-1}\\frac{${bt}}{${at}} \\approx ${round(alpha, 3)}`
      const fields: Field[] = [num(`${R}`, Rtex === `${R}` ? Rtex : `\\sqrt{${round(R * R, 4)}}`, { label: 'R =' }), num(`${alpha}`, alphaTex, { label: 'α =', tol: nice ? undefined : 0.0051 })]
      if (d >= 3) fields.push(num(`${R}`, Rtex, { label: 'Maximum value =' }))
      return {
        stem: `Express $${at}\\sin x + ${bt}\\cos x$ in the form $R\\sin(x + \\alpha)$ where $R > 0$ and $0 < \\alpha < \\frac{\\pi}{2}$${nice ? ' (give α exactly)' : ' (give α to 2 decimal places)'}.${d >= 3 ? ' Hence state the maximum value of the expression.' : ''}`,
        fields,
        solution: [`$R\\sin(x + \\alpha) = R\\cos\\alpha\\sin x + R\\sin\\alpha\\cos x$`, `$R\\cos\\alpha = ${at}$, $R\\sin\\alpha = ${bt}$`, `$R = \\sqrt{${round(a * a, 4)} + ${round(b * b, 4)}} = ${Rtex}$, $\\tan\\alpha = \\frac{${bt}}{${at}}$, so $\\alpha = ${alphaTex}$`],
        marks: d >= 3 ? 3 : 2,
      }
    },
  },
  {
    id: 'me1.trig.eqn',
    skill: 'me1.trig.eqn',
    make: (r, d) => {
      const opts: [string, (x: number) => number, string][] = [
        ['\\sin 2x = \\sin x', (x) => Math.sin(2 * x) - Math.sin(x), '$2\\sin x\\cos x - \\sin x = 0 \\Rightarrow \\sin x(2\\cos x - 1) = 0$'],
        ['\\cos 2x + \\cos x = 0', (x) => Math.cos(2 * x) + Math.cos(x), '$2\\cos^2 x + \\cos x - 1 = 0 \\Rightarrow (2\\cos x - 1)(\\cos x + 1) = 0$'],
        ['\\sin 2x = \\cos x', (x) => Math.sin(2 * x) - Math.cos(x), '$\\cos x(2\\sin x - 1) = 0$'],
        ['\\cos 2x = \\sin x', (x) => Math.cos(2 * x) - Math.sin(x), '$1 - 2\\sin^2 x = \\sin x \\Rightarrow (2\\sin x - 1)(\\sin x + 1) = 0$'],
        ['\\sqrt3\\sin x + \\cos x = 1', (x) => Math.sqrt(3) * Math.sin(x) + Math.cos(x) - 1, '$2\\sin\\left(x + \\frac{\\pi}{6}\\right) = 1$'],
        ['\\sin x + \\cos x = 1', (x) => Math.sin(x) + Math.cos(x) - 1, '$\\sqrt2\\sin\\left(x + \\frac{\\pi}{4}\\right) = 1$'],
      ]
      const [t, h, step] = d <= 2 ? r.pick(opts.slice(0, 4)) : r.pick(opts)
      const ks = scanPi(h, 12, 0, 24)
      return {
        stem: `Solve $${t}$ for $0 \\le x \\le 2\\pi$.`,
        fields: [set(ks.map((k) => piStr(k, 12)), ks.map((k) => piTex(k, 12)).join(',\\ '))],
        solution: [step, `$x = ${ks.map((k) => piTex(k, 12)).join(',\\ ')}$`],
        hints: ['Use a double-angle identity so both sides involve the same angle, then factorise.'],
        marks: 3,
      }
    },
  },
  {
    id: 'me1.trig.3d',
    skill: 'me1.trig.3d',
    make: (r, d) => {
      const h = r.int(10, 60)
      const angs = [30, 45, 60]
      const al = r.pick(angs)
      const be = r.pick(angs)
      const cot = (deg: number) => 1 / Math.tan((deg * Math.PI) / 180)
      const ab = h * Math.hypot(cot(al), cot(be))
      const c2 = (deg: number) => (deg === 30 ? 3 : deg === 45 ? 1 : new Q(1, 3).val)
      const exact = new Q(Math.round(3 * h * h * (c2(al) + c2(be))), 3)
      return {
        stem: `A vertical tower ${h} m tall stands at $T$. From point $A$, due south of $T$, the angle of elevation of the top is $${al}^\\circ$. From point $B$, due west of $T$, it is $${be}^\\circ$. Find the distance $AB$ to the nearest metre.`,
        fields: [num(Math.round(ab), `\\sqrt{${exact.tex}} \\approx ${Math.round(ab)}\\text{ m}`, { tol: 0.5 })],
        solution: [`$TA = ${h}\\cot ${al}^\\circ$, $TB = ${h}\\cot ${be}^\\circ$`, `$\\angle ATB = 90^\\circ$, so $AB^2 = TA^2 + TB^2 = ${exact.tex}$`, `$AB \\approx ${round(ab, 2)}$ m`],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Permutations and combinations
  {
    id: 'me1.perm',
    skill: 'me1.pc.perm',
    make: (r, d) => {
      if (d === 1) {
        const n = r.int(5, 9)
        const k = r.int(2, 4)
        return {
          stem: `In how many ways can ${k} of ${n} different books be arranged in a row on a shelf?`,
          fields: [num(fact(n) / fact(n - k), `^{${n}}P_{${k}} = ${fact(n) / fact(n - k)}`)],
          solution: [`$^{${n}}P_{${k}} = \\dfrac{${n}!}{${n - k}!} = ${fact(n) / fact(n - k)}$`],
          marks: 1,
        }
      }
      if (d === 2) {
        const w = r.pick(WORDS_REP)
        const a = arrangements(w)
        return {
          stem: `How many distinct arrangements are there of the letters of the word ${w}?`,
          fields: [num(a.count, `${a.tex} = ${a.count}`)],
          solution: ['Divide by the factorial of each repeated letter count.', `$${a.tex} = ${a.count}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        const [w, v] = r.pick(WORDS_DISTINCT)
        const c = w.length - v
        const together = fact(c + 1) * fact(v)
        return {
          stem: `How many arrangements of the letters of ${w} have all the vowels together?`,
          fields: [num(together, `${c + 1}! \\times ${v}! = ${together}`)],
          solution: [`Treat the ${v} vowels as one block: arrange ${c + 1} objects in $${c + 1}!$ ways.`, `Arrange the vowels inside the block in $${v}!$ ways.`, `Total $= ${together}$`],
          marks: 2,
        }
      }
      const n = r.int(6, 9)
      const apart = r.chance(0.5)
      const v = apart ? fact(n - 1) - 2 * fact(n - 2) : 2 * fact(n - 2)
      return {
        stem: `${n} people sit at a round table. In how many ways can they be seated if two particular people must ${apart ? 'not ' : ''}sit together?`,
        fields: [num(v, `${v}`)],
        solution: [`Circular arrangements of $n$: $(n - 1)!$.`, `Together: treat the pair as one, $(${n - 2})! \\times 2 = ${2 * fact(n - 2)}$.`, apart ? `Apart: $(${n - 1})! - ${2 * fact(n - 2)} = ${v}$` : ''].filter(Boolean),
        marks: 2,
      }
    },
  },
  {
    id: 'me1.comb',
    skill: 'me1.pc.comb',
    make: (r, d) => {
      const m = r.int(4, 9)
      const w = r.int(4, 9)
      const k = r.int(3, 5)
      if (d === 1) {
        return {
          stem: `How many committees of ${k} can be chosen from ${m + w} people?`,
          fields: [num(nCr(m + w, k), `^{${m + w}}C_{${k}} = ${nCr(m + w, k)}`)],
          solution: [`Order doesn't matter: $\\binom{${m + w}}{${k}} = ${nCr(m + w, k)}$`],
          marks: 1,
        }
      }
      if (d === 2) {
        const j = r.int(1, k - 1)
        const v = nCr(w, j) * nCr(m, k - j)
        return {
          stem: `A committee of ${k} is chosen from ${m} men and ${w} women. How many committees contain exactly ${j} women?`,
          fields: [num(v, `\\binom{${w}}{${j}}\\binom{${m}}{${k - j}} = ${v}`)],
          solution: [`Choose the women and the men independently: $\\binom{${w}}{${j}}\\times\\binom{${m}}{${k - j}} = ${v}$`],
          marks: 2,
        }
      }
      const v = nCr(m + w, k) - nCr(m, k)
      if (d === 3)
        return {
          stem: `A committee of ${k} is chosen from ${m} men and ${w} women. How many committees contain at least one woman?`,
          fields: [num(v, `\\binom{${m + w}}{${k}} - \\binom{${m}}{${k}} = ${v}`)],
          solution: ['Complement: all committees minus those with no women.', `$\\binom{${m + w}}{${k}} - \\binom{${m}}{${k}} = ${v}$`],
          marks: 2,
        }
      const pv = new Q(nCr(w, 2) * nCr(m, k - 2), nCr(m + w, k))
      return {
        stem: `A committee of ${k} is chosen at random from ${m} men and ${w} women. Find the probability that it contains exactly 2 women.`,
        fields: [num(pv.str, pv.tex)],
        solution: [`$P = \\dfrac{\\binom{${w}}{2}\\binom{${m}}{${k - 2}}}{\\binom{${m + w}}{${k}}} = ${pv.tex}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.binom',
    skill: 'me1.bin.exp',
    make: (r, d) => {
      if (d <= 2) {
        const n = r.int(4, 8)
        const a = r.nz(-3, 3)
        const b = r.nz(-3, 3)
        const k = r.int(1, n - 1)
        const v = nCr(n, k) * a ** k * b ** (n - k)
        return {
          stem: `Find the coefficient of $x^{${k}}$ in the expansion of $(${lin(a, b)})^{${n}}$.`,
          fields: [num(v, `${v}`)],
          solution: [`General term: $\\binom{${n}}{r}(${a}x)^{r}(${b})^{${n} - r}$`, `$r = ${k}$: $\\binom{${n}}{${k}}(${a})^{${k}}(${b})^{${n - k}} = ${v}$`],
          marks: 2,
        }
      }
      if (d === 3) {
        const m = r.int(2, 3)
        const n = 3 * m
        const a = r.nz(-3, 3)
        const rr = 2 * m // 2(n - r) - r = 0 => r = 2n/3
        const v = nCr(n, rr) * a ** rr
        return {
          stem: `Find the term independent of $x$ in the expansion of $\\left(x^2 ${sgn(a, `\\dfrac{${Math.abs(a)}}{x}`)}\\right)^{${n}}$.`,
          fields: [num(v, `${v}`)],
          solution: [`$T_{r+1} = \\binom{${n}}{r}(x^2)^{${n} - r}\\left(\\dfrac{${a}}{x}\\right)^r = \\binom{${n}}{r}(${a})^r x^{${2 * n} - 3r}$`, `Independent of $x$: $${2 * n} - 3r = 0 \\Rightarrow r = ${rr}$`, `Term $= \\binom{${n}}{${rr}}(${a})^{${rr}} = ${v}$`],
          marks: 3,
        }
      }
      const n = r.int(5, 8)
      const k = r.int(2, 4)
      const c = r.pick([2, 3, -2])
      const v = nCr(n, k) * c ** k + nCr(n, k - 1) * c ** (k - 1)
      return {
        stem: `Find the coefficient of $x^{${k}}$ in the expansion of $(1 + x)(1 ${sgn(c, `${Math.abs(c)}x`)})^{${n}}$.`,
        fields: [num(v, `${v}`)],
        solution: [`$x^{${k}}$ arises from $1 \\times (x^{${k}}\\text{ term})$ and $x \\times (x^{${k - 1}}\\text{ term})$.`, `$\\binom{${n}}{${k}}(${c})^{${k}} + \\binom{${n}}{${k - 1}}(${c})^{${k - 1}} = ${v}$`],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Induction
  {
    id: 'me1.induct',
    skill: 'me1.ind.proof',
    make: (r, d) => {
      const P: [string, string[]][] = [
        ['1 + 3 + 5 + \\dots + (2n - 1) = n^2', ['Base case $n = 1$: LHS $= 1 =$ RHS.', 'Assume true for $n = k$: $1 + 3 + \\dots + (2k - 1) = k^2$.', 'For $n = k + 1$: LHS $= k^2 + (2k + 1) = (k + 1)^2 =$ RHS.', 'True for $n = 1$, and true for $k$ ⇒ true for $k + 1$, so true for all $n \\ge 1$ by induction.']],
        ['\\sum_{r=1}^{n} r(r + 1) = \\frac{n(n + 1)(n + 2)}{3}', ['Base: $n = 1$, LHS $= 2$, RHS $= \\frac{1\\cdot2\\cdot3}{3} = 2$.', 'Assume $\\sum_{r=1}^{k} r(r+1) = \\frac{k(k+1)(k+2)}{3}$.', 'Then $\\sum_{r=1}^{k+1} = \\frac{k(k+1)(k+2)}{3} + (k+1)(k+2) = \\frac{(k+1)(k+2)(k+3)}{3}$.', 'Hence true for all $n \\ge 1$ by induction.']],
        ['\\sum_{r=1}^{n} \\frac{1}{r(r + 1)} = \\frac{n}{n + 1}', ['Base: $n = 1$: $\\frac12 = \\frac12$.', 'Assume true for $n = k$.', '$\\frac{k}{k+1} + \\frac{1}{(k+1)(k+2)} = \\frac{k(k+2) + 1}{(k+1)(k+2)} = \\frac{(k+1)^2}{(k+1)(k+2)} = \\frac{k+1}{k+2}$.', 'Hence true for all $n \\ge 1$.']],
        ['5^n - 1 \\text{ is divisible by } 4', ['Base: $n = 1$: $4$ is divisible by 4.', 'Assume $5^k - 1 = 4M$ for some integer $M$.', '$5^{k+1} - 1 = 5\\cdot5^k - 1 = 5(4M + 1) - 1 = 20M + 4 = 4(5M + 1)$.', 'Divisible by 4, so true for all $n \\ge 1$ by induction.']],
        ['7^n - 3^n \\text{ is divisible by } 4', ['Base: $7 - 3 = 4$ ✓.', 'Assume $7^k - 3^k = 4M$.', '$7^{k+1} - 3^{k+1} = 7(4M + 3^k) - 3\\cdot3^k = 28M + 4\\cdot3^k = 4(7M + 3^k)$.', 'Hence true for all $n \\ge 1$.']],
        ['n^3 + 2n \\text{ is divisible by } 3', ['Base: $1 + 2 = 3$ ✓.', 'Assume $k^3 + 2k = 3M$.', '$(k+1)^3 + 2(k+1) = k^3 + 2k + 3k^2 + 3k + 3 = 3(M + k^2 + k + 1)$.', 'Hence true for all $n \\ge 1$.']],
      ]
      const [st, sol] = d <= 2 ? r.pick(P.slice(0, 3)) : r.pick(P.slice(2))
      return {
        stem: `Prove by mathematical induction that, for all integers $n \\ge 1$, $$${st}$$`,
        fields: [proof(sol.join(' '))],
        solution: sol,
        hints: ['Write the base case, the inductive hypothesis, then work from the LHS of the $n = k + 1$ case.'],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Vectors
  {
    id: 'me1.vec',
    skill: 'me1.vec.ops',
    make: (r, d) => {
      const dim = d >= 3 ? 3 : 2
      const a: number[] = Array.from({ length: dim }, () => r.int(-5, 5))
      const b: number[] = Array.from({ length: dim }, () => r.int(-5, 5))
      if (!b.some((x) => x !== 0)) b[0] = 1
      if (!a.some((x) => x !== 0)) a[1] = 2
      const dot = a.reduce((s, x, i) => s + x * b[i], 0)
      const ma = Math.hypot(...a)
      const mb = Math.hypot(...b)
      const vt = (v: number[]) => `\\begin{pmatrix}${v.join('\\\\')}\\end{pmatrix}`
      if (d === 1)
        return {
          stem: `$\\mathbf{a} = ${vt(a)}$ and $\\mathbf{b} = ${vt(b)}$. Find $\\mathbf{a}\\cdot\\mathbf{b}$ and $|\\mathbf{a}|$.`,
          fields: [num(dot, `${dot}`, { label: 'a·b =' }), num(`sqrt(${a.reduce((s, x) => s + x * x, 0)})`, `\\sqrt{${a.reduce((s, x) => s + x * x, 0)}}`, { label: '|a| =' })],
          solution: [`$\\mathbf{a}\\cdot\\mathbf{b} = ${a.map((x, i) => `(${x})(${b[i]})`).join(' + ')} = ${dot}$`, `$|\\mathbf{a}| = \\sqrt{${a.map((x) => `${x}^2`).join(' + ')}}$`],
          marks: 2,
        }
      if (d === 2) {
        // find k so that (k, p) ⊥ (q, s)
        const p = r.nz(-5, 5)
        const q = r.nz(-4, 4)
        const s = r.int(-5, 5)
        const k = new Q(-p * s, q)
        return {
          stem: `Find $k$ such that $\\begin{pmatrix}k\\\\${p}\\end{pmatrix}$ is perpendicular to $\\begin{pmatrix}${q}\\\\${s}\\end{pmatrix}$.`,
          fields: [num(k.str, k.tex)],
          solution: ['Perpendicular ⇔ dot product is zero.', `$${q}k ${sgn(p * s)} = 0 \\Rightarrow k = ${k.tex}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        if (dot === 0) b[0] += 1
        const dot2 = a.reduce((s, x, i) => s + x * b[i], 0)
        const ang = (Math.acos(dot2 / (ma * Math.hypot(...b))) * 180) / Math.PI
        return {
          stem: `Find the angle between $\\mathbf{a} = ${vt(a)}$ and $\\mathbf{b} = ${vt(b)}$, to the nearest degree.`,
          fields: [num(Math.round(ang), `${Math.round(ang)}^\\circ`, { tol: 0.5 })],
          solution: [`$\\cos\\theta = \\dfrac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{a}||\\mathbf{b}|} = \\dfrac{${dot2}}{${round(ma, 3)} \\times ${round(Math.hypot(...b), 3)}}$`, `$\\theta \\approx ${round(ang, 1)}^\\circ$`],
          marks: 2,
        }
      }
      const coef = new Q(dot, b.reduce((s, x) => s + x * x, 0))
      const proj = b.map((x) => coef.mul(x))
      return {
        stem: `Find the projection of $\\mathbf{a} = ${vt(a)}$ onto $\\mathbf{b} = ${vt(b)}$. Enter each component.`,
        fields: proj.map((p, i) => num(p.str, p.tex, { label: ['x =', 'y =', 'z ='][i] })),
        solution: [`$\\text{proj}_{\\mathbf{b}}\\mathbf{a} = \\dfrac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{b}|^2}\\mathbf{b} = ${coef.tex}${vt(b)}$`],
        marks: 2,
        meta: { a: mb },
      }
    },
  },
  {
    id: 'me1.vec.motion',
    skill: 'me1.vec.motion',
    make: (r, d) => {
      const a = r.nz(-4, 4)
      const b = r.int(-5, 5)
      const c = r.nz(-3, 3)
      const e = r.int(-5, 5)
      const t0 = r.int(1, 4)
      const vx = a
      const vy = 2 * c * t0
      if (d <= 2)
        return {
          stem: `A particle has position $\\mathbf{r}(t) = (${lin(a, b).replace(/x/g, 't')})\\mathbf{i} + (${polyTex([c, 0, e], 't')})\\mathbf{j}$. Find its velocity vector and speed at $t = ${t0}$.`,
          fields: [num(vx, `${vx}`, { label: 'ẋ =' }), num(vy, `${vy}`, { label: 'ẏ =' }), num(`sqrt(${vx * vx + vy * vy})`, `\\sqrt{${vx * vx + vy * vy}}`, { label: 'speed =' })],
          solution: [`$\\dot{\\mathbf{r}} = ${a}\\mathbf{i} + ${2 * c}t\\,\\mathbf{j}$`, `At $t = ${t0}$: $${vx}\\mathbf{i} ${sgn(vy)}\\mathbf{j}$, speed $= \\sqrt{${vx * vx + vy * vy}}$`],
          marks: 2,
        }
      return {
        stem: `A particle has position $\\mathbf{r}(t) = (${polyTex([a, b], 't')})\\mathbf{i} + (${polyTex([c, 0, e], 't')})\\mathbf{j}$. Find the Cartesian equation of its path, giving $y$ in terms of $x$.`,
        fields: [expr(`${c}*((x - (${b}))/(${a}))^2 + (${e})`, `y = ${c}\\left(\\frac{x ${sgn(-b)}}{${a}}\\right)^2 ${sgn(e)}`)],
        solution: [`$t = \\dfrac{x ${sgn(-b)}}{${a}}$`, 'Substitute into $y$.'],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.proj',
    skill: 'me1.vec.proj',
    make: (r, d) => {
      const g = 10
      const V = 10 * r.int(1, 6)
      const th = r.pick([30, 45, 60])
      const s = Math.sin((th * Math.PI) / 180)
      const c = Math.cos((th * Math.PI) / 180)
      const T = (2 * V * s) / g
      const H = (V * V * s * s) / (2 * g)
      const Rg = (V * V * 2 * s * c) / g
      const sT = exactTex(s)
      if (d <= 2)
        return {
          stem: `A ball is projected from level ground with speed ${V} m/s at $${th}^\\circ$ to the horizontal. Take $g = 10$ m/s². Find the time of flight and the maximum height (exact).`,
          fields: [num(`${T}`, `\\frac{2(${V})(${sT})}{10}`, { label: 'time =' }), num(`${H}`, `${round(H, 4)}`, { label: 'max height =' })],
          solution: [`$\\dot y = ${V}\\sin ${th}^\\circ - 10t$, $y = ${V}t\\sin ${th}^\\circ - 5t^2$`, `Lands when $y = 0$: $t = \\dfrac{2(${V})\\sin ${th}^\\circ}{10}$`, `Max height when $\\dot y = 0$: $H = \\dfrac{(${V}\\sin ${th}^\\circ)^2}{20} = ${round(H, 4)}$ m`],
          marks: 3,
        }
      if (d === 3)
        return {
          stem: `A projectile is fired from level ground at ${V} m/s at $${th}^\\circ$ to the horizontal ($g = 10$ m/s²). Find its horizontal range exactly.`,
          fields: [num(`${Rg}`, `${round(Rg, 4)}\\text{ m}`)],
          solution: [`Range $= \\dfrac{V^2\\sin 2\\theta}{g} = \\dfrac{${V * V}\\sin ${2 * th}^\\circ}{10} = ${round(Rg, 4)}$ m`],
          marks: 2,
        }
      const h = 5 * r.int(2, 16)
      const t = Math.sqrt((2 * h) / g)
      return {
        stem: `A stone is thrown horizontally at ${V} m/s from the top of a cliff ${h} m high ($g = 10$ m/s²). How far from the base of the cliff does it land? Give an exact answer.`,
        fields: [num(`${V}*sqrt(${(2 * h) / g})`, `${V}\\sqrt{${(2 * h) / g}}`)],
        solution: [`Vertical: $${h} = 5t^2 \\Rightarrow t = \\sqrt{${(2 * h) / g}}$`, `Horizontal: $x = ${V}t = ${V}\\sqrt{${(2 * h) / g}}$ m`],
        marks: 2,
        meta: { a: t },
      }
    },
  },
  // ───────────────────────── Inverse trig
  {
    id: 'me1.itf',
    skill: 'me1.itf.val',
    make: (r, d) => {
      if (d <= 2) {
        const opts: [string, number][] = [
          ['\\sin^{-1}\\left(-\\frac{\\sqrt3}{2}\\right)', -Math.PI / 3],
          ['\\cos^{-1}\\left(-\\frac12\\right)', (2 * Math.PI) / 3],
          ['\\tan^{-1}(-1)', -Math.PI / 4],
          ['\\cos^{-1}\\left(-\\frac{1}{\\sqrt2}\\right)', (3 * Math.PI) / 4],
          ['\\sin^{-1}\\left(\\frac12\\right)', Math.PI / 6],
          ['\\tan^{-1}\\sqrt3', Math.PI / 3],
          ['\\cos^{-1}\\left(-\\frac{\\sqrt3}{2}\\right)', (5 * Math.PI) / 6],
        ]
        const [t, v] = r.pick(opts)
        const k = Math.round((v / Math.PI) * 12)
        return {
          stem: `Find the exact value of $${t}$.`,
          fields: [num(piStr(k, 12), piTex(k, 12))],
          solution: ['Remember the ranges: $\\sin^{-1}, \\tan^{-1}$ give angles in $[-\\frac\\pi2, \\frac\\pi2]$; $\\cos^{-1}$ gives $[0, \\pi]$.', `$= ${piTex(k, 12)}$`],
          marks: 1,
        }
      }
      const triples: [number, number, number][] = [
        [3, 4, 5],
        [5, 12, 13],
        [8, 15, 17],
      ]
      const [p, q, h] = r.pick(triples)
      const v = new Q(q, h)
      return {
        stem: `Find the exact value of $\\cos\\left(\\sin^{-1}\\dfrac{${p}}{${h}}\\right)$${d === 4 ? ` and $\\tan\\left(\\cos^{-1}\\dfrac{${q}}{${h}}\\right)$` : ''}.`,
        fields: [num(v.str, v.tex, { label: d === 4 ? 'cos(...) =' : undefined }), ...(d === 4 ? [num(`${p}/${q}`, tf(p, q), { label: 'tan(...) =' })] : [])],
        solution: [`Let $\\theta = \\sin^{-1}\\frac{${p}}{${h}}$, so $\\sin\\theta = \\frac{${p}}{${h}}$ with $\\theta$ acute.`, `Right triangle with sides ${p}, ${q}, ${h}: $\\cos\\theta = \\frac{${q}}{${h}}$.`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.itf.calc',
    skill: 'me1.itf.calc',
    make: (r, d) => {
      const a = r.int(2, 5)
      if (d <= 2) {
        const T: [string, string, string, string][] = [
          [`\\sin^{-1}\\frac{x}{${a}}`, `1/sqrt(${a * a} - x^2)`, `\\frac{1}{\\sqrt{${a * a} - x^2}}`, `asin(x/${a})`],
          [`\\tan^{-1}(${a}x)`, `${a}/(1 + ${a * a}*x^2)`, `\\frac{${a}}{1 + ${a * a}x^2}`, `atan(${a}*x)`],
          [`\\cos^{-1}(${a}x)`, `-${a}/sqrt(1 - ${a * a}*x^2)`, `-\\frac{${a}}{\\sqrt{1 - ${a * a}x^2}}`, `acos(${a}*x)`],
          [`x\\tan^{-1}x`, `atan(x) + x/(1 + x^2)`, `\\tan^{-1}x + \\frac{x}{1 + x^2}`, `x*atan(x)`],
        ]
        const t = d === 1 ? r.pick(T.slice(0, 2)) : r.pick(T)
        return {
          stem: `Differentiate $y = ${t[0]}$.`,
          fields: [expr(t[1], t[2])],
          solution: ["$\\frac{d}{dx}\\sin^{-1}f = \\frac{f'}{\\sqrt{1 - f^2}}$, $\\frac{d}{dx}\\cos^{-1}f = -\\frac{f'}{\\sqrt{1 - f^2}}$, $\\frac{d}{dx}\\tan^{-1}f = \\frac{f'}{1 + f^2}$", `$y' = ${t[2]}$`],
          marks: 2,
          meta: { f: t[3] },
        }
      }
      const T: [string, string, string, string, number, number][] = [
        [`\\int_0^{${a}} \\frac{dx}{${a * a} + x^2}`, `pi/(4*${a})`, `\\frac{\\pi}{${4 * a}}`, `1/(${a * a}+x^2)`, 0, a],
        [`\\int_0^{${a}/2} \\frac{dx}{\\sqrt{${a * a} - x^2}}`, 'pi/6', '\\frac{\\pi}{6}', `1/sqrt(${a * a}-x^2)`, 0, a / 2],
        [`\\int_0^{1} \\frac{${a}}{1 + ${a * a}x^2}\\,dx`, `atan(${a})`, `\\tan^{-1}${a}`, `${a}/(1+${a * a}*x^2)`, 0, 1],
      ]
      const t = r.pick(T)
      return {
        stem: `Evaluate $\\displaystyle ${t[0]}$ exactly.`,
        fields: [num(t[1], t[2])],
        solution: ['$\\int\\frac{dx}{\\sqrt{a^2 - x^2}} = \\sin^{-1}\\frac{x}{a} + C$, $\\int\\frac{a}{a^2 + x^2}dx = \\tan^{-1}\\frac{x}{a} + C$', `$= ${t[2]}$`],
        marks: 2,
        meta: { integrand: t[3], a: t[4], b: t[5] },
      }
    },
  },
  {
    id: 'me1.fcs.param',
    skill: 'me1.fcs.param',
    make: (r, d) => {
      if (d <= 2) {
        const t0 = r.nz(-3, 3)
        return {
          stem: `A curve is given by $x = t^2$, $y = t^3$. Find $\\dfrac{dy}{dx}$ at $t = ${t0}$.`,
          fields: [num(`3*${t0}/2`, tf(3 * t0, 2))],
          solution: [`$\\dfrac{dy}{dx} = \\dfrac{dy/dt}{dx/dt} = \\dfrac{3t^2}{2t} = \\dfrac{3t}{2}$`, `At $t = ${t0}$: $${tf(3 * t0, 2)}$`],
          marks: 2,
        }
      }
      const k = r.int(1, 5)
      const x0 = r.int(1, 3)
      const y0 = x0 ** 3 + k * x0
      const ans = new Q(1, 3 * x0 * x0 + k)
      return {
        stem: `$f(x) = x^3 + ${k === 1 ? '' : k}x$. Find the gradient of $y = f^{-1}(x)$ at the point where $x = ${y0}$.`,
        fields: [num(ans.str, ans.tex)],
        solution: [`$f(${x0}) = ${y0}$, so $f^{-1}(${y0}) = ${x0}$.`, `$(f^{-1})'(${y0}) = \\dfrac{1}{f'(${x0})} = \\dfrac{1}{${3 * x0 * x0 + k}}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.sub',
    skill: 'me1.fcs.sub',
    make: (r, d) => {
      if (d <= 2) {
        const n = r.int(2, 4)
        const v = new Q(2 ** (n + 1) - 1, 2 * (n + 1))
        return {
          stem: `Use the substitution $u = x^2 + 1$ to evaluate $\\displaystyle\\int_0^1 x(x^2 + 1)^{${n}}\\,dx$.`,
          fields: [num(v.str, v.tex)],
          solution: [`$du = 2x\\,dx$; limits $x = 0 \\to u = 1$, $x = 1 \\to u = 2$.`, `$= \\dfrac12\\int_1^2 u^{${n}}\\,du = \\dfrac{1}{${2 * (n + 1)}}[u^{${n + 1}}]_1^2 = ${v.tex}$`],
          marks: 3,
          meta: { integrand: `x*(x^2+1)^${n}`, a: 0, b: 1 },
        }
      }
      if (d === 3) {
        const n = r.int(2, 5)
        return {
          stem: `Use the substitution $u = \\cos x$ to evaluate $\\displaystyle\\int_0^{\\frac{\\pi}{2}} \\sin x\\cos^{${n}}x\\,dx$.`,
          fields: [num(`1/${n + 1}`, tf(1, n + 1))],
          solution: ['$du = -\\sin x\\,dx$; $x = 0 \\to u = 1$, $x = \\frac\\pi2 \\to u = 0$.', `$= \\int_0^1 u^{${n}}\\,du = \\dfrac{1}{${n + 1}}$`],
          marks: 3,
          meta: { integrand: `sin(x)*cos(x)^${n}`, a: 0, b: Math.PI / 2 },
        }
      }
      const m = r.int(2, 4)
      const v = new Q(2 * m ** 3, 3).sub(2 * m).add(new Q(4, 3))
      return {
        stem: `Use the substitution $u = x + 1$ to evaluate $\\displaystyle\\int_0^{${m * m - 1}} \\frac{x}{\\sqrt{x + 1}}\\,dx$.`,
        fields: [num(v.str, v.tex)],
        solution: [`$x = u - 1$, $dx = du$; limits $u = 1$ to $u = ${m * m}$.`, `$\\int_1^{${m * m}} (u^{1/2} - u^{-1/2})\\,du = \\left[\\tfrac23u^{3/2} - 2u^{1/2}\\right]_1^{${m * m}} = ${v.tex}$`],
        marks: 3,
        meta: { integrand: 'x/sqrt(x+1)', a: 0, b: m * m - 1 },
      }
    },
  },
  {
    id: 'me1.sin2',
    skill: 'me1.fcs.trig',
    make: (r, d) => {
      const n = d <= 2 ? 1 : r.int(2, 3)
      const useSin = r.chance(0.5)
      const bs: [string, number, number][] = [
        ['\\frac{\\pi}{2}', 6, 12],
        ['\\frac{\\pi}{4}', 3, 12],
        ['\\frac{\\pi}{6}', 2, 12],
        ['\\frac{\\pi}{3}', 4, 12],
      ]
      const [bt, kb, den] = r.pick(bs)
      const b = (kb * Math.PI) / den
      const val = useSin ? b / 2 - Math.sin(2 * n * b) / (4 * n) : b / 2 + Math.sin(2 * n * b) / (4 * n)
      const sinPart = Math.sin(2 * n * b)
      return {
        stem: `Evaluate $\\displaystyle\\int_0^{${bt}} \\${useSin ? 'sin' : 'cos'}^2 ${n === 1 ? '' : n}x\\,dx$ exactly.`,
        fields: [num(`${val}`, `${piTex(kb, 2 * den)} ${Math.abs(sinPart) < 1e-12 ? '' : `${(useSin ? -1 : 1) * sinPart < 0 ? '-' : '+'} \\frac{1}{${4 * n}}\\left(${exactTex(Math.abs(sinPart))}\\right)`}`)],
        solution: [`$\\${useSin ? 'sin' : 'cos'}^2 ${n === 1 ? '' : n}x = \\tfrac12(1 ${useSin ? '-' : '+'} \\cos ${2 * n}x)$`, `$\\int = \\left[\\tfrac{x}{2} ${useSin ? '-' : '+'} \\tfrac{\\sin ${2 * n}x}{${4 * n}}\\right]_0^{${bt}}$`],
        marks: 2,
        meta: { integrand: `${useSin ? 'sin' : 'cos'}(${n}*x)^2`, a: 0, b },
      }
    },
  },
  // ───────────────────────── Further applications of calculus
  {
    id: 'me1.vol',
    skill: 'me1.fac.vol',
    make: (r, d) => {
      const a = r.int(1, 4)
      if (d <= 2) {
        const k = r.int(1, 4)
        return {
          stem: `The region under $y = \\sqrt{${k === 1 ? '' : k}x}$ from $x = 0$ to $x = ${a}$ is rotated about the $x$-axis. Find the exact volume.`,
          fields: [num(`pi*${k}*${a * a}/2`, piTex(k * a * a, 2))],
          solution: [`$V = \\pi\\int_0^{${a}} y^2\\,dx = \\pi\\int_0^{${a}} ${k === 1 ? '' : k}x\\,dx = ${piTex(k * a * a, 2)}$`],
          marks: 2,
          meta: { integrand: `pi*${k}*x`, a: 0, b: a },
        }
      }
      if (d === 3) {
        const h = r.int(1, 5)
        return {
          stem: `The region bounded by $y = x^2$, the $y$-axis and $y = ${h}$ is rotated about the $y$-axis. Find the exact volume.`,
          fields: [num(`pi*${h * h}/2`, piTex(h * h, 2))],
          solution: [`$V = \\pi\\int_0^{${h}} x^2\\,dy = \\pi\\int_0^{${h}} y\\,dy = ${piTex(h * h, 2)}$`],
          marks: 2,
        }
      }
      const b = a + 1
      return {
        stem: `The region between $y = x$ and $y = x^2$ is rotated about the $x$-axis. Find the exact volume.`,
        fields: [num(`2*pi/15`, '\\frac{2\\pi}{15}')],
        solution: ['The curves meet at $x = 0$ and $x = 1$.', '$V = \\pi\\int_0^1 (x^2 - x^4)\\,dx = \\pi\\left(\\frac13 - \\frac15\\right) = \\frac{2\\pi}{15}$'],
        marks: 3,
        meta: { a: b * 0 },
      }
    },
  },
  {
    id: 'me1.de',
    skill: 'me1.fac.de',
    make: (r, d) => {
      if (d === 1) {
        const a = r.nz(-3, 4)
        const y0 = r.int(-5, 5)
        const x1 = r.int(1, 3)
        return {
          stem: `Solve $\\dfrac{dy}{dx} = ${2 * a}x + 1$ given $y = ${y0}$ when $x = 0$. Find $y$ when $x = ${x1}$.`,
          fields: [num(a * x1 * x1 + x1 + y0, `${a * x1 * x1 + x1 + y0}`)],
          solution: [`$y = ${a}x^2 + x + C$, and $C = ${y0}$.`, `At $x = ${x1}$: $y = ${a * x1 * x1 + x1 + y0}$`],
          marks: 2,
        }
      }
      if (d === 2) {
        const A = 10 * r.int(1, 10)
        const T = r.int(2, 5)
        const B = Math.round(A * (1 + r.int(2, 8) / 10))
        const t2 = T + r.int(1, 4)
        const val = A * (B / A) ** (t2 / T)
        return {
          stem: `$\\dfrac{dQ}{dt} = kQ$ with $Q = ${A}$ when $t = 0$ and $Q = ${B}$ when $t = ${T}$. Find $Q$ when $t = ${t2}$, to 1 decimal place.`,
          fields: [num(round(val, 1), `${round(val, 1)}`, { tol: 0.051 })],
          solution: [`$Q = ${A}e^{kt}$; $k = \\frac{1}{${T}}\\ln\\frac{${B}}{${A}}$`, `$Q(${t2}) = ${A}\\left(\\frac{${B}}{${A}}\\right)^{${t2}/${T}} \\approx ${round(val, 1)}$`],
          marks: 3,
        }
      }
      if (d === 3) {
        const a = r.int(1, 5)
        const b = r.int(1, 6)
        return {
          stem: `Solve $\\dfrac{dy}{dx} = \\dfrac{x}{y}$ with $y = ${a}$ when $x = 0$ (and $y > 0$). Find $y$ when $x = ${b}$.`,
          fields: [num(`sqrt(${a * a + b * b})`, `\\sqrt{${a * a + b * b}}`)],
          solution: ['Separate: $\\int y\\,dy = \\int x\\,dx \\Rightarrow y^2 = x^2 + C$', `$C = ${a * a}$, so $y = \\sqrt{x^2 + ${a * a}}$`, `At $x = ${b}$: $y = \\sqrt{${a * a + b * b}}$`],
          marks: 3,
        }
      }
      const C = 100 * r.int(5, 20)
      const P0 = 100 * r.int(1, 4)
      const k = r.pick([0.2, 0.3, 0.5])
      const t = r.int(2, 8)
      const A = (C - P0) / P0
      const P = C / (1 + A * Math.exp(-k * t))
      return {
        stem: `A population satisfies $\\dfrac{dP}{dt} = ${k}P\\left(1 - \\dfrac{P}{${C}}\\right)$ with $P(0) = ${P0}$. The solution is $P = \\dfrac{${C}}{1 + Ae^{-${k}t}}$. Find $A$ and $P(${t})$ to the nearest whole number.`,
        fields: [num(A, `${round(A, 4)}`, { label: 'A =' }), num(Math.round(P), `${Math.round(P)}`, { label: `P(${t}) =`, tol: 0.5 })],
        solution: [`$${P0} = \\dfrac{${C}}{1 + A} \\Rightarrow A = ${round(A, 4)}$`, `$P(${t}) = \\dfrac{${C}}{1 + ${round(A, 4)}e^{-${round(k * t, 2)}}} \\approx ${Math.round(P)}$`],
        marks: 3,
      }
    },
  },
  {
    id: 'me1.rr',
    skill: 'me1.fac.rr',
    make: (r, d) => {
      if (d <= 2) {
        const R = r.int(10, 100)
        const a = r.int(2, 10)
        return {
          stem: `A spherical balloon is inflated at ${R} cm³/s. Find the exact rate at which the radius is increasing when the radius is ${a} cm.`,
          fields: [num(`${R}/(4*pi*${a * a})`, `\\frac{${R}}{${4 * a * a}\\pi}`)],
          solution: ['$V = \\frac43\\pi r^3 \\Rightarrow \\frac{dV}{dr} = 4\\pi r^2$', `$\\dfrac{dr}{dt} = \\dfrac{dV/dt}{dV/dr} = \\dfrac{${R}}{4\\pi(${a})^2}$ cm/s`],
          marks: 2,
        }
      }
      const P = r.int(15, 25)
      const T0 = r.int(80, 95)
      const T1 = r.int(55, T0 - 10)
      const t1 = r.int(5, 15)
      const t2 = t1 + r.int(5, 20)
      const k = Math.log((T1 - P) / (T0 - P)) / t1
      const T2 = P + (T0 - P) * Math.exp(k * t2)
      return {
        stem: `Newton's law of cooling: $\\dfrac{dT}{dt} = k(T - ${P})$, so $T = ${P} + Ae^{kt}$. A drink cools from ${T0}°C to ${T1}°C in ${t1} minutes. Find its temperature after ${t2} minutes, to 1 decimal place.`,
        fields: [num(round(T2, 1), `${round(T2, 1)}^\\circ\\text{C}`, { tol: 0.051 })],
        solution: [`$A = ${T0 - P}$`, `$${T1} = ${P} + ${T0 - P}e^{${t1}k} \\Rightarrow k = \\frac{1}{${t1}}\\ln\\frac{${T1 - P}}{${T0 - P}} \\approx ${round(k, 5)}$`, `$T(${t2}) \\approx ${round(T2, 1)}$°C`],
        marks: 3,
      }
    },
  },
  {
    id: 'me1.mult',
    skill: 'me1.fac.mult',
    make: (r, d) => {
      if (d <= 2) {
        const a = r.int(-4, 4)
        const m = r.int(1, 3)
        const desc = m === 1 ? 'Crosses the x-axis' : m === 2 ? 'Touches the x-axis (turning point) without crossing' : 'Crosses with a horizontal point of inflection'
        return {
          stem: `How does the graph of $P(x) = (x ${sgn(-a)})^{${m}}(x ${sgn(-(a + 3))})$ behave at $x = ${a}$?`,
          fields: [mcq(r, [desc, ...['Crosses the x-axis', 'Touches the x-axis (turning point) without crossing', 'Crosses with a horizontal point of inflection'].filter((x) => x !== desc), 'Has a vertical asymptote'])],
          solution: [`$x = ${a}$ is a zero of multiplicity ${m}.`, 'Multiplicity 1: crosses; even: touches (turning point); odd > 1: horizontal point of inflection.'],
          marks: 1,
        }
      }
      const s = r.int(1, 3)
      // x^3 - 3s^2 x + k has a double root at x = ±s: k = ±2s^3
      return {
        stem: `Find all values of $k$ for which $P(x) = x^3 - ${3 * s * s}x + k$ has a double root.`,
        fields: [set([2 * s ** 3, -2 * s ** 3], `k = \\pm ${2 * s ** 3}`)],
        solution: [`A double root at $x = \\alpha$ means $P(\\alpha) = P'(\\alpha) = 0$.`, `$P'(x) = 3x^2 - ${3 * s * s} = 0 \\Rightarrow \\alpha = \\pm ${s}$`, `$P(${s}) = 0 \\Rightarrow k = ${2 * s ** 3}$; $P(-${s}) = 0 \\Rightarrow k = -${2 * s ** 3}$`],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Binomial distribution & sampling
  {
    id: 'me1.bindist',
    skill: 'me1.bd.bin',
    make: (r, d) => {
      const n = r.int(4, 10)
      const p = r.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6])
      if (d <= 2) {
        const k = r.int(1, n - 1)
        const v = nCr(n, k) * p ** k * (1 - p) ** (n - k)
        return {
          stem: `$X \\sim \\mathrm{Bin}(${n}, ${p})$. Find $P(X = ${k})$ correct to 4 decimal places.`,
          fields: [num(round(v, 4), `\\binom{${n}}{${k}}(${p})^{${k}}(${round(1 - p, 2)})^{${n - k}} \\approx ${round(v, 4)}`, { tol: 0.00006 })],
          solution: [`$P(X = ${k}) = \\binom{${n}}{${k}}(${p})^{${k}}(${round(1 - p, 2)})^{${n - k}} \\approx ${round(v, 4)}$`],
          marks: 2,
        }
      }
      if (d === 3) {
        const v = 1 - (1 - p) ** n
        return {
          stem: `A test has ${n} multiple-choice questions, each answered correctly with probability ${p}, independently. Find the probability of at least one correct answer, to 4 decimal places, and the expected number correct.`,
          fields: [num(round(v, 4), `${round(v, 4)}`, { tol: 0.00006, label: 'P(X ≥ 1) =' }), num(round(n * p, 4), `${round(n * p, 4)}`, { label: 'E(X) =' })],
          solution: [`$P(X \\ge 1) = 1 - (${round(1 - p, 2)})^{${n}} \\approx ${round(v, 4)}$`, `$E(X) = np = ${round(n * p, 4)}$`],
          marks: 2,
        }
      }
      const mu = r.int(4, 12)
      const v = r.pick([2.4, 1.6, 3, 2.1])
      // np = mu, np(1-p) = v => 1-p = v/mu
      const q = v / mu
      if (q <= 0 || q >= 1) return { stem: `$X \\sim \\mathrm{Bin}(n, p)$ with $E(X) = 6$ and $\\mathrm{Var}(X) = 2.4$. Find $n$ and $p$.`, fields: [num(10, '10', { label: 'n =' }), num(0.6, '0.6', { label: 'p =' })], solution: ['$1 - p = \\frac{2.4}{6} = 0.4$, $p = 0.6$, $n = 10$'], marks: 2 }
      const pp = 1 - q
      const nn = mu / pp
      if (!Number.isInteger(Math.round(nn * 1e9) / 1e9)) return { stem: `$X \\sim \\mathrm{Bin}(n, p)$ with $E(X) = 6$ and $\\mathrm{Var}(X) = 2.4$. Find $n$ and $p$.`, fields: [num(10, '10', { label: 'n =' }), num(0.6, '0.6', { label: 'p =' })], solution: ['$1 - p = \\frac{2.4}{6} = 0.4$, $p = 0.6$, $n = 10$'], marks: 2 }
      return {
        stem: `$X \\sim \\mathrm{Bin}(n, p)$ with $E(X) = ${mu}$ and $\\mathrm{Var}(X) = ${v}$. Find $n$ and $p$.`,
        fields: [num(Math.round(nn), `${Math.round(nn)}`, { label: 'n =' }), num(round(pp, 4), `${round(pp, 4)}`, { label: 'p =' })],
        solution: [`$\\dfrac{np(1 - p)}{np} = 1 - p = ${round(q, 4)}$`, `$p = ${round(pp, 4)}$, $n = ${Math.round(nn)}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me1.samp',
    skill: 'me1.bd.samp',
    make: (r, d) => {
      const mu = r.int(20, 80)
      const sd = r.int(2, 10) * 3
      const n = r.pick([4, 9, 16, 25, 36, 100])
      const se = sd / Math.sqrt(n)
      if (d <= 2)
        return {
          stem: `A population has mean ${mu} and standard deviation ${sd}. Samples of size ${n} are taken. Find the mean and standard deviation of the sample mean $\\bar X$.`,
          fields: [num(mu, `${mu}`, { label: 'mean =' }), num(se, `${round(se, 4)}`, { label: 'SD =' })],
          solution: [`$E(\\bar X) = \\mu = ${mu}$`, `$\\sigma_{\\bar X} = \\dfrac{\\sigma}{\\sqrt n} = \\dfrac{${sd}}{${Math.sqrt(n)}} = ${round(se, 4)}$`],
          marks: 2,
        }
      return {
        stem: `A population has mean ${mu} and standard deviation ${sd}. For random samples of size ${n}, use the empirical rule (sample mean approximately normal) to estimate $P(\\bar X > ${round(mu + 2 * se, 4)})$.`,
        fields: [num(0.025, '0.025', { tol: 0.0006 })],
        solution: [`$\\sigma_{\\bar X} = ${round(se, 4)}$, so $${round(mu + 2 * se, 4)}$ is 2 standard errors above the mean.`, 'By the empirical rule, $P \\approx 0.025$.'],
        marks: 2,
      }
    },
  },
]
