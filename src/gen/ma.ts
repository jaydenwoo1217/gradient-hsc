// Mathematics Advanced question generators.
import { EXACT_ANGLES, derivCoeffs, evalPoly, exactTex, fromRoots, polyStr, polyTex, round, sgn, simplifySurd, surdTex, tf } from '../lib/fmt'
import type { Gen } from './util'
import { Q, expr, mcq, num, piStr, piTex, polyAntiStr, polyAntiTex, polyIntegral, scanPi, set } from './util'

const RAT_FORBID = [{ re: '\\/\\s*(\\([^)]*(sqrt|√)|(sqrt|√)|[0-9.]+\\s*\\*?\\s*(sqrt|√))', msg: 'Right value, but the denominator is not rationalised.' }]

const fnTex = (f: string) => f
const lin = (a: number, b: number) => polyTex([a, b])

export const MA_GENS: Gen[] = [
  // ───────────────────────── Working with functions
  {
    id: 'ma.surd.rat',
    skill: 'ma.fn.surds',
    make: (r, d) => {
      const b = r.pick([2, 3, 5, 6, 7, 10, 11])
      if (d === 1) {
        const a = r.int(2, 9)
        return {
          stem: `Express $\\dfrac{${a}}{\\sqrt{${b}}}$ with a rational denominator.`,
          fields: [num(`${a}*sqrt(${b})/${b}`, tf(a, b).replace(/\\frac\{(\d+)\}/, `\\frac{$1\\sqrt{${b}}}`).replace(/^(\d+)$/, `$1\\sqrt{${b}}`), { forbid: RAT_FORBID })],
          solution: [`Multiply top and bottom by $\\sqrt{${b}}$:`, `$$\\frac{${a}}{\\sqrt{${b}}}\\times\\frac{\\sqrt{${b}}}{\\sqrt{${b}}} = \\frac{${a}\\sqrt{${b}}}{${b}}$$`, a % b === 0 ? `Simplify: $${a / b}\\sqrt{${b}}$.` : ''].filter(Boolean),
          hints: ['Multiply numerator and denominator by the surd in the denominator.'],
          marks: 1,
        }
      }
      let c = r.nz(-5, 5)
      while (b - c * c === 0) c = r.nz(-5, 5)
      const a = r.int(1, 8)
      const den = b - c * c
      const conj = `\\sqrt{${b}} ${sgn(-c)}`
      return {
        stem: `Express $\\dfrac{${a}}{\\sqrt{${b}} ${sgn(c)}}$ in the form $\\dfrac{p\\sqrt{q} + r}{s}$ with a rational denominator.`,
        fields: [num(`${a}*(sqrt(${b}) - (${c}))/(${den})`, `\\frac{${a === 1 ? '' : a}(${conj})}{${den}}`, { forbid: RAT_FORBID })],
        solution: [
          `Multiply by the conjugate $\\dfrac{${conj}}{${conj}}$.`,
          `Denominator: $(\\sqrt{${b}})^2 - (${c})^2 = ${b} - ${c * c} = ${den}$ (difference of two squares).`,
          `$$\\frac{${a}}{\\sqrt{${b}} ${sgn(c)}} = \\frac{${a === 1 ? '' : a}(${conj})}{${den}}$$`,
        ],
        hints: ['Use the conjugate of the denominator.', '$(\\sqrt{b}+c)(\\sqrt{b}-c) = b - c^2$'],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.index',
    skill: 'ma.fn.surds',
    make: (r, d) => {
      const a = r.int(2, 4)
      const m = r.int(2, 5)
      const n = d >= 3 ? r.pick([2, 3, -1]) : r.int(2, 3)
      const k = r.int(-3, 4)
      const b = r.pick([2, 4, 8])
      const withX = d >= 2
      const coef = (n >= 0 ? new Q(a ** n) : new Q(1, a ** -n)).div(b)
      const pow = m * n + k - (withX ? 1 : 0)
      const coefTex = coef.tex === '1' ? '' : coef.tex
      return {
        stem: `Simplify $\\dfrac{(${a}x^{${m}})^{${n}}\\times x^{${k}}}{${b}${withX ? 'x' : ''}}$, writing your answer with a single power of $x$.`,
        fields: [expr(`${coef.str}*x^(${pow})`, `${coefTex}x^{${pow}}`)],
        solution: [
          `$(${a}x^{${m}})^{${n}} = ${a}^{${n}}x^{${m * n}}$ (power of a power: multiply indices).`,
          `Multiply by $x^{${k}}$: add indices, $${m * n} + (${k}) = ${m * n + k}$.`,
          withX ? `Divide by $${b}x$: subtract 1 from the index and divide the coefficient by ${b}.` : `Divide the coefficient by ${b}.`,
          `Answer: $${coefTex}x^{${pow}}$`,
        ],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.quad.solve',
    skill: 'ma.fn.quad',
    make: (r, d) => {
      if (d <= 2) {
        const p = d === 1 ? 1 : r.int(1, 3)
        const q = d === 1 ? 1 : r.int(1, 3)
        const s = r.int(-7, 7)
        let t = r.int(-7, 7)
        if (p === q && s === t) t = s + 1
        const c = [p * q, -(p * t + q * s), s * t]
        return {
          stem: `Solve $${polyTex(c)} = 0$.`,
          fields: [set([`${s}/${p}`, `${t}/${q}`].filter((v, i, arr) => arr.indexOf(v) === i), `x = ${tf(s, p)},\\ ${tf(t, q)}`, { placeholder: 'e.g. 2, -3/2' })],
          solution: [`Factorise: $(${lin(p, -s)})(${lin(q, -t)}) = 0$`, `So $x = ${tf(s, p)}$ or $x = ${tf(t, q)}$.`],
          hints: [`Look for two numbers that multiply to ${p * q * s * t} and add to ${-(p * t + q * s)}.`],
          marks: d === 1 ? 1 : 2,
        }
      }
      const a = d === 3 ? 1 : r.int(2, 3)
      let b = r.int(-6, 6)
      let c = r.int(-6, 6)
      let D = b * b - 4 * a * c
      while (D <= 0 || Number.isInteger(Math.sqrt(D))) {
        b = r.int(-6, 6)
        c = r.int(-6, 6)
        D = b * b - 4 * a * c
      }
      const [o, i] = simplifySurd(D)
      const sq = `${o === 1 ? '' : o}\\sqrt{${i}}`
      return {
        stem: `Solve $${polyTex([a, b, c])} = 0$, giving your answers in exact form.`,
        fields: [set([`(${-b} + sqrt(${D}))/${2 * a}`, `(${-b} - sqrt(${D}))/${2 * a}`], `x = \\frac{${-b} \\pm ${sq}}{${2 * a}}`)],
        solution: [
          `Use the quadratic formula with $a = ${a},\\ b = ${b},\\ c = ${c}$.`,
          `$\\Delta = b^2 - 4ac = ${b * b} - ${4 * a * c} = ${D}$`,
          `$$x = \\frac{${-b} \\pm \\sqrt{${D}}}{${2 * a}}${o > 1 ? ` = \\frac{${-b} \\pm ${sq}}{${2 * a}}` : ''}$$`,
        ],
        hints: ['It does not factorise nicely. Use the quadratic formula.'],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.quad.disc',
    skill: 'ma.fn.disc',
    make: (r, d) => {
      if (d <= 2) {
        const m = r.int(1, 6)
        return {
          stem: `Find the values of $k$ for which $x^2 + kx + ${m * m} = 0$ has equal roots.`,
          fields: [set([2 * m, -2 * m], `k = \\pm ${2 * m}`)],
          solution: ['Equal roots means $\\Delta = 0$.', `$k^2 - 4(1)(${m * m}) = 0 \\Rightarrow k^2 = ${4 * m * m}$`, `$k = \\pm ${2 * m}$`],
          hints: ['Equal roots ⇔ discriminant = 0.'],
          marks: 2,
        }
      }
      if (d === 3) {
        const b = 2 * r.int(1, 5)
        return {
          stem: `Find the values of $k$ for which $kx^2 + ${b}x + k = 0$ has exactly one real root.`,
          fields: [set([b / 2, -b / 2], `k = \\pm ${b / 2}`)],
          solution: [`$\\Delta = ${b}^2 - 4k^2 = 0$`, `$k^2 = ${(b * b) / 4}$, so $k = \\pm ${b / 2}$ (and $k \\neq 0$, which is satisfied).`],
          marks: 2,
        }
      }
      const s = r.int(2, 4)
      const c = s * s - 1
      return {
        stem: `Find the values of $k$ for which $x^2 + kx + (k + ${c}) = 0$ has equal roots.`,
        fields: [set([2 + 2 * s, 2 - 2 * s], `k = ${2 + 2 * s},\\ ${2 - 2 * s}`)],
        solution: [
          `$\\Delta = k^2 - 4(k + ${c}) = k^2 - 4k - ${4 * c} = 0$`,
          `$(k - ${2 + 2 * s})(k ${sgn(2 * s - 2)}) = 0$`,
          `$k = ${2 + 2 * s}$ or $k = ${2 - 2 * s}$`,
        ],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.lines.perp',
    skill: 'ma.fn.lines',
    make: (r, d) => {
      const x1 = r.int(-4, 4)
      const y1 = r.int(-4, 4)
      if (d === 1) {
        const m = r.nz(-4, 4)
        const c = r.int(-5, 5)
        return {
          stem: `Find the equation of the line through $(${x1}, ${y1})$ parallel to $y = ${lin(m, c)}$. Give it in the form $y = mx + b$.`,
          fields: [expr(`${m}*(x - (${x1})) + (${y1})`, `y = ${lin(m, y1 - m * x1)}`, { placeholder: 'y = ...' })],
          solution: [`Parallel lines have equal gradients: $m = ${m}$.`, `$y - (${y1}) = ${m}(x - (${x1}))$`, `$y = ${lin(m, y1 - m * x1)}$`],
          marks: 2,
        }
      }
      const A = r.nz(-5, 5)
      const B = r.nz(-5, 5)
      const C = r.int(-6, 6)
      // line Ax + By + C = 0 has gradient -A/B; perpendicular gradient B/A
      const m = new Q(B, A)
      const c0 = new Q(y1).sub(m.mul(x1))
      return {
        stem: `Find the equation of the line through $(${x1}, ${y1})$ perpendicular to $${polyTex([A, 0]).replace('x', 'x')} ${sgn(B, `${Math.abs(B) === 1 ? '' : Math.abs(B)}y`)} ${C === 0 ? '' : sgn(C)} = 0$. Give it in the form $y = mx + b$.`,
        fields: [expr(`${m.str}*(x - (${x1})) + (${y1})`, `y = ${m.tex === '1' ? '' : m.tex === '-1' ? '-' : m.tex}x ${c0.n === 0 ? '' : c0.val < 0 ? `- ${new Q(-c0.n, c0.d).tex}` : `+ ${c0.tex}`}`, { placeholder: 'y = ...' })],
        solution: [
          `Gradient of the given line: $m_1 = -\\frac{A}{B} = ${new Q(-A, B).tex}$.`,
          `Perpendicular: $m_1 m_2 = -1 \\Rightarrow m_2 = ${m.tex}$.`,
          `$y - (${y1}) = ${m.tex}(x - (${x1}))$, so $y = ${m.tex}x ${c0.val < 0 ? `- ${new Q(-c0.n, c0.d).tex}` : `+ ${c0.tex}`}$`,
        ],
        hints: ['Rearrange the given line into gradient form first.', 'Perpendicular gradients multiply to −1.'],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.domain',
    skill: 'ma.fn.domain',
    make: (r, d) => {
      const a = r.int(1, 9)
      const t = d <= 2 ? r.int(0, 1) : r.int(0, 3)
      if (t === 0)
        return {
          stem: `What is the natural domain of $f(x) = \\sqrt{${a} - x}$?`,
          fields: [mcq(r, [`$x \\le ${a}$`, `$x \\ge ${a}$`, `$x < ${a}$`, `$x \\ge -${a}$`])],
          solution: [`Need $${a} - x \\ge 0$, so $x \\le ${a}$.`],
          marks: 1,
        }
      if (t === 1)
        return {
          stem: `What is the natural domain of $f(x) = \\dfrac{1}{\\sqrt{x + ${a}}}$?`,
          fields: [mcq(r, [`$x > -${a}$`, `$x \\ge -${a}$`, `$x > ${a}$`, `$x \\neq -${a}$`])],
          solution: [`Need $x + ${a} > 0$ (strictly, since it is in the denominator), so $x > -${a}$.`],
          marks: 1,
        }
      if (t === 2)
        return {
          stem: `What is the natural domain of $f(x) = \\dfrac{3}{x^2 - ${a * a}}$?`,
          fields: [mcq(r, [`all real $x$ except $x = \\pm ${a}$`, `$x \\neq ${a}$`, `$-${a} < x < ${a}$`, `$x > ${a}$`])],
          solution: [`The denominator is zero when $x^2 = ${a * a}$, i.e. $x = \\pm ${a}$.`],
          marks: 1,
        }
      return {
        stem: `What is the range of $f(x) = ${a} - \\sqrt{9 - x^2}$?`,
        fields: [mcq(r, [`$${a - 3} \\le y \\le ${a}$`, `$${a} \\le y \\le ${a + 3}$`, `$-3 \\le y \\le 3$`, `$y \\le ${a}$`])],
        solution: [`$\\sqrt{9 - x^2}$ takes values from $0$ to $3$.`, `So $f(x)$ goes from $${a} - 3 = ${a - 3}$ up to $${a}$.`],
        marks: 1,
      }
    },
  },
  {
    id: 'ma.comp',
    skill: 'ma.fn.comp',
    make: (r, d) => {
      const a = r.nz(-4, 4)
      const b = r.int(-5, 5)
      const c = r.int(-5, 5)
      const fg = r.chance(0.5)
      if (d >= 3) {
        // even/odd classification
        const kind = r.int(0, 2)
        const n = r.int(1, 4)
        const fx = kind === 0 ? `x^{${2 * n}} - ${r.int(1, 9)}x^2` : kind === 1 ? `x^{${2 * n + 1}} + ${r.int(1, 9)}x` : `x^{${2 * n}} + x`
        return {
          stem: `Is $f(x) = ${fx}$ even, odd, or neither?`,
          fields: [mcq(r, [['Even', 'Odd', 'Neither'][kind], ['Odd', 'Neither', 'Even'][kind], ['Neither', 'Even', 'Odd'][kind]])],
          solution: [`Find $f(-x)$ and compare with $f(x)$ and $-f(x)$.`, kind === 0 ? 'Only even powers: $f(-x) = f(x)$, so $f$ is even.' : kind === 1 ? 'Only odd powers: $f(-x) = -f(x)$, so $f$ is odd.' : 'Mixed even and odd powers: $f(-x)$ equals neither $f(x)$ nor $-f(x)$, so neither.'],
          marks: 1,
        }
      }
      const f = `${lin(a, b)}`
      const g = `x^2 ${c === 0 ? '' : sgn(c)}`
      const ans = fg ? `${a}*(x^2 + (${c})) + (${b})` : `(${a}*x + (${b}))^2 + (${c})`
      return {
        stem: `Given $f(x) = ${f}$ and $g(x) = ${g}$, find $${fg ? 'f(g(x))' : 'g(f(x))'}$.`,
        fields: [expr(ans, fg ? `${polyTex([a, 0, a * c + b])}` : `(${f})^2 ${c === 0 ? '' : sgn(c)}`)],
        solution: fg
          ? [`Substitute $g(x)$ into $f$: $f(g(x)) = ${a}(x^2 ${c === 0 ? '' : sgn(c)}) ${sgn(b)}$`, `$= ${polyTex([a, 0, a * c + b])}$`]
          : [`Substitute $f(x)$ into $g$: $g(f(x)) = (${f})^2 ${c === 0 ? '' : sgn(c)}$`, `$= ${polyTex([a * a, 2 * a * b, b * b + c])}$`],
        marks: 1,
      }
    },
  },
  {
    id: 'ma.sim',
    skill: 'ma.fn.sim',
    make: (r, d) => {
      const r1 = r.int(-4, 3)
      const r2 = r.intNot(-3, 5, [r1])
      const m = r.int(-3, 3)
      const k = r.int(-4, 4)
      const b = m - (r1 + r2)
      const c = k + r1 * r2
      return {
        stem: `Find the $x$-coordinates of the points where $y = ${polyTex([1, b, c])}$ meets the line $y = ${polyTex([m, k]) || '0'}$.`,
        fields: [set([r1, r2], `x = ${r1},\\ ${r2}`)],
        solution: [
          'Set the expressions equal:',
          `$${polyTex([1, b, c])} = ${polyTex([m, k])}$`,
          `$${polyTex([1, b - m, c - k])} = 0$`,
          `$(x ${sgn(-r1)})(x ${sgn(-r2)}) = 0$, so $x = ${r1}$ or $x = ${r2}$.`,
        ],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.abs',
    skill: 'ma.fn.abs',
    make: (r, d) => {
      const a = r.nz(1, 4)
      const b = r.int(-6, 6)
      if (d <= 2) {
        const c = r.int(1, 9)
        return {
          stem: `Solve $|${lin(a, b)}| = ${c}$.`,
          fields: [set([`${c - b}/${a}`, `${-c - b}/${a}`], `x = ${tf(c - b, a)},\\ ${tf(-c - b, a)}`)],
          solution: [`$${lin(a, b)} = ${c}$ or $${lin(a, b)} = -${c}$`, `$x = ${tf(c - b, a)}$ or $x = ${tf(-c - b, a)}$`],
          marks: 2,
        }
      }
      // |ax + b| = mx + k with possible extraneous roots
      for (let guard = 0; guard < 50; guard++) {
        const m = r.nz(-3, 3)
        const k = r.int(-6, 8)
        if (a === m || a === -m) continue
        const x1 = new Q(k - b, a - m)
        const x2 = new Q(-k - b, a + m)
        const ok = (x: Q) => m * x.val + k >= -1e-12
        const sols = [x1, x2].filter(ok)
        if (!sols.length || (x1.val === x2.val)) continue
        const extraneous = [x1, x2].filter((x) => !ok(x))
        return {
          stem: `Solve $|${lin(a, b)}| = ${lin(m, k)}$.`,
          fields: [set(sols.map((s) => s.str), `x = ${sols.map((s) => s.tex).join(',\\ ')}`)],
          solution: [
            `Case 1: $${lin(a, b)} = ${lin(m, k)} \\Rightarrow x = ${x1.tex}$`,
            `Case 2: $-(${lin(a, b)}) = ${lin(m, k)} \\Rightarrow x = ${x2.tex}$`,
            'Check each in the original equation: the right-hand side must be $\\ge 0$.',
            extraneous.length ? `$x = ${extraneous[0].tex}$ makes the RHS negative, so it is rejected.` : 'Both solutions satisfy the original equation.',
          ],
          hints: ['Solve both cases, then check: an absolute value can never equal a negative number.'],
          marks: 3,
        }
      }
      return { stem: `Solve $|x - 1| = 3$.`, fields: [set([4, -2], 'x = 4, -2')], solution: ['$x - 1 = \\pm 3$'], marks: 2 }
    },
  },
  {
    id: 'ma.circle',
    skill: 'ma.fn.circ',
    make: (r, d) => {
      const h = r.int(-5, 5)
      const k = r.int(-5, 5)
      const r2 = d <= 2 ? r.int(1, 6) ** 2 : r.int(2, 30)
      const F = h * h + k * k - r2
      const rt = Number.isInteger(Math.sqrt(r2)) ? `${Math.sqrt(r2)}` : surdTex(r2)
      return {
        stem: `Find the centre $(h, k)$ and radius $r$ of the circle $x^2 + y^2 ${-2 * h === 0 ? '' : sgn(-2 * h, `${Math.abs(2 * h)}x`)} ${-2 * k === 0 ? '' : sgn(-2 * k, `${Math.abs(2 * k)}y`)} ${F === 0 ? '' : sgn(F)} = 0$.`,
        fields: [num(h, `${h}`, { label: 'h =' }), num(k, `${k}`, { label: 'k =' }), num(`sqrt(${r2})`, rt, { label: 'r =' })],
        solution: [
          'Complete the square in $x$ and in $y$:',
          `$(x ${sgn(-h)})^2 + (y ${sgn(-k)})^2 = ${-F} + ${h * h} + ${k * k} = ${r2}$`,
          `Centre $(${h}, ${k})$, radius $${rt}$.`,
        ],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.var',
    skill: 'ma.fn.var',
    make: (r, d) => {
      const inverse = d >= 2 ? r.chance(0.6) : false
      const n = d >= 3 ? r.int(2, 3) : r.int(1, 2)
      const x0 = r.int(2, 5)
      const kk = r.int(1, 6)
      const y0 = inverse ? new Q(kk, x0 ** n) : new Q(kk * x0 ** n)
      const x1 = r.intNot(2, 6, [x0])
      const y1 = inverse ? new Q(kk, x1 ** n) : new Q(kk * x1 ** n)
      const rel = inverse ? `inversely as ${n === 1 ? '$x$' : `$x^${n}$`}` : `directly as ${n === 1 ? '$x$' : `$x^${n}$`}`
      return {
        stem: `$y$ varies ${rel}. When $x = ${x0}$, $y = ${y0.tex}$. Find $y$ when $x = ${x1}$.`,
        fields: [num(y1.str, y1.tex)],
        solution: [
          inverse ? `$y = \\dfrac{k}{x^{${n}}}$` : `$y = kx^{${n}}$`,
          `Substitute $x = ${x0}$: $k = ${kk}$.`,
          `When $x = ${x1}$: $y = ${y1.tex}$.`,
        ],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Trigonometry
  {
    id: 'ma.trig.exact',
    skill: 'ma.trig.exact',
    make: (r, d) => {
      const fns = d >= 4 ? (['\\sec', '\\csc', '\\cot'] as const) : (['\\sin', '\\cos', '\\tan'] as const)
      const fn = r.pick(fns)
      const pool = d === 1 ? EXACT_ANGLES.slice(0, 3) : EXACT_ANGLES
      let ang = r.pick(pool)
      const base: Record<string, (x: number) => number> = {
        '\\sin': Math.sin,
        '\\cos': Math.cos,
        '\\tan': Math.tan,
        '\\sec': (x) => 1 / Math.cos(x),
        '\\csc': (x) => 1 / Math.sin(x),
        '\\cot': (x) => Math.cos(x) / Math.sin(x),
      }
      let v = base[fn](ang.val)
      while (!Number.isFinite(v) || Math.abs(v) > 1e6) {
        ang = r.pick(pool)
        v = base[fn](ang.val)
      }
      const deg = Math.round((ang.val * 180) / Math.PI)
      const angTex = d === 1 ? `${deg}^\\circ` : ang.tex
      return {
        stem: `Find the exact value of $${fn}\\left(${angTex}\\right)$.`,
        fields: [num(`${v}`, exactTex(v))],
        solution: [
          d === 1 ? `Use the exact-value triangles.` : `The related acute angle is ${deg % 90 === 0 ? 'a boundary angle' : `$${[30, 45, 60].find((a) => [deg % 180, 180 - (deg % 180)].includes(a)) ?? ''}^\\circ$`}; use ASTC for the sign (angle is in quadrant ${Math.floor(deg / 90) + 1}).`,
          `$${fn}\\left(${angTex}\\right) = ${exactTex(v)}$`,
        ],
        hints: ['Find the related acute angle, then use ASTC to decide the sign.'],
        marks: 1,
      }
    },
  },
  {
    id: 'ma.trig.cosrule',
    skill: 'ma.trig.rules',
    make: (r, d) => {
      if (d <= 2) {
        const b = r.int(4, 15)
        const c = r.int(4, 15)
        const A = r.int(25, 140)
        const a = Math.sqrt(b * b + c * c - 2 * b * c * Math.cos((A * Math.PI) / 180))
        return {
          stem: `In $\\triangle ABC$, $b = ${b}$ cm, $c = ${c}$ cm and $A = ${A}^\\circ$. Find $a$ correct to one decimal place.`,
          fields: [num(round(a, 1), `${round(a, 1)}\\text{ cm}`, { tol: 0.051 })],
          solution: [`$a^2 = b^2 + c^2 - 2bc\\cos A = ${b * b} + ${c * c} - 2(${b})(${c})\\cos ${A}^\\circ$`, `$a^2 \\approx ${round(a * a, 3)}$`, `$a \\approx ${round(a, 1)}$ cm`],
          marks: 2,
        }
      }
      if (d === 3) {
        let a = 0,
          b = 0,
          c = 0
        do {
          a = r.int(3, 14)
          b = r.int(3, 14)
          c = r.int(3, 14)
        } while (a + b <= c || a + c <= b || b + c <= a)
        const C = (Math.acos((a * a + b * b - c * c) / (2 * a * b)) * 180) / Math.PI
        return {
          stem: `A triangle has sides $a = ${a}$, $b = ${b}$ and $c = ${c}$. Find angle $C$ to the nearest degree.`,
          fields: [num(Math.round(C), `${Math.round(C)}^\\circ`, { tol: 0.5 })],
          solution: [`$\\cos C = \\dfrac{a^2 + b^2 - c^2}{2ab} = \\dfrac{${a * a} + ${b * b} - ${c * c}}{${2 * a * b}}$`, `$C \\approx ${round(C, 2)}^\\circ \\approx ${Math.round(C)}^\\circ$`],
          marks: 2,
        }
      }
      // ambiguous case: find both angles B
      for (let g = 0; g < 100; g++) {
        const A = r.int(25, 50)
        const a = r.int(5, 10)
        const b = r.int(a + 1, a + 6)
        const s = (b * Math.sin((A * Math.PI) / 180)) / a
        if (s >= 0.97) continue
        const B1 = (Math.asin(s) * 180) / Math.PI
        const B2 = 180 - B1
        if (A + B2 >= 179) continue
        return {
          stem: `In $\\triangle ABC$, $a = ${a}$, $b = ${b}$ and $A = ${A}^\\circ$. Find all possible values of $B$, to the nearest degree.`,
          fields: [set([Math.round(B1), Math.round(B2)], `B \\approx ${Math.round(B1)}^\\circ \\text{ or } ${Math.round(B2)}^\\circ`, { tol: 0.5 })],
          solution: [
            `$\\dfrac{\\sin B}{${b}} = \\dfrac{\\sin ${A}^\\circ}{${a}} \\Rightarrow \\sin B \\approx ${round(s, 4)}$`,
            `$B \\approx ${round(B1, 1)}^\\circ$ or $B \\approx 180^\\circ - ${round(B1, 1)}^\\circ = ${round(B2, 1)}^\\circ$`,
            `Both are valid since $A + B < 180^\\circ$ in each case (ambiguous case).`,
          ],
          hints: ['Since $b > a$, check whether the obtuse angle also works.'],
          marks: 3,
        }
      }
      return {
        stem: 'In $\\triangle ABC$, $a = 6$, $b = 8$ and $A = 30^\\circ$. Find all possible values of $B$ to the nearest degree.',
        fields: [set([42, 138], '42^\\circ,\\ 138^\\circ', { tol: 0.5 })],
        solution: ['$\\sin B = \\dfrac{8\\sin 30^\\circ}{6} = \\dfrac23$', '$B \\approx 41.8^\\circ$ or $138.2^\\circ$; both valid.'],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.trig.sinerule',
    skill: 'ma.trig.rules',
    make: (r, d) => {
      const A = r.int(30, 80)
      const B = r.int(30, 80)
      const a = r.int(5, 20)
      const b = (a * Math.sin((B * Math.PI) / 180)) / Math.sin((A * Math.PI) / 180)
      return {
        stem: `In $\\triangle ABC$, $A = ${A}^\\circ$, $B = ${B}^\\circ$ and $a = ${a}$ m. Find $b$ correct to one decimal place.`,
        fields: [num(round(b, 1), `${round(b, 1)}`, { tol: 0.051 })],
        solution: [`$\\dfrac{b}{\\sin B} = \\dfrac{a}{\\sin A}$`, `$b = \\dfrac{${a}\\sin ${B}^\\circ}{\\sin ${A}^\\circ} \\approx ${round(b, 1)}$ m`],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.trig.area',
    skill: 'ma.trig.area',
    make: (r, d) => {
      const a = r.int(3, 15)
      const b = r.int(3, 15)
      if (d <= 2) {
        const ang = r.pick([30, 45, 60, 120, 135, 150])
        const area = 0.5 * a * b * Math.sin((ang * Math.PI) / 180)
        const sinT = exactTex(Math.sin((ang * Math.PI) / 180))
        return {
          stem: `Find the exact area of a triangle with sides ${a} cm and ${b} cm and included angle $${ang}^\\circ$.`,
          fields: [num(`${area}`, `\\tfrac12(${a})(${b})(${sinT})`)],
          solution: [`$\\text{Area} = \\tfrac12 ab\\sin C = \\tfrac12(${a})(${b})\\sin ${ang}^\\circ$`, `$\\sin ${ang}^\\circ = ${sinT}$`, `Area $= ${round(area, 4)}$ (exact form above) cm²`],
          marks: 2,
        }
      }
      const ang = r.pick([30, 150])
      const area = 0.25 * a * b
      return {
        stem: `A triangle has sides ${a} cm and ${b} cm and area $${tf(a * b, 4)}$ cm². Find all possible sizes of the included angle $\\theta$ (in degrees).`,
        fields: [set([30, 150], '30^\\circ, 150^\\circ')],
        solution: [`$\\tfrac12(${a})(${b})\\sin\\theta = ${tf(a * b, 4)} \\Rightarrow \\sin\\theta = \\tfrac12$`, '$\\theta = 30^\\circ$ or $150^\\circ$ (sine is positive in quadrants 1 and 2).'],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.trig.rad',
    skill: 'ma.trig.rad',
    make: (r, d) => {
      if (d === 1) {
        const deg = 15 * r.int(1, 23)
        return {
          stem: `Convert $${deg}^\\circ$ to radians, as an exact multiple of $\\pi$.`,
          fields: [num(piStr(deg, 180), piTex(deg, 180))],
          solution: [`Multiply by $\\dfrac{\\pi}{180}$: $${deg} \\times \\dfrac{\\pi}{180} = ${piTex(deg, 180)}$`],
          marks: 1,
        }
      }
      const rad = r.int(2, 12)
      const ang = r.pick(EXACT_ANGLES.slice(0, 6))
      const k = Math.round((ang.val / Math.PI) * 12)
      if (d === 2)
        return {
          stem: `Find the exact length of the arc of a circle of radius ${rad} cm subtended by an angle of $${ang.tex}$ at the centre.`,
          fields: [num(`${rad}*${ang.str}`, piTex(rad * k, 12))],
          solution: [`$l = r\\theta = ${rad} \\times ${ang.tex} = ${piTex(rad * k, 12)}$ cm`],
          marks: 1,
        }
      if (d === 3)
        return {
          stem: `Find the exact area of a sector of radius ${rad} cm with angle $${ang.tex}$.`,
          fields: [num(`0.5*${rad * rad}*${ang.str}`, piTex(rad * rad * k, 24))],
          solution: [`$A = \\tfrac12 r^2\\theta = \\tfrac12(${rad})^2 \\times ${ang.tex} = ${piTex(rad * rad * k, 24)}$ cm²`],
          marks: 1,
        }
      const s = Math.sin(ang.val)
      return {
        stem: `Find the exact area of the minor segment cut off by a chord subtending $${ang.tex}$ at the centre of a circle of radius ${rad} cm.`,
        fields: [num(`0.5*${rad * rad}*(${ang.str} - sin(${ang.str}))`, `\\tfrac12(${rad})^2\\left(${ang.tex} - ${exactTex(s)}\\right)`)],
        solution: [`Segment = sector − triangle $= \\tfrac12 r^2(\\theta - \\sin\\theta)$`, `$= \\tfrac12(${rad * rad})\\left(${ang.tex} - ${exactTex(s)}\\right)$ cm²`],
        marks: 2,
      }
    },
  },
  {
    id: 'ma.trid.ident',
    skill: 'ma.trid.ident',
    make: (r, d) => {
      const T: [string, string, string, string[]][] = [
        ['\\dfrac{1 - \\cos^2 x}{\\sin x}', 'sin(x)', '\\sin x', ['$1 - \\cos^2 x = \\sin^2 x$', '$\\dfrac{\\sin^2 x}{\\sin x} = \\sin x$']],
        ['\\tan x \\cos x', 'sin(x)', '\\sin x', ['$\\tan x = \\dfrac{\\sin x}{\\cos x}$, so the product is $\\sin x$.']],
        ['(1 + \\tan^2 x)\\cos^2 x', '1', '1', ['$1 + \\tan^2 x = \\sec^2 x$', '$\\sec^2 x \\cos^2 x = 1$']],
        ['\\sec^2 x - \\tan^2 x', '1', '1', ['Rearrange $1 + \\tan^2 x = \\sec^2 x$.']],
        ['\\dfrac{\\sin x}{\\csc x} + \\dfrac{\\cos x}{\\sec x}', '1', '1', ['$= \\sin^2 x + \\cos^2 x = 1$']],
        ['\\dfrac{\\cos x}{1 - \\sin x} - \\dfrac{\\cos x}{1 + \\sin x}', '2*tan(x)', '2\\tan x', ['Common denominator $1 - \\sin^2 x = \\cos^2 x$.', 'Numerator: $\\cos x(1 + \\sin x) - \\cos x(1 - \\sin x) = 2\\sin x\\cos x$.', '$\\dfrac{2\\sin x\\cos x}{\\cos^2 x} = 2\\tan x$']],
        ['\\dfrac{1}{1 + \\cos x} + \\dfrac{1}{1 - \\cos x}', '2/sin(x)^2', '2\\csc^2 x', ['Common denominator $1 - \\cos^2 x = \\sin^2 x$.', 'Numerator $= 2$, so the result is $2\\csc^2 x$.']],
        ['\\cot x \\sec x', '1/sin(x)', '\\csc x', ['$\\dfrac{\\cos x}{\\sin x}\\cdot\\dfrac{1}{\\cos x} = \\dfrac{1}{\\sin x}$']],
      ]
      const t = d <= 2 ? r.pick(T.slice(0, 5)) : r.pick(T.slice(4))
      return {
        stem: `Simplify $${t[0]}$.`,
        fields: [expr(t[1], t[2])],
        solution: t[3],
        hints: ['Rewrite everything in terms of $\\sin x$ and $\\cos x$.'],
        marks: d <= 2 ? 1 : 2,
      }
    },
  },
  {
    id: 'ma.trid.eqn',
    skill: 'ma.trid.eqn',
    make: (r, d) => {
      const fns: [string, (x: number) => number][] = [
        ['\\sin', Math.sin],
        ['\\cos', Math.cos],
        ['\\tan', Math.tan],
      ]
      const [ft, f] = r.pick(fns)
      const vals = ft === '\\tan' ? [1, -1, Math.sqrt(3), -Math.sqrt(3), 1 / Math.sqrt(3)] : [0.5, -0.5, Math.SQRT1_2, -Math.SQRT1_2, Math.sqrt(3) / 2, -Math.sqrt(3) / 2]
      const v = r.pick(vals)
      let stem: string
      let h: (x: number) => number
      let den = 12
      let kHi = 24
      const steps: string[] = []
      if (d <= 2) {
        stem = `Solve $${ft} x = ${exactTex(v)}$ for $0 \\le x \\le 2\\pi$.`
        h = (x) => f(x) - v
        steps.push(`Related angle: $${ft}^{-1}\\left(${exactTex(Math.abs(v))}\\right)$; use ASTC to find the quadrants where $${ft} x$ is ${v > 0 ? 'positive' : 'negative'}.`)
      } else if (d === 3) {
        stem = `Solve $${ft} 2x = ${exactTex(v)}$ for $0 \\le x \\le 2\\pi$.`
        h = (x) => f(2 * x) - v
        den = 24
        kHi = 48
        steps.push('Let $u = 2x$, so $0 \\le u \\le 4\\pi$: find all solutions for $u$ over two revolutions, then halve.')
      } else {
        const fsel = r.pick([
          ['2\\sin^2 x - \\sin x - 1 = 0', (x: number) => 2 * Math.sin(x) ** 2 - Math.sin(x) - 1, '$(2\\sin x + 1)(\\sin x - 1) = 0$, so $\\sin x = -\\tfrac12$ or $\\sin x = 1$.'],
          ['2\\cos^2 x + \\cos x = 0', (x: number) => 2 * Math.cos(x) ** 2 + Math.cos(x), '$\\cos x(2\\cos x + 1) = 0$, so $\\cos x = 0$ or $\\cos x = -\\tfrac12$.'],
          ['\\tan^2 x = 3', (x: number) => Math.tan(x) ** 2 - 3, '$\\tan x = \\pm\\sqrt{3}$.'],
          ['2\\sin^2 x = 1 - \\cos x', (x: number) => 2 * Math.sin(x) ** 2 - 1 + Math.cos(x), 'Use $\\sin^2 x = 1 - \\cos^2 x$: $2\\cos^2 x - \\cos x - 1 = 0$, so $(2\\cos x + 1)(\\cos x - 1) = 0$.'],
        ] as [string, (x: number) => number, string][])
        stem = `Solve $${fsel[0]}$ for $0 \\le x \\le 2\\pi$.`
        h = fsel[1]
        steps.push(fsel[2])
      }
      const ks = scanPi(h, den, 0, kHi)
      steps.push(`Solutions: $x = ${ks.map((k) => piTex(k, den)).join(',\\ ')}$`)
      return {
        stem,
        fields: [set(ks.map((k) => piStr(k, den)), ks.map((k) => piTex(k, den)).join(',\\ '), { placeholder: 'e.g. pi/6, 5pi/6' })],
        solution: steps,
        hints: ['Find the related acute angle first.', 'Check every quadrant allowed by the sign.'],
        marks: d <= 2 ? 2 : 3,
      }
    },
  },
  // ───────────────────────── Differentiation
  {
    id: 'ma.diff.fp',
    skill: 'ma.diff.fp',
    make: (r, d) => {
      const a = r.nz(-4, 5)
      const b = r.int(-6, 6)
      const c = r.int(-5, 5)
      return {
        stem: `Using first principles, find $f'(x)$ for $f(x) = ${polyTex([a, b, c])}$.`,
        fields: [expr(`${2 * a}*x + (${b})`, polyTex([2 * a, b]))],
        solution: [
          "$f'(x) = \\displaystyle\\lim_{h\\to 0}\\frac{f(x+h) - f(x)}{h}$",
          `$f(x+h) - f(x) = ${a}(2xh + h^2) ${sgn(b)}h = h(${2 * a}x + ${a}h ${sgn(b)})$`,
          `Divide by $h$ and let $h \\to 0$: $f'(x) = ${polyTex([2 * a, b])}$`,
        ],
        marks: 3,
        meta: { f: polyStr([a, b, c]) },
      }
    },
  },
  {
    id: 'ma.diff.rules',
    skill: 'ma.diff.rules',
    make: (r, d) => {
      const t = d === 1 ? 0 : d === 2 ? r.int(1, 2) : d === 3 ? r.int(2, 4) : r.int(3, 5)
      const a = r.nz(-4, 5)
      const b = r.nz(-6, 6)
      const n = r.int(2, 6)
      if (t === 0) {
        const p = r.int(2, 5)
        const q = r.int(1, 3)
        const c = r.int(1, 6)
        return {
          stem: `Differentiate $y = ${a}x^{${p}} ${sgn(b, `\\dfrac{${Math.abs(b)}}{x^{${q}}}`)} + ${c}\\sqrt{x}$.`,
          fields: [expr(`${a * p}*x^${p - 1} - ${b * q}*x^(${-q - 1}) + ${c}/(2*sqrt(x))`, `${a * p}x^{${p - 1}} ${sgn(-b * q, `${Math.abs(b * q)}x^{${-q - 1}}`)} + \\frac{${c}}{2\\sqrt{x}}`)],
          solution: [`Rewrite: $y = ${a}x^{${p}} ${sgn(b)}x^{${-q}} + ${c}x^{1/2}$`, 'Apply the power rule to each term.'],
          marks: 2,
          meta: { f: `${a}*x^${p} + ${b}/x^${q} + ${c}*sqrt(x)` },
        }
      }
      if (t === 1)
        return {
          stem: `Differentiate $y = (${lin(a, b)})^{${n}}$.`,
          fields: [expr(`${n * a}*(${a}*x + (${b}))^${n - 1}`, `${n * a}(${lin(a, b)})^{${n - 1}}`)],
          solution: ['Chain rule: $\\dfrac{d}{dx}[u^n] = nu^{n-1}u\'$.', `$y' = ${n}(${lin(a, b)})^{${n - 1}} \\times ${a}$`],
          marks: 1,
          meta: { f: `(${a}*x + (${b}))^${n}` },
        }
      if (t === 2) {
        const m = r.int(1, 3)
        return {
          stem: `Differentiate $y = x^{${m}}(${lin(a, b)})^{${n}}$.`,
          fields: [expr(`${m}*x^${m - 1}*(${a}*x+(${b}))^${n} + ${n * a}*x^${m}*(${a}*x+(${b}))^${n - 1}`, `${m === 1 ? '' : m}x^{${m - 1}}(${lin(a, b)})^{${n}} + ${n * a}x^{${m}}(${lin(a, b)})^{${n - 1}}`)],
          solution: ["Product rule: $(uv)' = u'v + uv'$.", `$u = x^{${m}},\\ u' = ${m}x^{${m - 1}}$; $v = (${lin(a, b)})^{${n}},\\ v' = ${n * a}(${lin(a, b)})^{${n - 1}}$`],
          marks: 2,
          meta: { f: `x^${m}*(${a}*x+(${b}))^${n}` },
        }
      }
      if (t === 3) {
        const c = r.nz(-4, 4)
        let e = r.int(-5, 5)
        if (a * e - b * c === 0) e += 1
        return {
          stem: `Differentiate $y = \\dfrac{${lin(a, b)}}{${lin(c, e)}}$.`,
          fields: [expr(`(${a * e - b * c})/(${c}*x+(${e}))^2`, `\\frac{${a * e - b * c}}{(${lin(c, e)})^2}`)],
          solution: ["Quotient rule: $\\left(\\dfrac{u}{v}\\right)' = \\dfrac{u'v - uv'}{v^2}$.", `Numerator: $${a}(${lin(c, e)}) - ${c}(${lin(a, b)}) = ${a * e - b * c}$`],
          marks: 2,
          meta: { f: `(${a}*x+(${b}))/(${c}*x+(${e}))` },
        }
      }
      if (t === 4) {
        const k = r.int(1, 9)
        const A = Math.abs(a)
        return {
          stem: `Differentiate $y = \\sqrt{${A}x^2 + ${k}}$.`,
          fields: [expr(`${A}*x/sqrt(${A}*x^2+${k})`, `\\frac{${A === 1 ? '' : A}x}{\\sqrt{${A === 1 ? '' : A}x^2 + ${k}}}`)],
          solution: ['Write as $(u)^{1/2}$ and use the chain rule.', `$y' = \\tfrac12(${A}x^2 + ${k})^{-1/2}\\cdot ${2 * A}x$`],
          marks: 2,
          meta: { f: `sqrt(${A}*x^2+${k})` },
        }
      }
      const m = r.int(2, 3)
      return {
        stem: `Differentiate $y = \\dfrac{x^{${m}}}{(${lin(1, Math.abs(b))})^{2}}$.`,
        fields: [expr(`(${m}*x^${m - 1}*(x+${Math.abs(b)}) - 2*x^${m})/(x+${Math.abs(b)})^3`, `\\frac{x^{${m - 1}}(${m - 2 === 0 ? '' : m - 2}x + ${m * Math.abs(b)})}{(x + ${Math.abs(b)})^3}`)],
        solution: ['Quotient rule with $v = (x + c)^2$, $v\' = 2(x + c)$.', 'Cancel a common factor of $(x + c)$ before simplifying.'],
        marks: 3,
        meta: { f: `x^${m}/(x+${Math.abs(b)})^2` },
      }
    },
  },
  {
    id: 'ma.diff.tangent',
    skill: 'ma.diff.tan',
    make: (r, d) => {
      const c = [r.pick([1, -1, 2]), r.int(-3, 3), r.int(-4, 4), r.int(-5, 5)]
      const poly = d === 1 ? c.slice(1) : c
      const x0 = r.int(-2, 2)
      const y0 = evalPoly(poly, x0)
      const m = evalPoly(derivCoeffs(poly), x0)
      const normal = d >= 3 && m !== 0
      const grad = normal ? new Q(-1, m) : new Q(m)
      const b = new Q(y0).sub(grad.mul(x0))
      return {
        stem: `Find the equation of the ${normal ? 'normal' : 'tangent'} to $y = ${polyTex(poly)}$ at the point where $x = ${x0}$.`,
        fields: [expr(`${grad.str}*x + ${b.str}`, `y = ${grad.tex}x ${b.val < 0 ? `- ${new Q(-b.n, b.d).tex}` : `+ ${b.tex}`}`, { placeholder: 'y = ...' })],
        solution: [
          `$y' = ${polyTex(derivCoeffs(poly))}$; at $x = ${x0}$: $y' = ${m}$, and $y = ${y0}$.`,
          normal ? `Normal gradient $= -\\dfrac{1}{${m}} = ${grad.tex}$.` : `Tangent gradient $= ${m}$.`,
          `$y - (${y0}) = ${grad.tex}(x - (${x0}))$`,
        ],
        marks: d >= 3 ? 3 : 2,
      }
    },
  },
  {
    id: 'ma.diff.rate',
    skill: 'ma.diff.rate',
    make: (r, d) => {
      const a = r.int(1, 4)
      const b = r.int(-8, 8)
      const c = r.int(0, 10)
      const t1 = r.int(1, 3)
      const t2 = t1 + r.int(1, 3)
      const x = (t: number) => a * t * t + b * t + c
      if (d === 1)
        return {
          stem: `The displacement of a particle is $x = ${polyTex([a, b, c], 't')}$ metres after $t$ seconds. Find the average velocity between $t = ${t1}$ and $t = ${t2}$.`,
          fields: [num((x(t2) - x(t1)) / (t2 - t1), `${(x(t2) - x(t1)) / (t2 - t1)}\\text{ m/s}`)],
          solution: [`Average velocity $= \\dfrac{x(${t2}) - x(${t1})}{${t2} - ${t1}} = \\dfrac{${x(t2)} - ${x(t1)}}{${t2 - t1}}$`],
          marks: 1,
        }
      return {
        stem: `The displacement of a particle is $x = ${polyTex([a, b, c], 't')}$ metres after $t$ seconds. Find its velocity when $t = ${t2}$.`,
        fields: [num(2 * a * t2 + b, `${2 * a * t2 + b}\\text{ m/s}`)],
        solution: [`$v = \\dfrac{dx}{dt} = ${polyTex([2 * a, b], 't')}$`, `At $t = ${t2}$: $v = ${2 * a * t2 + b}$ m/s`],
        marks: 1,
      }
    },
  },
  // ───────────────────────── Exponentials and logs
  {
    id: 'ma.exp.laws',
    skill: 'ma.exp.laws',
    make: (r, d) => {
      if (d === 1) {
        const b = r.pick([2, 3, 5, 10])
        const k = r.int(-3, 4)
        const arg = k >= 0 ? `${b ** k}` : `\\frac{1}{${b ** -k}}`
        return {
          stem: `Evaluate $\\log_{${b}} ${arg}$.`,
          fields: [num(k, `${k}`)],
          solution: [`$${arg} = ${b}^{${k}}$, so $\\log_{${b}} ${arg} = ${k}$.`],
          marks: 1,
        }
      }
      if (d === 2 || d === 3) {
        const i = r.int(1, 3)
        const j = r.int(0, 2)
        const k = d === 3 ? r.int(0, 1) : 0
        const N = 2 ** i * 3 ** j
        const val = k ? `\\frac{${N}}{${5}}` : `${N}`
        return {
          stem: `Given $\\log_a 2 = p$, $\\log_a 3 = q${d === 3 ? '$ and $\\log_a 5 = s' : ''}$, express $\\log_a ${val}$ in terms of $p$, $q$${d === 3 ? ' and $s$' : ''}.`,
          fields: [expr(`${i}*p + ${j}*q - ${k}*s`, `${i === 1 ? '' : i}p ${j ? `+ ${j === 1 ? '' : j}q` : ''} ${k ? '- s' : ''}`, { vars: ['p', 'q', 's'] })],
          solution: [`$${val} = ${k ? '\\dfrac{' : ''}2^{${i}} \\times 3^{${j}}${k ? '}{5}' : ''}$`, 'Use $\\log(xy) = \\log x + \\log y$, $\\log(x/y) = \\log x - \\log y$ and $\\log x^n = n\\log x$.'],
          marks: 2,
        }
      }
      const b = r.pick([3, 5, 7])
      const n = r.int(11, 60)
      const v = Math.log(n) / Math.log(b)
      return {
        stem: `Use the change of base rule to evaluate $\\log_{${b}} ${n}$ correct to 3 decimal places.`,
        fields: [num(round(v, 3), `${round(v, 3)}`, { tol: 0.0006 })],
        solution: [`$\\log_{${b}} ${n} = \\dfrac{\\ln ${n}}{\\ln ${b}} \\approx ${round(v, 3)}$`],
        marks: 1,
      }
    },
  },
  {
    id: 'ma.exp.solve',
    skill: 'ma.exp.solve',
    make: (r, d) => {
      if (d === 1) {
        const b = r.pick([2, 3, 5])
        const k = r.int(2, 5)
        const c = r.int(-2, 2)
        return {
          stem: `Solve $${b}^{x ${sgn(c)}} = ${b ** k}$.`,
          fields: [num(k - c, `${k - c}`)],
          solution: [`$${b ** k} = ${b}^{${k}}$, so $x ${sgn(c)} = ${k}$ and $x = ${k - c}$.`],
          marks: 1,
        }
      }
      if (d === 2) {
        const b = r.pick([2, 3, 5, 7])
        const n = r.intNot(3, 30, [b, b * b, b ** 3])
        return {
          stem: `Solve $${b}^x = ${n}$, giving your answer correct to 3 decimal places.`,
          fields: [num(round(Math.log(n) / Math.log(b), 3), `\\frac{\\ln ${n}}{\\ln ${b}} \\approx ${round(Math.log(n) / Math.log(b), 3)}`, { tol: 0.0006 })],
          solution: [`Take logs: $x\\ln ${b} = \\ln ${n}$`, `$x = \\dfrac{\\ln ${n}}{\\ln ${b}} \\approx ${round(Math.log(n) / Math.log(b), 3)}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        const a = r.int(2, 6)
        const b = r.pick([r.intNot(1, 7, [a]), -r.int(1, 4)])
        const sols = [a, b].filter((x) => x > 0)
        return {
          stem: `Solve $e^{2x} ${sgn(-(a + b), `${Math.abs(a + b)}e^x`)} ${sgn(a * b)} = 0$. Give exact answers.`,
          fields: [set(sols.map((s) => `log(${s})`), sols.map((s) => (s === 1 ? '0' : `\\ln ${s}`)).join(',\\ '))],
          solution: [
            'Let $u = e^x$: ' + `$u^2 ${sgn(-(a + b))}u ${sgn(a * b)} = 0$`,
            `$(u - ${a})(u ${sgn(-b)}) = 0$, so $u = ${a}$ or $u = ${b}$.`,
            b < 0 ? `$e^x = ${b}$ has no solution since $e^x > 0$.` : `$e^x = ${b} \\Rightarrow x = \\ln ${b}$.`,
            `$e^x = ${a} \\Rightarrow x = \\ln ${a}$`,
          ],
          marks: 3,
        }
      }
      const opts: [number, number, number][] = [
        [4, 2, 3],
        [8, 6, 4],
        [8, 4, 5],
        [4, 3, 2],
        [6, 4, 3],
      ]
      const [x, k, n] = r.pick(opts)
      return {
        stem: `Solve $\\log_2 x + \\log_2(x - ${k}) = ${n}$.`,
        fields: [set([x], `x = ${x}`)],
        solution: [
          `$\\log_2[x(x - ${k})] = ${n} \\Rightarrow x^2 - ${k}x - ${2 ** n} = 0$`,
          `$(x - ${x})(x + ${2 ** n / x}) = 0$`,
          `$x = -${2 ** n / x}$ is rejected (log of a negative), so $x = ${x}$.`,
        ],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.exp.diff',
    skill: 'ma.exp.diff',
    make: (r, d) => {
      const a = r.nz(-4, 5)
      const b = r.int(-5, 5)
      const T: [string, string, string, string][] = [
        [`e^{${lin(a, b)}}`, `${a}*exp(${a}*x+(${b}))`, `${a}e^{${lin(a, b)}}`, `exp(${a}*x+(${b}))`],
        [`\\ln(${lin(Math.abs(a), Math.abs(b) + 1)})`, `${Math.abs(a)}/(${Math.abs(a)}*x+${Math.abs(b) + 1})`, `\\frac{${Math.abs(a)}}{${lin(Math.abs(a), Math.abs(b) + 1)}}`, `log(${Math.abs(a)}*x+${Math.abs(b) + 1})`],
        [`xe^{${a}x}`, `exp(${a}*x)*(1 + ${a}*x)`, `e^{${a}x}(1 + ${a}x)`, `x*exp(${a}*x)`],
        [`\\ln(x^2 + ${Math.abs(b) + 1})`, `2*x/(x^2+${Math.abs(b) + 1})`, `\\frac{2x}{x^2 + ${Math.abs(b) + 1}}`, `log(x^2+${Math.abs(b) + 1})`],
        [`${Math.abs(a) + 1}^x`, `log(${Math.abs(a) + 1})*${Math.abs(a) + 1}^x`, `(\\ln ${Math.abs(a) + 1})${Math.abs(a) + 1}^x`, `${Math.abs(a) + 1}^x`],
        [`\\dfrac{e^x}{x}`, `exp(x)*(x-1)/x^2`, `\\frac{e^x(x - 1)}{x^2}`, `exp(x)/x`],
        [`x^2\\ln x`, `2*x*log(x) + x`, `2x\\ln x + x`, `x^2*log(x)`],
      ]
      const t = d === 1 ? T[r.int(0, 1)] : d === 2 ? T[r.int(1, 4)] : r.pick(T.slice(2))
      return {
        stem: `Differentiate $y = ${t[0]}$.`,
        fields: [expr(t[1], t[2])],
        solution: ["$\\dfrac{d}{dx}e^{f(x)} = f'(x)e^{f(x)}$, $\\dfrac{d}{dx}\\ln f(x) = \\dfrac{f'(x)}{f(x)}$, $\\dfrac{d}{dx}a^x = (\\ln a)a^x$", `$y' = ${t[2]}$`],
        marks: d >= 3 ? 2 : 1,
        meta: { f: t[3] },
      }
    },
  },
  // ───────────────────────── Graph transformations
  {
    id: 'ma.tf',
    skill: 'ma.tf.trans',
    make: (r, d) => {
      const bases: [string, string][] = [
        ['x^2', 'x^2'],
        ['x^3', 'x^3'],
        ['\\sqrt{x}', 'sqrt(x)'],
        ['\\frac{1}{x}', '1/x'],
        ['|x|', 'abs(x)'],
        ['e^x', 'e^(x)'],
      ]
      const [btex, bstr] = r.pick(bases)
      let E = bstr
      const steps: string[] = []
      const ops: string[] = []
      const nOps = d === 1 ? 1 : d === 2 ? 2 : 3
      const pool = r.shuffle(['vd', 'vt', 'ht', 'hd', 'rx', 'ry'])
      const used = d <= 2 ? pool.filter((o) => o !== 'hd').slice(0, nOps) : pool.slice(0, nOps)
      for (const op of used) {
        if (op === 'vd') {
          const k = r.int(2, 4)
          E = `${k}*(${E})`
          ops.push(`dilated vertically by a factor of ${k}`)
        } else if (op === 'vt') {
          const c = r.nz(-5, 5)
          E = `(${E}) + (${c})`
          ops.push(`translated ${c > 0 ? 'up' : 'down'} by ${Math.abs(c)}`)
        } else if (op === 'ht') {
          const h = r.nz(-4, 4)
          E = E.replace(/x/g, `(x - (${h}))`)
          ops.push(`translated ${h > 0 ? 'right' : 'left'} by ${Math.abs(h)}`)
        } else if (op === 'hd') {
          const s = r.pick([2, 3, 0.5])
          E = E.replace(/x/g, `(x/${s})`)
          ops.push(`dilated horizontally by a factor of ${s === 0.5 ? '$\\frac12$' : s}`)
        } else if (op === 'rx') {
          E = `-(${E})`
          ops.push('reflected in the $x$-axis')
        } else {
          E = E.replace(/x/g, '(-x)')
          ops.push('reflected in the $y$-axis')
        }
      }
      steps.push('Apply each transformation in order:')
      steps.push('• Vertical changes act on the output: $y \\to ky$, $y \\to y + c$, $y \\to -y$.')
      steps.push('• Horizontal changes act on $x$ inside: right $h$ means replace $x$ by $(x - h)$; horizontal dilation by factor $s$ means replace $x$ by $x/s$.')
      return {
        stem: `The graph of $y = ${btex}$ is ${ops.join(', then ')}. Find the equation of the new graph.`,
        fields: [expr(E, '', { placeholder: 'y = ...' })],
        solution: steps,
        marks: nOps,
      }
    },
  },
  // ───────────────────────── Probability
  {
    id: 'ma.prob.union',
    skill: 'ma.prob.rules',
    make: (r, d) => {
      if (d >= 3) {
        const N = r.int(25, 40)
        const a = r.int(8, 18)
        const b = r.int(8, 18)
        const both = r.int(2, Math.min(a, b) - 1)
        const neither = N - (a + b - both)
        if (neither < 0) return MA_GENS.find((g) => g.id === 'ma.prob.union')!.make(r, 2)
        return {
          stem: `In a class of ${N} students, ${a} study Chemistry, ${b} study Physics and ${both} study both. A student is chosen at random. Find the probability that they study neither subject.`,
          fields: [num(`${neither}/${N}`, tf(neither, N))],
          solution: [`$n(C \\cup P) = ${a} + ${b} - ${both} = ${a + b - both}$`, `Neither: $${N} - ${a + b - both} = ${neither}$`, `$P = ${tf(neither, N)}$`],
          marks: 2,
        }
      }
      const pa = r.int(3, 7) / 10
      const pb = r.int(2, 6) / 10
      const pab = r.int(1, Math.round(Math.min(pa, pb) * 10) - 1) / 10
      const ask = d === 1 ? 'union' : 'neither'
      const u = round(pa + pb - pab, 2)
      return {
        stem: `$P(A) = ${pa}$, $P(B) = ${pb}$ and $P(A \\cap B) = ${pab}$. Find ${ask === 'union' ? '$P(A \\cup B)$' : '$P(\\overline{A \\cup B})$'}.`,
        fields: [num(ask === 'union' ? u : round(1 - u, 2), `${ask === 'union' ? u : round(1 - u, 2)}`)],
        solution: [`$P(A \\cup B) = P(A) + P(B) - P(A \\cap B) = ${u}$`, ask === 'neither' ? `Complement: $1 - ${u} = ${round(1 - u, 2)}$` : ''].filter(Boolean),
        marks: 1,
      }
    },
  },
  {
    id: 'ma.prob.cond',
    skill: 'ma.prob.cond',
    make: (r, d) => {
      if (d <= 2) {
        const a = r.int(5, 20),
          b = r.int(5, 20),
          c = r.int(5, 20),
          e = r.int(5, 20)
        return {
          stem: `A survey recorded whether people exercise regularly (E) and sleep at least 8 hours (S):\n\n| | S | not S |\n|---|---|---|\n| E | ${a} | ${b} |\n| not E | ${c} | ${e} |\n\nFind $P(S \\mid E)$.`,
          fields: [num(`${a}/${a + b}`, tf(a, a + b))],
          solution: ['Restrict the sample space to the row E.', `$P(S \\mid E) = \\dfrac{${a}}{${a} + ${b}} = ${tf(a, a + b)}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        const pa = r.int(2, 8) / 10
        const pb = r.int(2, 8) / 10
        return {
          stem: `$A$ and $B$ are independent events with $P(A) = ${pa}$ and $P(B) = ${pb}$. Find $P(A \\cup B)$.`,
          fields: [num(round(pa + pb - pa * pb, 4), `${round(pa + pb - pa * pb, 4)}`)],
          solution: [`Independent: $P(A \\cap B) = P(A)P(B) = ${round(pa * pb, 4)}$`, `$P(A \\cup B) = ${pa} + ${pb} - ${round(pa * pb, 4)} = ${round(pa + pb - pa * pb, 4)}$`],
          marks: 2,
        }
      }
      const red = r.int(3, 7)
      const blue = r.int(3, 7)
      const n = red + blue
      const same = new Q(red * (red - 1) + blue * (blue - 1), n * (n - 1))
      const rr = new Q(red * (red - 1), n * (n - 1))
      return {
        stem: `A bag holds ${red} red and ${blue} blue marbles. Two are drawn without replacement. Given that both marbles are the same colour, find the probability they are both red.`,
        fields: [num(rr.div(same).str, rr.div(same).tex)],
        solution: [
          `$P(RR) = \\dfrac{${red}}{${n}}\\cdot\\dfrac{${red - 1}}{${n - 1}} = ${rr.tex}$`,
          `$P(\\text{same}) = P(RR) + P(BB) = ${same.tex}$`,
          `$P(RR \\mid \\text{same}) = \\dfrac{${rr.tex}}{${same.tex}} = ${rr.div(same).tex}$`,
        ],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.prob.stats',
    skill: 'ma.prob.stats',
    make: (r, d) => {
      const xs = [0, 1, 2, 3, 4, 5]
      let fs = xs.map(() => r.int(1, 8))
      let total = fs.reduce((a, b) => a + b, 0)
      if (total % 2 === 0) {
        fs[r.int(0, 5)]++
        total++
      }
      const mean = new Q(xs.reduce((s, x, i) => s + x * fs[i], 0), total)
      let cum = 0
      let median = 0
      for (let i = 0; i < xs.length; i++) {
        cum += fs[i]
        if (cum >= (total + 1) / 2) {
          median = xs[i]
          break
        }
      }
      const table = `| Score $x$ | ${xs.join(' | ')} |\n|---|${xs.map(() => '---').join('|')}|\n| Frequency | ${fs.join(' | ')} |`
      return {
        stem: `The table shows the number of goals scored per game by a team.\n\n${table}\n\nFind ${d <= 2 ? 'the mean (as an exact fraction or to 2 d.p.)' : 'the median and the mean'}.`,
        fields: [
          ...(d >= 3 ? [num(median, `${median}`, { label: 'Median =' })] : []),
          num(mean.str, `${mean.tex} \\approx ${round(mean.val, 2)}`, { label: 'Mean =', tol: 0.0051 }),
        ],
        solution: [`$\\sum f = ${total}$, $\\sum fx = ${mean.val * total}$`, `Mean $= \\dfrac{${mean.val * total}}{${total}} \\approx ${round(mean.val, 2)}$`, `Median: the $${(total + 1) / 2}$th score, found from cumulative frequency, is ${median}.`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Y12: Further transformations
  {
    id: 'ma.ftm.trig',
    skill: 'ma.ftm.trig',
    make: (r, d) => {
      const a = r.int(2, 5)
      const b = r.int(2, 4)
      const c = r.int(-3, 3)
      const f = r.pick(['\\sin', '\\cos'])
      return {
        stem: `For $y = ${a}${f}(${b}x) ${c === 0 ? '' : sgn(c)}$, find the amplitude, the period and the maximum value.`,
        fields: [num(a, `${a}`, { label: 'Amplitude =' }), num(`2*pi/${b}`, piTex(2, b), { label: 'Period =' }), num(a + c, `${a + c}`, { label: 'Maximum =' })],
        solution: [`Amplitude $= ${a}$`, `Period $= \\dfrac{2\\pi}{${b}} = ${piTex(2, b)}$`, `Centre line $y = ${c}$, so the maximum is $${c} + ${a} = ${a + c}$.`],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.ftm.log',
    skill: 'ma.ftm.log',
    make: (r, d) => {
      const t = r.int(0, 2)
      if (t === 0) {
        const diff = 10 * r.int(1, 5)
        return {
          stem: `Sound level is $L = 10\\log_{10}\\left(\\dfrac{I}{I_0}\\right)$ decibels. Sound A is ${diff} dB louder than sound B. How many times more intense is sound A?`,
          fields: [num(10 ** (diff / 10), `${10 ** (diff / 10)}`)],
          solution: [`$L_A - L_B = 10\\log_{10}\\dfrac{I_A}{I_B} = ${diff}$`, `$\\dfrac{I_A}{I_B} = 10^{${diff / 10}} = ${10 ** (diff / 10)}$`],
          marks: 2,
        }
      }
      if (t === 1) {
        const m = r.int(1, 9)
        const e = r.int(2, 6)
        const ph = -Math.log10(m * 10 ** -e)
        return {
          stem: `pH $= -\\log_{10}[\\mathrm{H}^+]$. Find the pH of a solution with $[\\mathrm{H}^+] = ${m} \\times 10^{-${e}}$ mol/L, correct to 2 decimal places.`,
          fields: [num(round(ph, 2), `${round(ph, 2)}`, { tol: 0.0051 })],
          solution: [`pH $= -\\log_{10}(${m} \\times 10^{-${e}}) = ${e} - \\log_{10}${m} \\approx ${round(ph, 2)}$`],
          marks: 1,
        }
      }
      const dm = r.int(1, 3)
      return {
        stem: `On the Richter scale, each increase of 1 in magnitude means the measured amplitude is 10 times larger. How many times larger is the amplitude of a magnitude ${5 + dm} earthquake than a magnitude 5 earthquake?`,
        fields: [num(10 ** dm, `${10 ** dm}`)],
        solution: [`$10^{${dm}} = ${10 ** dm}$`],
        marks: 1,
      }
    },
  },
  // ───────────────────────── Sequences and series
  {
    id: 'ma.seq.ap',
    skill: 'ma.seq.ap',
    make: (r, d) => {
      const a = r.int(-10, 20)
      const dd = r.nz(-5, 7)
      const n = r.int(10, 40)
      if (d === 1)
        return {
          stem: `Find the ${n}th term of the arithmetic sequence $${a}, ${a + dd}, ${a + 2 * dd}, \\dots$`,
          fields: [num(a + (n - 1) * dd, `${a + (n - 1) * dd}`)],
          solution: [`$T_n = a + (n-1)d = ${a} + ${n - 1}(${dd}) = ${a + (n - 1) * dd}$`],
          marks: 1,
        }
      if (d === 2)
        return {
          stem: `Find the sum of the first ${n} terms of $${a} + ${a + dd} + ${a + 2 * dd} + \\dots$`,
          fields: [num((n / 2) * (2 * a + (n - 1) * dd), `${(n / 2) * (2 * a + (n - 1) * dd)}`)],
          solution: [`$S_n = \\dfrac{n}{2}[2a + (n-1)d] = \\dfrac{${n}}{2}[${2 * a} + ${n - 1}(${dd})]$`],
          marks: 2,
        }
      if (d === 3) {
        const p = r.int(3, 6)
        const q = r.int(p + 3, p + 10)
        return {
          stem: `In an arithmetic sequence, $T_{${p}} = ${a + (p - 1) * dd}$ and $T_{${q}} = ${a + (q - 1) * dd}$. Find the first term $a$ and common difference $d$.`,
          fields: [num(a, `${a}`, { label: 'a =' }), num(dd, `${dd}`, { label: 'd =' })],
          solution: [`$a + ${p - 1}d = ${a + (p - 1) * dd}$ and $a + ${q - 1}d = ${a + (q - 1) * dd}$`, `Subtract: $${q - p}d = ${(q - p) * dd}$, so $d = ${dd}$ and $a = ${a}$.`],
          marks: 2,
        }
      }
      const A = r.int(2, 9)
      const D = r.int(2, 5)
      const target = r.int(200, 900)
      let k = 1
      while ((k / 2) * (2 * A + (k - 1) * D) <= target) k++
      return {
        stem: `For the series $${A} + ${A + D} + ${A + 2 * D} + \\dots$, find the smallest number of terms needed for the sum to exceed ${target}.`,
        fields: [num(k, `${k}`)],
        solution: [`$S_n = \\dfrac{n}{2}[${2 * A} + (n-1)${D}] > ${target}$`, `Solve the quadratic inequality and take the next integer: $n = ${k}$ (check: $S_{${k - 1}} = ${((k - 1) / 2) * (2 * A + (k - 2) * D)}$, $S_{${k}} = ${(k / 2) * (2 * A + (k - 1) * D)}$).`],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.seq.gp',
    skill: 'ma.seq.gp',
    make: (r, d) => {
      if (d === 1) {
        const a = r.int(1, 5)
        const rr = r.pick([2, 3, -2])
        const n = r.int(5, 8)
        return {
          stem: `Find the ${n}th term of the geometric sequence $${a}, ${a * rr}, ${a * rr * rr}, \\dots$`,
          fields: [num(a * rr ** (n - 1), `${a * rr ** (n - 1)}`)],
          solution: [`$T_n = ar^{n-1} = ${a}(${rr})^{${n - 1}} = ${a * rr ** (n - 1)}$`],
          marks: 1,
        }
      }
      if (d === 2) {
        const a = r.int(2, 30)
        const rr = r.pick([new Q(1, 2), new Q(1, 3), new Q(2, 3), new Q(-1, 2), new Q(3, 4)])
        const S = new Q(a).div(new Q(1).sub(rr))
        return {
          stem: `Find the limiting sum of the geometric series with first term $${a}$ and common ratio $${rr.tex}$.`,
          fields: [num(S.str, S.tex)],
          solution: [`$|r| < 1$, so $S_\\infty = \\dfrac{a}{1 - r} = \\dfrac{${a}}{1 - (${rr.tex})} = ${S.tex}$`],
          marks: 1,
        }
      }
      if (d === 3) {
        const a = r.int(1, 4)
        const rr = r.pick([2, 3, -2])
        return {
          stem: `In a geometric sequence $T_3 = ${a * rr * rr}$ and $T_6 = ${a * rr ** 5}$. Find the common ratio $r$ and the first term $a$.`,
          fields: [num(rr, `${rr}`, { label: 'r =' }), num(a, `${a}`, { label: 'a =' })],
          solution: [`$\\dfrac{T_6}{T_3} = r^3 = ${rr ** 3}$, so $r = ${rr}$.`, `$ar^2 = ${a * rr * rr} \\Rightarrow a = ${a}$`],
          marks: 2,
        }
      }
      const S = r.int(2, 5)
      const k = r.int(1, 3)
      // 1 + kx + (kx)^2 + ... = S => 1/(1 - kx) = S => x = (S-1)/(kS)
      const x = new Q(S - 1, k * S)
      return {
        stem: `The series $1 + ${k === 1 ? '' : k}x + ${k === 1 ? '' : k * k}x^2 + \\dots$ has a limiting sum of ${S}. Find $x$.`,
        fields: [num(x.str, x.tex)],
        solution: [`$r = ${k === 1 ? '' : k}x$, so $\\dfrac{1}{1 - ${k === 1 ? '' : k}x} = ${S}$`, `$1 - ${k === 1 ? '' : k}x = \\tfrac{1}{${S}}$, so $x = ${x.tex}$`, `Check $|r| = ${new Q(S - 1, S).tex} < 1$ ✓`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Differential calculus (Y12)
  {
    id: 'ma.dc.trig',
    skill: 'ma.dc.trig',
    make: (r, d) => {
      const a = r.int(2, 5)
      const T: [string, string, string, string][] = [
        [`\\sin ${a}x`, `${a}*cos(${a}*x)`, `${a}\\cos ${a}x`, `sin(${a}*x)`],
        [`\\cos(${a}x + 1)`, `-${a}*sin(${a}*x+1)`, `-${a}\\sin(${a}x + 1)`, `cos(${a}*x+1)`],
        [`\\tan ${a}x`, `${a}/cos(${a}*x)^2`, `${a}\\sec^2 ${a}x`, `tan(${a}*x)`],
        ['x\\sin x', 'sin(x) + x*cos(x)', '\\sin x + x\\cos x', 'x*sin(x)'],
        ['\\sin^2 x', '2*sin(x)*cos(x)', '2\\sin x\\cos x', 'sin(x)^2'],
        ['e^{x}\\cos x', 'exp(x)*(cos(x) - sin(x))', 'e^x(\\cos x - \\sin x)', 'exp(x)*cos(x)'],
        ['\\ln(\\sin x)', 'cos(x)/sin(x)', '\\cot x', 'log(sin(x))'],
        ['\\dfrac{\\sin x}{x}', '(x*cos(x) - sin(x))/x^2', '\\frac{x\\cos x - \\sin x}{x^2}', 'sin(x)/x'],
      ]
      const t = d <= 2 ? r.pick(T.slice(0, 4)) : r.pick(T.slice(3))
      return {
        stem: `Differentiate $y = ${t[0]}$.`,
        fields: [expr(t[1], t[2])],
        solution: ['Use $\\frac{d}{dx}\\sin f = f\'\\cos f$, $\\frac{d}{dx}\\cos f = -f\'\\sin f$, $\\frac{d}{dx}\\tan f = f\'\\sec^2 f$ with product/quotient rules.', `$y' = ${t[2]}$`],
        marks: d <= 2 ? 1 : 2,
        meta: { f: t[3] },
      }
    },
  },
  {
    id: 'ma.dc.curve',
    skill: 'ma.dc.curve',
    make: (r, d) => {
      let a = r.pick([1, -1, 2, -2])
      const p = r.int(-3, 2)
      const q = r.int(p + 1, p + 4)
      if ((3 * a * (p + q)) % 2 !== 0) a *= 2
      const c0 = r.int(-5, 5)
      const coeffs = [a, (-3 * a * (p + q)) / 2, 3 * a * p * q, c0]
      const natP = 3 * a * (p - q) > 0 ? 'Minimum turning point' : 'Maximum turning point'
      const fields = [set([p, q], `x = ${p},\\ ${q}`, { label: 'Stationary points at x =' })]
      if (d >= 2) fields.push(mcq(r, [natP, natP.startsWith('Min') ? 'Maximum turning point' : 'Minimum turning point', 'Horizontal point of inflection']) as never)
      if (d >= 3) fields.push(num(`${p + q}/2`, tf(p + q, 2), { label: 'Point of inflection at x =' }))
      if (d >= 2) fields[1] = { ...fields[1], label: `Nature of the stationary point at x = ${p}:` }
      return {
        stem: `Consider $f(x) = ${polyTex(coeffs)}$.${d >= 2 ? ` Find the $x$-coordinates of the stationary points, determine the nature of the stationary point at $x = ${p}$${d >= 3 ? ', and find the $x$-coordinate of the point of inflection' : ''}.` : ' Find the $x$-coordinates of the stationary points.'}`,
        fields,
        solution: [
          `$f'(x) = ${polyTex(derivCoeffs(coeffs))} = ${3 * a}(x ${sgn(-p)})(x ${sgn(-q)})$`,
          `Stationary points at $x = ${p}$ and $x = ${q}$.`,
          `$f''(x) = ${polyTex(derivCoeffs(derivCoeffs(coeffs)))}$; $f''(${p}) = ${3 * a * (p - q) * 2 / 2}$ ${3 * a * (p - q) > 0 ? '> 0 ⇒ minimum' : '< 0 ⇒ maximum'}.`,
          `$f''(x) = 0$ at $x = ${tf(p + q, 2)}$ and concavity changes there, so it is a point of inflection.`,
        ],
        marks: d === 1 ? 2 : d === 2 ? 3 : 4,
      }
    },
  },
  // ───────────────────────── Integral calculus
  {
    id: 'ma.int.anti',
    skill: 'ma.int.anti',
    make: (r, d) => {
      const a = r.nz(-4, 6)
      const b = r.nz(-5, 5)
      const n = r.int(2, 5)
      const k = r.int(2, 5)
      const T: [string, string, string, string][] = [
        // [integrand tex, antiderivative str, antiderivative tex, integrand str]
        [polyTex([a, b, k]), polyAntiStr([a, b, k]), polyAntiTex([a, b, k]), polyStr([a, b, k])],
        [`\\dfrac{${Math.abs(a)}}{x^{${n}}}`, `${Math.abs(a)}*x^(${1 - n})/(${1 - n})`, `${tf(Math.abs(a), 1 - n)}x^{${1 - n}}`, `${Math.abs(a)}/x^${n}`],
        [`(${lin(k, b)})^{${n}}`, `(${k}*x+(${b}))^${n + 1}/(${k * (n + 1)})`, `\\frac{(${lin(k, b)})^{${n + 1}}}{${k * (n + 1)}}`, `(${k}*x+(${b}))^${n}`],
        [`e^{${k}x}`, `exp(${k}*x)/${k}`, `\\frac{1}{${k}}e^{${k}x}`, `exp(${k}*x)`],
        [`\\cos ${k}x`, `sin(${k}*x)/${k}`, `\\frac{1}{${k}}\\sin ${k}x`, `cos(${k}*x)`],
        [`\\sin ${k}x`, `-cos(${k}*x)/${k}`, `-\\frac{1}{${k}}\\cos ${k}x`, `sin(${k}*x)`],
        [`\\dfrac{1}{${k}x + ${Math.abs(b)}}`, `log(${k}*x+${Math.abs(b)})/${k}`, `\\frac{1}{${k}}\\ln(${k}x + ${Math.abs(b)})`, `1/(${k}*x+${Math.abs(b)})`],
        [`\\sec^2 ${k}x`, `tan(${k}*x)/${k}`, `\\frac{1}{${k}}\\tan ${k}x`, `1/cos(${k}*x)^2`],
        [`\\dfrac{x}{x^2 + ${k}}`, `log(x^2+${k})/2`, `\\frac12\\ln(x^2 + ${k})`, `x/(x^2+${k})`],
        [`\\sqrt{${lin(k, Math.abs(b))}}`, `2*(${k}*x+${Math.abs(b)})^(3/2)/(3*${k})`, `\\frac{2}{${3 * k}}(${lin(k, Math.abs(b))})^{3/2}`, `sqrt(${k}*x+${Math.abs(b)})`],
      ]
      const t = d === 1 ? T[0] : d === 2 ? r.pick(T.slice(0, 5)) : r.pick(T.slice(2))
      return {
        stem: `Find $\\displaystyle\\int ${t[0]}\\,dx$.`,
        fields: [{ kind: 'antideriv', value: t[1], tex: `${t[2]} + C`, placeholder: '... + C' }],
        solution: ['Reverse the differentiation rule; check by differentiating your answer.', `$= ${t[2]} + C$`],
        marks: d >= 3 ? 2 : 1,
        meta: { F: t[1], integrand: t[3] },
      }
    },
  },
  {
    id: 'ma.int.def',
    skill: 'ma.int.def',
    make: (r, d) => {
      if (d <= 2) {
        const c = d === 1 ? [r.nz(-3, 4), r.int(-4, 4)] : [r.nz(-3, 3), r.int(-4, 4), r.int(-5, 5)]
        const a = r.int(-2, 1)
        const b = r.int(a + 1, a + 3)
        const v = polyIntegral(c, a, b)
        return {
          stem: `Evaluate $\\displaystyle\\int_{${a}}^{${b}} (${polyTex(c)})\\,dx$.`,
          fields: [num(v.str, v.tex)],
          solution: [`$= \\left[${polyAntiTex(c)}\\right]_{${a}}^{${b}}$`, `$= ${v.tex}$`],
          marks: 2,
          meta: { integrand: polyStr(c), a, b },
        }
      }
      const k = r.int(1, 3)
      const T: [string, string, string, number, number, string][] = [
        [`e^{${k}x}`, `(exp(${k})-1)/${k}`, `\\frac{1}{${k}}(e^{${k}} - 1)`, 0, 1, `exp(${k}*x)`],
        [`\\cos ${k}x`, `sin(${k}*pi/6)/${k}`, `\\frac{1}{${k}}\\sin\\frac{${k === 1 ? '' : k}\\pi}{6}`, 0, Math.PI / 6, `cos(${k}*x)`],
        [`\\sin x`, `1 - cos(pi/${k + 1})`, `1 - \\cos\\frac{\\pi}{${k + 1}}`, 0, Math.PI / (k + 1), 'sin(x)'],
        [`\\dfrac{1}{x}`, `log(${k + 1})`, `\\ln ${k + 1}`, 1, k + 1, '1/x'],
        [`\\dfrac{2}{2x + 1}`, `log(${2 * k + 1})`, `\\ln ${2 * k + 1}`, 0, k, '2/(2*x+1)'],
        [`\\sec^2 x`, '1', '1', 0, Math.PI / 4, '1/cos(x)^2'],
      ]
      const t = r.pick(T)
      const bt = t[4] === Math.PI / 6 ? '\\frac{\\pi}{6}' : t[4] === Math.PI / 4 ? '\\frac{\\pi}{4}' : t[2].startsWith('1 - \\cos') ? `\\frac{\\pi}{${k + 1}}` : `${t[4]}`
      return {
        stem: `Evaluate $\\displaystyle\\int_{${t[3]}}^{${bt}} ${t[0]}\\,dx$ exactly.`,
        fields: [num(t[1], t[2])],
        solution: ['Find a primitive, then substitute the limits: $F(b) - F(a)$.', `$= ${t[2]}$`],
        marks: 2,
        meta: { integrand: t[5], a: t[3], b: t[4] },
      }
    },
  },
  {
    id: 'ma.int.area',
    skill: 'ma.int.area',
    make: (r, d) => {
      if (d <= 2) {
        const p = r.int(-3, 1)
        const q = r.int(p + 1, p + 4)
        const s = r.pick([1, -1, 2])
        const area = new Q(Math.abs(s) * (q - p) ** 3, 6)
        const c = fromRoots([p, q], -s)
        return {
          stem: `Find the area enclosed between the curve $y = ${polyTex(c)}$ and the $x$-axis.`,
          fields: [num(area.str, area.tex)],
          solution: [`The curve cuts the $x$-axis at $x = ${p}$ and $x = ${q}$.`, `Area $= \\left|\\displaystyle\\int_{${p}}^{${q}} (${polyTex(c)})\\,dx\\right| = ${area.tex}$`],
          marks: 2,
        }
      }
      if (d === 3) {
        // between parabola y = x^2 + bx + c and line through its intersection points
        const r1 = r.int(-3, 1)
        const r2 = r.int(r1 + 1, r1 + 4)
        const m = r.int(-2, 3)
        const k = r.int(-3, 3)
        const b = m - (r1 + r2)
        const c = k + r1 * r2
        const area = new Q((r2 - r1) ** 3, 6)
        return {
          stem: `Find the area of the region bounded by $y = ${polyTex([1, b, c])}$ and $y = ${polyTex([m, k])}$.`,
          fields: [num(area.str, area.tex)],
          solution: [`Intersections: $x = ${r1}$ and $x = ${r2}$.`, `Area $= \\displaystyle\\int_{${r1}}^{${r2}} [(${polyTex([m, k])}) - (${polyTex([1, b, c])})]\\,dx = ${area.tex}$`],
          marks: 3,
        }
      }
      // signed area across a root: y = x^2 - p^2 ... use y = x(x - p) from 0 to b where b > p
      const p = r.int(1, 3)
      const b = p + r.int(1, 2)
      const neg = new Q(p ** 3, 6) // |∫0^p x(x-p)|
      const pos = new Q(b ** 3, 3).sub(new Q(p * b * b, 2)).sub(new Q(p ** 3, 3).sub(new Q(p ** 3, 2)))
      const tot = neg.add(pos)
      return {
        stem: `Find the total area between $y = x^2 - ${p === 1 ? '' : p}x$, the $x$-axis and the lines $x = 0$ and $x = ${b}$.`,
        fields: [num(tot.str, tot.tex)],
        solution: [`The curve is below the axis on $0 < x < ${p}$ and above on $${p} < x < ${b}$.`, `Area $= \\left|\\int_0^{${p}}\\right| + \\int_{${p}}^{${b}} = ${neg.tex} + ${pos.tex} = ${tot.tex}$`],
        hints: ['Split the integral where the curve crosses the axis.'],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.int.trap',
    skill: 'ma.int.trap',
    make: (r, d) => {
      const n = d <= 2 ? 4 : r.pick([4, 6])
      const a = 0
      const h = r.pick([0.5, 1])
      const fs: [string, (x: number) => number][] = [
        ['\\sqrt{x + 1}', (x) => Math.sqrt(x + 1)],
        ['\\dfrac{1}{1 + x^2}', (x) => 1 / (1 + x * x)],
        ['e^{-x}', (x) => Math.exp(-x)],
        ['\\ln(x + 2)', (x) => Math.log(x + 2)],
      ]
      const [ft, f] = r.pick(fs)
      const b = a + n * h
      let s = f(a) + f(b)
      for (let i = 1; i < n; i++) s += 2 * f(a + i * h)
      const v = (h / 2) * s
      return {
        stem: `Use the trapezoidal rule with ${n} subintervals to estimate $\\displaystyle\\int_{0}^{${b}} ${ft}\\,dx$, correct to 3 decimal places.`,
        fields: [num(round(v, 3), `${round(v, 3)}`, { tol: 0.0011 })],
        solution: [`$h = ${h}$; evaluate $f$ at $x = ${Array.from({ length: n + 1 }, (_, i) => a + i * h).join(', ')}$.`, `$\\int \\approx \\dfrac{h}{2}[f_0 + 2(f_1 + \\dots + f_{${n - 1}}) + f_{${n}}] \\approx ${round(v, 3)}$`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Applications of calculus
  {
    id: 'ma.app.opt',
    skill: 'ma.app.opt',
    make: (r, d) => {
      const t = d <= 2 ? r.int(0, 1) : r.int(1, 3)
      if (t === 0) {
        const P = 4 * r.int(5, 30)
        return {
          stem: `A rectangle has perimeter ${P} m. Find the maximum possible area.`,
          fields: [num((P * P) / 16, `${(P * P) / 16}\\text{ m}^2`)],
          solution: [`Let width $x$: area $A = x(${P / 2} - x)$.`, `$A' = ${P / 2} - 2x = 0 \\Rightarrow x = ${P / 4}$; $A'' = -2 < 0$ so maximum.`, `$A = ${(P * P) / 16}$ m²`],
          marks: 3,
        }
      }
      if (t === 1) {
        const L = 4 * r.int(5, 40)
        return {
          stem: `A farmer has ${L} m of fencing to enclose a rectangular paddock against a straight river (no fence along the river). Find the maximum area.`,
          fields: [num((L * L) / 8, `${(L * L) / 8}\\text{ m}^2`)],
          solution: [`Let the sides perpendicular to the river be $x$: area $A = x(${L} - 2x)$.`, `$A' = ${L} - 4x = 0 \\Rightarrow x = ${L / 4}$; $A'' = -4 < 0$.`, `$A = ${L / 4} \\times ${L / 2} = ${(L * L) / 8}$ m²`],
          marks: 3,
        }
      }
      if (t === 2) {
        const s = 6 * r.int(2, 8)
        return {
          stem: `Squares of side $x$ cm are cut from the corners of a ${s} cm × ${s} cm sheet, and the sides are folded up to make an open box. Find the maximum volume.`,
          fields: [num((2 * s ** 3) / 27, `${(2 * s ** 3) / 27}\\text{ cm}^3`)],
          solution: [`$V = x(${s} - 2x)^2$`, `$V' = (${s} - 2x)(${s} - 6x) = 0 \\Rightarrow x = ${s / 6}$ (since $x = ${s / 2}$ gives zero volume).`, `$V = ${s / 6} \\times ${(2 * s) / 3}^2 = ${(2 * s ** 3) / 27}$ cm³`],
          marks: 4,
        }
      }
      const V = r.pick([250, 500, 1000, 2000])
      const rad = Math.cbrt(V / (2 * Math.PI))
      const S = 2 * Math.PI * rad * rad + (2 * V) / rad
      return {
        stem: `A closed cylindrical can has volume ${V} cm³. Find the minimum possible surface area, correct to 1 decimal place.`,
        fields: [num(round(S, 1), `${round(S, 1)}\\text{ cm}^2`, { tol: 0.11 })],
        solution: [`$h = \\dfrac{${V}}{\\pi r^2}$, so $S = 2\\pi r^2 + \\dfrac{${2 * V}}{r}$.`, `$S' = 4\\pi r - \\dfrac{${2 * V}}{r^2} = 0 \\Rightarrow r = \\sqrt[3]{\\dfrac{${V}}{2\\pi}} \\approx ${round(rad, 3)}$`, `$S \\approx ${round(S, 1)}$ cm²`],
        marks: 4,
      }
    },
  },
  {
    id: 'ma.app.motion',
    skill: 'ma.app.motion',
    make: (r, d) => {
      const p = r.int(1, 3)
      const q = r.int(p + 1, p + 4)
      // v = 3(t - p)(t - q) => x = t^3 - 3(p+q)/2 t^2 + 3pq t + c ; keep integer by using v = 6(t-p)(t-q)
      const vC = fromRoots([p, q], 6)
      const xC = [2, -3 * (p + q), 6 * p * q, r.int(-5, 5)]
      if (d <= 2)
        return {
          stem: `A particle moves with displacement $x = ${polyTex(xC, 't')}$ m at time $t$ s. Find the times when it is at rest${d === 2 ? ' and its acceleration at $t = ' + q + '$' : ''}.`,
          fields: [set([p, q], `t = ${p}, ${q}`, { label: 'At rest when t =' }), ...(d === 2 ? [num(12 * q - 6 * (p + q), `${12 * q - 6 * (p + q)}`, { label: `Acceleration at t = ${q} is` })] : [])],
          solution: [`$v = \\dot{x} = ${polyTex(vC, 't')} = 6(t - ${p})(t - ${q})$`, `At rest when $v = 0$: $t = ${p}$ or $t = ${q}$.`, `$a = \\dot v = ${polyTex(derivCoeffs(vC), 't')}$`],
          marks: 2,
        }
      const T = q + r.int(1, 2)
      const x = (t: number) => evalPoly(xC, t)
      const dist = Math.abs(x(p) - x(0)) + Math.abs(x(q) - x(p)) + Math.abs(x(T) - x(q))
      return {
        stem: `A particle moves with displacement $x = ${polyTex(xC, 't')}$ m. Find the total distance travelled in the first ${T} seconds.`,
        fields: [num(dist, `${dist}\\text{ m}`)],
        solution: [`$v = 6(t - ${p})(t - ${q})$, so it changes direction at $t = ${p}$ and $t = ${q}$.`, `Positions: $x(0) = ${x(0)}$, $x(${p}) = ${x(p)}$, $x(${q}) = ${x(q)}$, $x(${T}) = ${x(T)}$.`, `Distance $= ${Math.abs(x(p) - x(0))} + ${Math.abs(x(q) - x(p))} + ${Math.abs(x(T) - x(q))} = ${dist}$ m`],
        hints: ['Distance is not displacement: find where the particle turns around.'],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.app.growth',
    skill: 'ma.app.growth',
    make: (r, d) => {
      const N0 = 100 * r.int(2, 20)
      const T = r.int(2, 6)
      const N1 = Math.round(N0 * (1 + r.int(2, 9) / 10))
      const k = Math.log(N1 / N0) / T
      if (d <= 2)
        return {
          stem: `A population grows according to $N = ${N0}e^{kt}$, where $t$ is in years. After ${T} years the population is ${N1}. Find $k$ correct to 4 decimal places.`,
          fields: [num(round(k, 4), `\\frac{1}{${T}}\\ln\\frac{${N1}}{${N0}} \\approx ${round(k, 4)}`, { tol: 0.00006 })],
          solution: [`$${N1} = ${N0}e^{${T}k} \\Rightarrow k = \\dfrac{1}{${T}}\\ln\\dfrac{${N1}}{${N0}} \\approx ${round(k, 4)}$`],
          marks: 2,
        }
      const mult = r.int(2, 4)
      const tt = Math.log(mult) / k
      return {
        stem: `A population grows according to $N = ${N0}e^{kt}$ ($t$ in years) and reaches ${N1} after ${T} years. How long until the population is ${mult} times its initial size? Answer correct to 1 decimal place.`,
        fields: [num(round(tt, 1), `${round(tt, 1)}\\text{ years}`, { tol: 0.051 })],
        solution: [`$k = \\dfrac{1}{${T}}\\ln\\dfrac{${N1}}{${N0}}$`, `$e^{kt} = ${mult} \\Rightarrow t = \\dfrac{\\ln ${mult}}{k} \\approx ${round(tt, 1)}$ years`],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Random variables
  {
    id: 'ma.rv.drv',
    skill: 'ma.rv.drv',
    make: (r, d) => {
      const xs = [0, 1, 2, 3]
      const ps = [r.int(1, 3), r.int(1, 3), r.int(1, 3)]
      const s = ps.reduce((a, b) => a + b, 0)
      if (s >= 10) ps[0] = 1
      const kVal = 10 - ps.reduce((a, b) => a + b, 0)
      const probs = [...ps, kVal].map((p) => p / 10)
      const E = probs.reduce((acc, p, i) => acc + p * xs[i], 0)
      const E2 = probs.reduce((acc, p, i) => acc + p * xs[i] ** 2, 0)
      const V = E2 - E * E
      const fields = [num(round(kVal / 10, 2), `${kVal / 10}`, { label: 'k =' }), num(round(E, 4), `${round(E, 4)}`, { label: 'E(X) =' })]
      if (d >= 3) fields.push(num(round(V, 4), `${round(V, 4)}`, { label: 'Var(X) =' }))
      return {
        stem: `The discrete random variable $X$ has the distribution\n\n| $x$ | 0 | 1 | 2 | 3 |\n|---|---|---|---|---|\n| $P(X = x)$ | ${probs.slice(0, 3).join(' | ')} | $k$ |\n\nFind $k$, $E(X)$${d >= 3 ? ' and $\\mathrm{Var}(X)$' : ''}.`,
        fields,
        solution: [`Probabilities sum to 1: $k = 1 - ${round(probs[0] + probs[1] + probs[2], 2)} = ${kVal / 10}$`, `$E(X) = \\sum xP(x) = ${round(E, 4)}$`, `$E(X^2) = ${round(E2, 4)}$, so $\\mathrm{Var}(X) = E(X^2) - [E(X)]^2 = ${round(V, 4)}$`],
        marks: d >= 3 ? 3 : 2,
      }
    },
  },
  {
    id: 'ma.rv.crv',
    skill: 'ma.rv.crv',
    make: (r, d) => {
      const a = r.int(1, 4)
      if (d <= 2) {
        const kk = new Q(3, a ** 3)
        const b = new Q(r.int(1, 2 * a - 1), 2)
        return {
          stem: `$f(x) = kx^2$ for $0 \\le x \\le ${a}$ (and 0 elsewhere) is a probability density function. Find $k$ and $P(X \\le ${b.tex})$.`,
          fields: [num(kk.str, kk.tex, { label: 'k =' }), num(`${b.val}^3/${a ** 3}`, `\\left(${b.tex}\\right)^3 \\div ${a ** 3}`, { label: 'P =' })],
          solution: [`$\\int_0^{${a}} kx^2\\,dx = \\dfrac{k(${a})^3}{3} = 1 \\Rightarrow k = ${kk.tex}$`, `$P(X \\le ${b.tex}) = \\int_0^{${b.tex}} ${kk.tex}x^2\\,dx = \\dfrac{(${b.tex})^3}{${a ** 3}}$`],
          marks: 3,
        }
      }
      const kk = new Q(2, a * a)
      return {
        stem: `$X$ has PDF $f(x) = kx$ for $0 \\le x \\le ${a}$. Find $k$, the median $m$ and $E(X)$.`,
        fields: [num(kk.str, kk.tex, { label: 'k =' }), num(`${a}/sqrt(2)`, `\\frac{${a}}{\\sqrt{2}}`, { label: 'median =' }), num(`${2 * a}/3`, tf(2 * a, 3), { label: 'E(X) =' })],
        solution: [`$\\int_0^{${a}} kx\\,dx = \\dfrac{k(${a * a})}{2} = 1 \\Rightarrow k = ${kk.tex}$`, `$\\int_0^m ${kk.tex}x\\,dx = \\dfrac{m^2}{${a * a}} = \\tfrac12 \\Rightarrow m = \\dfrac{${a}}{\\sqrt{2}}$`, `$E(X) = \\int_0^{${a}} x \\cdot ${kk.tex}x\\,dx = ${tf(2 * a, 3)}$`],
        marks: 4,
      }
    },
  },
  {
    id: 'ma.rv.norm',
    skill: 'ma.rv.norm',
    make: (r, d) => {
      const mu = 5 * r.int(8, 18)
      const sd = r.int(3, 12)
      if (d === 1) {
        const z = r.pick([-2, -1.5, -1, 0.5, 1, 1.5, 2, 2.5])
        return {
          stem: `Test scores are normally distributed with mean ${mu} and standard deviation ${sd}. Find the $z$-score of a mark of ${mu + z * sd}.`,
          fields: [num(z, `${z}`)],
          solution: [`$z = \\dfrac{x - \\mu}{\\sigma} = \\dfrac{${mu + z * sd} - ${mu}}{${sd}} = ${z}$`],
          marks: 1,
        }
      }
      if (d <= 3) {
        const cases: [number, number, number][] = [
          [-1, 1, 0.68],
          [-2, 2, 0.95],
          [-1, 2, 0.815],
          [-2, 1, 0.815],
          [0, 2, 0.475],
          [1, 9, 0.16],
          [-9, -2, 0.025],
          [2, 9, 0.025],
          [-3, 1, 0.8385],
        ]
        const [lo, hi, p] = r.pick(cases)
        const desc = lo === -9 ? `less than ${mu + hi * sd}` : hi === 9 ? `greater than ${mu + lo * sd}` : `between ${mu + lo * sd} and ${mu + hi * sd}`
        return {
          stem: `Heights are normally distributed with mean ${mu} cm and standard deviation ${sd} cm. Use the empirical rule to estimate the proportion of heights ${desc}.`,
          fields: [num(p, `${p}`, { tol: 0.0006 })],
          solution: ['Convert to $z$-scores and use 68% / 95% / 99.7% within 1, 2, 3 standard deviations (split symmetrically).', `Proportion $\\approx ${p}$`],
          marks: 2,
        }
      }
      const v = mu + 2 * sd
      return {
        stem: `A normally distributed variable has mean ${mu}. About 2.5% of values exceed ${v}. Estimate the standard deviation.`,
        fields: [num(sd, `${sd}`)],
        solution: ['2.5% above means $z = 2$ (since 95% lie within 2 standard deviations).', `$${mu} + 2\\sigma = ${v} \\Rightarrow \\sigma = ${sd}$`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Financial mathematics
  {
    id: 'ma.fin.loan',
    skill: 'ma.fin.loan',
    make: (r, d) => {
      const P = 1000 * r.int(10, 60)
      const rate = r.pick([3, 4.8, 6, 7.2, 9])
      const years = r.int(2, 6)
      const n = 12 * years
      const R = 1 + rate / 1200
      const M = (P * R ** n * (R - 1)) / (R ** n - 1)
      if (d <= 2)
        return {
          stem: `A loan of $\\$${P.toLocaleString()}$ is charged interest at ${rate}% p.a., compounded monthly, and is repaid with equal monthly repayments over ${years} years. Find the monthly repayment, to the nearest cent.`,
          fields: [num(round(M, 2), `\\$${round(M, 2)}`, { tol: 0.05 })],
          solution: [
            `Let $R = 1 + \\frac{${rate}}{1200} = ${round(R, 4)}$ and $n = ${n}$.`,
            `$A_n = PR^n - M(1 + R + \\dots + R^{n-1}) = PR^n - M\\dfrac{R^n - 1}{R - 1} = 0$`,
            `$M = \\dfrac{PR^n(R - 1)}{R^n - 1} \\approx \\$${round(M, 2)}$`,
          ],
          hints: ['Write the amount owing after 1, 2, 3 months and spot the geometric series.'],
          marks: 3,
        }
      const k = r.int(6, n - 6)
      const Mr = Math.round(M)
      const owe = P * R ** k - (Mr * (R ** k - 1)) / (R - 1)
      return {
        stem: `A loan of $\\$${P.toLocaleString()}$ at ${rate}% p.a. compounded monthly is repaid at $\\$${Mr}$ per month. How much is owing after ${k} repayments? Give your answer to the nearest dollar.`,
        fields: [num(Math.round(owe), `\\$${Math.round(owe)}`, { tol: 1.01 })],
        solution: [`$R = ${round(R, 4)}$`, `$A_{${k}} = ${P}R^{${k}} - ${Mr}\\dfrac{R^{${k}} - 1}{R - 1} \\approx \\$${Math.round(owe)}$`],
        marks: 3,
      }
    },
  },
  {
    id: 'ma.fin.ann',
    skill: 'ma.fin.ann',
    make: (r, d) => {
      const M = 100 * r.int(2, 30)
      const rate = r.pick([3, 4, 5, 6])
      const years = r.int(5, 25)
      const monthly = d >= 3
      const n = monthly ? 12 * years : years
      const i = monthly ? rate / 1200 : rate / 100
      const FV = (M * ((1 + i) ** n - 1)) / i
      return {
        stem: `$\\$${M}$ is invested at the end of each ${monthly ? 'month' : 'year'} for ${years} years at ${rate}% p.a. compounded ${monthly ? 'monthly' : 'annually'}. Find the future value of the annuity, to the nearest dollar.`,
        fields: [num(Math.round(FV), `\\$${Math.round(FV).toLocaleString()}`, { tol: 1.01 })],
        solution: [`The contributions form a geometric series with $a = ${M}$, $r = ${round(1 + i, 5)}$, $n = ${n}$.`, `$FV = ${M}\\dfrac{(${round(1 + i, 5)})^{${n}} - 1}{${round(i, 5)}} \\approx \\$${Math.round(FV).toLocaleString()}$`],
        marks: 2,
      }
    },
  },
]
