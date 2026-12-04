// Mathematics Extension 2 question generators.
import { exactTex, polyTex, round, sgn, tf } from '../lib/fmt'
import type { Field } from '../lib/types'
import type { Gen } from './util'
import { Q, mcq, num, piStr, piTex, set } from './util'

const proof = (tex: string): Field => ({ kind: 'proof', value: '', tex })
/** complex number a + bi as TeX and mathjs string; a, b are Q */
const cTex = (a: Q, b: Q) => {
  if (b.n === 0) return a.tex
  const bAbs = new Q(Math.abs(b.n), b.d)
  const bt = bAbs.tex === '1' ? '' : bAbs.tex
  if (a.n === 0) return `${b.n < 0 ? '-' : ''}${bt}i`
  return `${a.tex} ${b.n < 0 ? '-' : '+'} ${bt}i`
}
const cStr = (a: Q, b: Q) => `(${a.str}) + (${b.str})*i`

export const ME2_GENS: Gen[] = [
  // ───────────────────────── Proof
  {
    id: 'me2.logic',
    skill: 'me2.proof.logic',
    make: (r, d) => {
      const T: [string, string[]][] = [
        ['What is the negation of "$\\forall x \\in \\mathbb{R},\\ x^2 \\ge 0$"?', ['$\\exists x \\in \\mathbb{R},\\ x^2 < 0$', '$\\forall x \\in \\mathbb{R},\\ x^2 < 0$', '$\\exists x \\in \\mathbb{R},\\ x^2 \\ge 0$', '$\\forall x \\in \\mathbb{R},\\ x^2 \\le 0$']],
        ['What is the contrapositive of "If $n^2$ is even, then $n$ is even"?', ['If $n$ is odd, then $n^2$ is odd.', 'If $n$ is even, then $n^2$ is even.', 'If $n^2$ is odd, then $n$ is odd.', 'If $n$ is odd, then $n^2$ is even.']],
        ['What is the converse of "If $x > 2$, then $x^2 > 4$"? Is it true?', ['If $x^2 > 4$ then $x > 2$; false ($x = -3$)', 'If $x^2 > 4$ then $x > 2$; true', 'If $x \\le 2$ then $x^2 \\le 4$; false', 'If $x^2 \\le 4$ then $x \\le 2$; true']],
        ['What is the negation of "$P \\Rightarrow Q$"?', ['$P \\wedge \\neg Q$', '$\\neg P \\Rightarrow \\neg Q$', '$\\neg P \\wedge Q$', '$Q \\Rightarrow P$']],
        ['Which statement is logically equivalent to "$\\neg(P \\vee Q)$"?', ['$\\neg P \\wedge \\neg Q$', '$\\neg P \\vee \\neg Q$', '$P \\wedge Q$', '$\\neg P \\vee Q$']],
        ['What is the negation of "$\\exists n \\in \\mathbb{Z}$ such that $n^2 = 2$"?', ['$\\forall n \\in \\mathbb{Z},\\ n^2 \\ne 2$', '$\\exists n \\in \\mathbb{Z},\\ n^2 \\ne 2$', '$\\forall n \\in \\mathbb{Z},\\ n^2 = 2$', '$\\exists n \\notin \\mathbb{Z},\\ n^2 = 2$']],
      ]
      const [q, ch] = d <= 2 ? r.pick(T.slice(0, 3)) : r.pick(T.slice(2))
      return { stem: q, fields: [mcq(r, ch)], solution: [`Answer: ${ch[0]}`, 'Negation swaps ∀ ↔ ∃ and negates the inner statement; the contrapositive of $P \\Rightarrow Q$ is $\\neg Q \\Rightarrow \\neg P$.'], marks: 1 }
    },
  },
  {
    id: 'me2.ineq',
    skill: 'me2.proof.ineq',
    make: (r, d) => {
      const T: [string, string[]][] = [
        ['Prove that $a^2 + b^2 \\ge 2ab$ for all real $a, b$.', ['$a^2 + b^2 - 2ab = (a - b)^2 \\ge 0$', 'so $a^2 + b^2 \\ge 2ab$, with equality iff $a = b$.']],
        ['Prove that $x + \\dfrac{1}{x} \\ge 2$ for $x > 0$.', ['$x + \\frac1x - 2 = \\dfrac{x^2 - 2x + 1}{x} = \\dfrac{(x - 1)^2}{x}$', 'Since $(x-1)^2 \\ge 0$ and $x > 0$, this is $\\ge 0$.']],
        ['Prove that $(a + b)\\left(\\dfrac1a + \\dfrac1b\\right) \\ge 4$ for $a, b > 0$.', ['Expand: $2 + \\dfrac{a}{b} + \\dfrac{b}{a}$', 'By AM–GM, $\\dfrac ab + \\dfrac ba \\ge 2\\sqrt{\\dfrac ab\\cdot\\dfrac ba} = 2$, so the expression is $\\ge 4$.']],
        ['Prove that $a^2 + b^2 + c^2 \\ge ab + bc + ca$ for all real $a, b, c$.', ['$2(a^2 + b^2 + c^2 - ab - bc - ca) = (a - b)^2 + (b - c)^2 + (c - a)^2 \\ge 0$', 'Divide by 2.']],
        ['For positive reals $a, b, c$, prove that $(a + b)(b + c)(c + a) \\ge 8abc$.', ['AM–GM: $a + b \\ge 2\\sqrt{ab}$, $b + c \\ge 2\\sqrt{bc}$, $c + a \\ge 2\\sqrt{ca}$.', 'Multiply (all sides positive): $(a+b)(b+c)(c+a) \\ge 8\\sqrt{a^2b^2c^2} = 8abc$.']],
      ]
      const [q, sol] = d <= 2 ? r.pick(T.slice(0, 3)) : r.pick(T.slice(2))
      return { stem: q, fields: [proof(sol.join(' '))], solution: sol, hints: ['Consider LHS − RHS and show it is a sum of squares, or use AM–GM.'], marks: d <= 2 ? 2 : 3 }
    },
  },
  {
    id: 'me2.induct',
    skill: 'me2.proof.ind',
    make: (r, d) => {
      const T: [string, string[]][] = [
        ['Prove by induction that $2^n > n^2$ for all integers $n \\ge 5$.', ['Base: $n = 5$: $32 > 25$ ✓.', 'Assume $2^k > k^2$ for some $k \\ge 5$.', '$2^{k+1} = 2\\cdot2^k > 2k^2$.', 'Need $2k^2 \\ge (k+1)^2$, i.e. $k^2 - 2k - 1 \\ge 0$, true for $k \\ge 3$.', 'So $2^{k+1} > (k+1)^2$; true for all $n \\ge 5$.']],
        ['Prove by induction that $3^n \\ge 1 + 2n$ for all integers $n \\ge 0$.', ['Base: $n = 0$: $1 \\ge 1$ ✓.', 'Assume $3^k \\ge 1 + 2k$.', '$3^{k+1} \\ge 3 + 6k = (1 + 2(k + 1)) + 4k \\ge 1 + 2(k+1)$.', 'Hence true for all $n \\ge 0$.']],
        ['A sequence has $u_1 = 1$ and $u_{n+1} = 2u_n + 1$. Prove by induction that $u_n = 2^n - 1$.', ['Base: $u_1 = 1 = 2^1 - 1$ ✓.', 'Assume $u_k = 2^k - 1$.', '$u_{k+1} = 2(2^k - 1) + 1 = 2^{k+1} - 1$ ✓.', 'Hence true for all $n \\ge 1$.']],
        ['Prove by induction that $\\dfrac{d}{dx}\\left(x^n\\right) = nx^{n-1}$ for all positive integers $n$, using the product rule.', ['Base: $\\frac{d}{dx}x = 1$ ✓.', 'Assume $\\frac{d}{dx}x^k = kx^{k-1}$.', '$\\frac{d}{dx}x^{k+1} = \\frac{d}{dx}(x\\cdot x^k) = x^k + x\\cdot kx^{k-1} = (k+1)x^k$ ✓.', 'Hence true for all $n \\ge 1$.']],
      ]
      const [q, sol] = r.pick(T)
      return { stem: q, fields: [proof(sol.join(' '))], solution: sol, marks: 3 }
    },
  },
  // ───────────────────────── Vectors
  {
    id: 'me2.vec3',
    skill: 'me2.vec.3d',
    make: (r, d) => {
      const a = [r.int(-4, 4), r.int(-4, 4), r.nz(-4, 4)]
      const b = [r.nz(-4, 4), r.int(-4, 4), r.int(-4, 4)]
      const vt = (v: number[]) => `\\begin{pmatrix}${v.join('\\\\')}\\end{pmatrix}`
      if (d <= 2) {
        const dot = a.reduce((s, x, i) => s + x * b[i], 0)
        const ang = (Math.acos(dot / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI
        return {
          stem: `Find the angle between $${vt(a)}$ and $${vt(b)}$ to the nearest degree.`,
          fields: [num(Math.round(ang), `${Math.round(ang)}^\\circ`, { tol: 0.5 })],
          solution: [`$\\cos\\theta = \\dfrac{${dot}}{\\sqrt{${a.reduce((s, x) => s + x * x, 0)}}\\sqrt{${b.reduce((s, x) => s + x * x, 0)}}}$`, `$\\theta \\approx ${round(ang, 1)}^\\circ$`],
          marks: 2,
        }
      }
      // collinearity / parameter: is C = A + t(B - A)?
      const A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)]
      const dir = [r.nz(-3, 3), r.int(-3, 3), r.nz(-3, 3)]
      const t = r.nz(-3, 3)
      const C = A.map((x, i) => x + t * dir[i])
      const B = A.map((x, i) => x + dir[i])
      return {
        stem: `Points $A(${A.join(', ')})$, $B(${B.join(', ')})$ and $C(${C.join(', ')})$ are collinear. Find $\\lambda$ such that $\\overrightarrow{AC} = \\lambda\\overrightarrow{AB}$.`,
        fields: [num(t, `${t}`)],
        solution: [`$\\overrightarrow{AB} = ${vt(dir)}$, $\\overrightarrow{AC} = ${vt(C.map((x, i) => x - A[i]))}$`, `$\\overrightarrow{AC} = ${t}\\overrightarrow{AB}$`],
        marks: 2,
      }
    },
  },
  {
    id: 'me2.lines',
    skill: 'me2.vec.lines',
    make: (r, d) => {
      const vt = (v: number[]) => `\\begin{pmatrix}${v.join('\\\\')}\\end{pmatrix}`
      const X = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)]
      const d1 = [r.nz(-3, 3), r.int(-3, 3), r.nz(-2, 2)]
      let d2 = [r.int(-3, 3), r.nz(-3, 3), r.nz(-3, 3)]
      // ensure not parallel
      if (d1[0] * d2[1] - d1[1] * d2[0] === 0 && d1[1] * d2[2] - d1[2] * d2[1] === 0) d2 = [d2[0] + 1, d2[1], d2[2]]
      const l1 = r.nz(-2, 2)
      const l2 = r.nz(-2, 2)
      const A = X.map((x, i) => x - l1 * d1[i])
      const B = X.map((x, i) => x - l2 * d2[i])
      if (d <= 2)
        return {
          stem: `Does the point $P(${X.join(', ')})$ lie on the line $\\mathbf{r} = ${vt(A)} + \\lambda${vt(d1)}$? If so, find $\\lambda$.`,
          fields: [num(l1, `${l1}`, { label: 'λ =' })],
          solution: [`Solve $${vt(A)} + \\lambda${vt(d1)} = ${vt(X)}$ component by component: each gives $\\lambda = ${l1}$, so yes.`],
          marks: 2,
        }
      return {
        stem: `Find the point of intersection of $\\mathbf{r}_1 = ${vt(A)} + \\lambda${vt(d1)}$ and $\\mathbf{r}_2 = ${vt(B)} + \\mu${vt(d2)}$.`,
        fields: X.map((x, i) => num(x, `${x}`, { label: ['x =', 'y =', 'z ='][i] })),
        solution: ['Equate components to get three equations in $\\lambda, \\mu$.', `Solve two of them: $\\lambda = ${l1}$, $\\mu = ${l2}$; check the third is satisfied.`, `Point: $(${X.join(', ')})$`],
        marks: 3,
      }
    },
  },
  // ───────────────────────── Complex numbers
  {
    id: 'me2.cx.arith',
    skill: 'me2.cx.arith',
    make: (r, d) => {
      const a = r.int(-5, 5),
        b = r.nz(-5, 5),
        c = r.int(-5, 5),
        e = r.nz(-5, 5)
      if (d === 1) {
        const re = new Q(a * c - b * e)
        const im = new Q(a * e + b * c)
        return {
          stem: `Simplify $(${cTex(new Q(a), new Q(b))})(${cTex(new Q(c), new Q(e))})$.`,
          fields: [num(cStr(re, im), cTex(re, im), { placeholder: 'a + bi' })],
          solution: ['Expand and use $i^2 = -1$.', `$= ${cTex(re, im)}$`],
          marks: 1,
        }
      }
      if (d === 2) {
        const den = c * c + e * e
        const re = new Q(a * c + b * e, den)
        const im = new Q(b * c - a * e, den)
        return {
          stem: `Express $\\dfrac{${cTex(new Q(a), new Q(b))}}{${cTex(new Q(c), new Q(e))}}$ in the form $x + iy$.`,
          fields: [num(cStr(re, im), cTex(re, im), { placeholder: 'x + iy' })],
          solution: [`Multiply by the conjugate $\\dfrac{${cTex(new Q(c), new Q(-e))}}{${cTex(new Q(c), new Q(-e))}}$; denominator $= ${den}$.`, `$= ${cTex(re, im)}$`],
          marks: 2,
        }
      }
      const p = r.nz(-4, 4)
      const q = r.nz(-4, 4)
      const re = p * p - q * q
      const im = 2 * p * q
      return {
        stem: `Find the square roots of $${cTex(new Q(re), new Q(im))}$.`,
        fields: [set([cStr(new Q(p), new Q(q)), cStr(new Q(-p), new Q(-q))], `\\pm(${cTex(new Q(p), new Q(q))})`, { placeholder: 'e.g. 2+3i, -2-3i' })],
        solution: [`Let $(x + iy)^2 = ${cTex(new Q(re), new Q(im))}$: $x^2 - y^2 = ${re}$, $2xy = ${im}$.`, `Solve: $x = \\pm${Math.abs(p)}$ with matching $y$.`, `Roots: $\\pm(${cTex(new Q(p), new Q(q))})$`],
        marks: 3,
      }
    },
  },
  {
    id: 'me2.cx.polar',
    skill: 'me2.cx.polar',
    make: (r, d) => {
      const bases: [string, number, number, number, string][] = [
        // tex, re, im, mod, mod tex
        ['1 + i', 1, 1, Math.SQRT2, '\\sqrt2'],
        ['1 - i', 1, -1, Math.SQRT2, '\\sqrt2'],
        ['-1 + i', -1, 1, Math.SQRT2, '\\sqrt2'],
        ['\\sqrt3 + i', Math.sqrt(3), 1, 2, '2'],
        ['1 - \\sqrt3 i', 1, -Math.sqrt(3), 2, '2'],
        ['-\\sqrt3 - i', -Math.sqrt(3), -1, 2, '2'],
        ['-2 + 2\\sqrt3 i', -2, 2 * Math.sqrt(3), 4, '4'],
      ]
      const [t, re, im, mod, modT] = r.pick(bases)
      const arg = Math.atan2(im, re)
      const k = Math.round((arg / Math.PI) * 12)
      if (d <= 2)
        return {
          stem: `Find the modulus and principal argument of $z = ${t}$.`,
          fields: [num(`${mod}`, modT, { label: '|z| =' }), num(piStr(k, 12), piTex(k, 12), { label: 'Arg z =' })],
          solution: [`$|z| = \\sqrt{(${round(re, 4)})^2 + (${round(im, 4)})^2} = ${modT}$`, `$z$ is in quadrant ${re > 0 ? (im > 0 ? 1 : 4) : im > 0 ? 2 : 3}, so $\\text{Arg}\\,z = ${piTex(k, 12)}$`],
          marks: 2,
        }
      const n = r.int(3, 8)
      const resRe = mod ** n * Math.cos(n * arg)
      const resIm = mod ** n * Math.sin(n * arg)
      const rr = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x)
      const R = rr(resRe)
      const I = rr(resIm)
      const exactOk = Number.isInteger(R) && Number.isInteger(I)
      return {
        stem: `Use De Moivre's theorem to express $(${t})^{${n}}$ in the form $x + iy$${exactOk ? '' : ' (exact)'}.`,
        fields: [num(`${resRe} + ${resIm}*i`, exactOk ? cTex(new Q(R as number), new Q(I as number)) : `${round(resRe, 4)} + ${round(resIm, 4)}i`)],
        solution: [`$${t} = ${modT}\\,\\text{cis}\\left(${piTex(k, 12)}\\right)$`, `$(${t})^{${n}} = ${modT}^{${n}}\\,\\text{cis}\\left(${piTex(n * k, 12)}\\right)$`, `$= ${exactOk ? cTex(new Q(R as number), new Q(I as number)) : `${round(resRe, 4)} + ${round(resIm, 4)}i`}$`],
        marks: 3,
      }
    },
  },
  {
    id: 'me2.cx.roots',
    skill: 'me2.cx.roots',
    make: (r, d) => {
      if (d <= 2) {
        const p = r.int(-4, 4)
        const q = r.int(1, 4)
        return {
          stem: `Solve $${polyTex([1, -2 * p, p * p + q * q], 'z')} = 0$.`,
          fields: [set([`${p} + ${q}*i`, `${p} - ${q}*i`], `z = ${p} \\pm ${q === 1 ? '' : q}i`)],
          solution: [`$z = \\dfrac{${2 * p} \\pm \\sqrt{${4 * p * p} - ${4 * (p * p + q * q)}}}{2} = ${p} \\pm ${q === 1 ? '' : q}i$`],
          marks: 2,
        }
      }
      if (d === 3) {
        const n = r.pick([3, 4, 6])
        return {
          stem: `Find all solutions of $z^{${n}} = 1$, giving them in the form $\\text{cis}\\,\\theta$ with $-\\pi < \\theta \\le \\pi$. Enter the values of $\\theta$.`,
          fields: [set(Array.from({ length: n }, (_, k) => k).map((k) => (2 * k > n ? piStr(2 * (k - n), n) : piStr(2 * k, n))), Array.from({ length: n }, (_, k) => (2 * k > n ? piTex(2 * (k - n), n) : piTex(2 * k, n))).join(',\\ '))],
          solution: [`$z = \\text{cis}\\dfrac{2k\\pi}{${n}}$ for integer $k$; choose ${n} values in $(-\\pi, \\pi]$.`],
          marks: 2,
        }
      }
      const p = r.int(-3, 3)
      const q = r.int(1, 3)
      const s = r.nz(-4, 4)
      // (z - s)(z^2 - 2pz + p^2 + q^2)
      const c2 = -2 * p - s
      const c1 = p * p + q * q + 2 * p * s
      const c0 = -s * (p * p + q * q)
      return {
        stem: `$z = ${p} + ${q === 1 ? '' : q}i$ is a root of $${polyTex([1, c2, c1, c0], 'z')} = 0$. Find the other two roots.`,
        fields: [set([`${p} - ${q}*i`, `${s}`], `z = ${p} - ${q === 1 ? '' : q}i,\\ ${s}`)],
        solution: ['Real coefficients, so the conjugate is also a root.', `Quadratic factor: $z^2 ${sgn(-2 * p)}z + ${p * p + q * q}$.`, `Sum of roots $= ${-c2}$ gives the real root $${s}$.`],
        marks: 3,
      }
    },
  },
  {
    id: 'me2.cx.locus',
    skill: 'me2.cx.locus',
    make: (r, d) => {
      const a = r.int(-4, 4)
      const b = r.int(-4, 4)
      const rad = r.int(1, 4)
      if (d <= 2)
        return {
          stem: `Describe the locus of $z$ satisfying $|z ${a === 0 && b === 0 ? '' : `- (${cTex(new Q(a), new Q(b))})`}| = ${rad}$.`,
          fields: [mcq(r, [`Circle, centre $(${a}, ${b})$, radius ${rad}`, `Circle, centre $(${-a}, ${-b})$, radius ${rad}`, `Line through $(${a}, ${b})$`, `Circle, centre $(${a}, ${b})$, radius ${rad * rad}`])],
          solution: [`$|z - z_0| = r$ is a circle with centre $z_0$ and radius $r$.`],
          marks: 1,
        }
      const pairs: [number, number, number][] = [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
      ]
      const [x, y, m] = r.pick(pairs)
      return {
        stem: `$z$ lies on the circle $|z - (${x} + ${y}i)| = ${rad}$. Find the greatest and least values of $|z|$.`,
        fields: [num(m + rad, `${m + rad}`, { label: 'max |z| =' }), num(Math.abs(m - rad), `${Math.abs(m - rad)}`, { label: 'min |z| =' })],
        solution: [`The centre is ${m} units from the origin.`, `Max $= ${m} + ${rad}$, min $= ${m} - ${rad}$ (along the line through the origin and the centre).`],
        marks: 2,
      }
    },
  },
  // ───────────────────────── Further integration
  {
    id: 'me2.parts',
    skill: 'me2.int.parts',
    make: (r, d) => {
      const k = r.int(1, 3)
      const T: [string, string, string, string, number, number][] = [
        [`\\int_0^1 xe^{${k}x}\\,dx`, `exp(${k})*(1/${k} - 1/${k * k}) + 1/${k * k}`, `\\frac{(${k} - 1)e^{${k}} + 1}{${k * k}}`, `x*exp(${k}*x)`, 0, 1],
        ['\\int_0^{\\frac\\pi2} x\\cos x\\,dx', 'pi/2 - 1', '\\frac{\\pi}{2} - 1', 'x*cos(x)', 0, Math.PI / 2],
        ['\\int_0^{\\pi} x\\sin x\\,dx', 'pi', '\\pi', 'x*sin(x)', 0, Math.PI],
        ['\\int_1^e \\ln x\\,dx', '1', '1', 'log(x)', 1, Math.E],
        ['\\int_1^e x\\ln x\\,dx', '(e^2 + 1)/4', '\\frac{e^2 + 1}{4}', 'x*log(x)', 1, Math.E],
        ['\\int_0^1 x^2e^{x}\\,dx', 'e - 2', 'e - 2', 'x^2*exp(x)', 0, 1],
        ['\\int_0^{\\frac\\pi2} e^{x}\\sin x\\,dx', '(exp(pi/2) + 1)/2', '\\frac{e^{\\pi/2} + 1}{2}', 'exp(x)*sin(x)', 0, Math.PI / 2],
        ['\\int_0^1 \\tan^{-1}x\\,dx', 'pi/4 - log(2)/2', '\\frac{\\pi}{4} - \\frac12\\ln 2', 'atan(x)', 0, 1],
      ]
      const t = d <= 2 ? r.pick(T.slice(0, 4)) : r.pick(T.slice(3))
      return {
        stem: `Evaluate $\\displaystyle ${t[0]}$ exactly.`,
        fields: [num(t[1], t[2])],
        solution: ["$\\int uv'\\,dx = uv - \\int u'v\\,dx$. Choose $u$ to be the factor that simplifies when differentiated (LIATE).", `$= ${t[2]}$`],
        marks: d <= 2 ? 2 : 3,
        meta: { integrand: t[3], a: t[4], b: t[5] },
      }
    },
  },
  {
    id: 'me2.pf',
    skill: 'me2.int.pf',
    make: (r, d) => {
      if (d <= 2) {
        const p = r.int(1, 3)
        const q = r.int(p + 1, p + 3)
        const a = q + 1
        const b = a + r.int(1, 3)
        // ∫ 1/((x-p)(x-q)) = 1/(q-p) ln|(x-q)/(x-p)|
        const val = (1 / (q - p)) * (Math.log((b - q) / (b - p)) - Math.log((a - q) / (a - p)))
        return {
          stem: `Use partial fractions to evaluate $\\displaystyle\\int_{${a}}^{${b}} \\frac{dx}{(x - ${p})(x - ${q})}$. Give an exact answer.`,
          fields: [num(`(1/${q - p})*(log(${b - q}/${b - p}) - log(${a - q}/${a - p}))`, `\\frac{1}{${q - p}}\\ln\\frac{${(b - q) * (a - p)}}{${(b - p) * (a - q)}}`)],
          solution: [`$\\dfrac{1}{(x - ${p})(x - ${q})} = \\dfrac{1}{${q - p}}\\left(\\dfrac{1}{x - ${q}} - \\dfrac{1}{x - ${p}}\\right)$`, `$= \\dfrac{1}{${q - p}}\\left[\\ln\\left|\\dfrac{x - ${q}}{x - ${p}}\\right|\\right]_{${a}}^{${b}}$`],
          marks: 3,
          meta: { integrand: `1/((x-${p})*(x-${q}))`, a: a + val * 0, b },
        }
      }
      if (d === 3) {
        const b = r.int(1, 3)
        const c = r.int(1, 3)
        return {
          stem: `Evaluate $\\displaystyle\\int_{${-b}}^{${-b + c}} \\frac{dx}{x^2 ${sgn(2 * b, `${2 * b}x`)} + ${b * b + c * c}}$ by completing the square.`,
          fields: [num(`pi/(4*${c})`, `\\frac{\\pi}{${4 * c}}`)],
          solution: [`$x^2 + ${2 * b}x + ${b * b + c * c} = (x + ${b})^2 + ${c * c}$`, `$= \\left[\\dfrac{1}{${c}}\\tan^{-1}\\dfrac{x + ${b}}{${c}}\\right]_{${-b}}^{${-b + c}} = \\dfrac{\\pi}{${4 * c}}$`],
          marks: 3,
          meta: { integrand: `1/(x^2+${2 * b}*x+${b * b + c * c})`, a: -b, b: -b + c },
        }
      }
      const T: [string, string, string, string][] = [
        ['\\int_0^{\\frac\\pi2} \\frac{dx}{1 + \\sin x}', '1', '1', '1/(1+sin(x))'],
        ['\\int_0^{\\frac\\pi2} \\frac{dx}{2 + \\cos x}', 'pi/(3*sqrt(3))', '\\frac{\\pi}{3\\sqrt3}', '1/(2+cos(x))'],
        ['\\int_0^{\\frac\\pi2} \\frac{dx}{1 + \\sin x + \\cos x}', 'log(2)', '\\ln 2', '1/(1+sin(x)+cos(x))'],
      ]
      const t = r.pick(T)
      return {
        stem: `Use the substitution $t = \\tan\\frac{x}{2}$ to evaluate $\\displaystyle ${t[0]}$.`,
        fields: [num(t[1], t[2])],
        solution: ['$\\sin x = \\dfrac{2t}{1 + t^2}$, $\\cos x = \\dfrac{1 - t^2}{1 + t^2}$, $dx = \\dfrac{2\\,dt}{1 + t^2}$; limits $t = 0$ to $t = 1$.', `$= ${t[2]}$`],
        marks: 4,
        meta: { integrand: t[3], a: 0, b: Math.PI / 2 },
      }
    },
  },
  // ───────────────────────── Mechanics
  {
    id: 'me2.shm',
    skill: 'me2.mech.shm',
    make: (r, d) => {
      const n = r.int(1, 4)
      const a = r.int(1, 6)
      const c = d >= 3 ? r.nz(-4, 4) : 0
      // v^2 = n^2(a^2 - (x - c)^2) expanded
      const k0 = n * n * (a * a - c * c)
      const k1 = 2 * n * n * c
      const k2 = -n * n
      return {
        stem: `A particle moves so that $v^2 = ${polyTex([k2, k1, k0])}$. Show it moves in SHM, and find the centre, amplitude, period and maximum speed.`,
        fields: [num(c, `${c}`, { label: 'centre x =' }), num(a, `${a}`, { label: 'amplitude =' }), num(`2*pi/${n}`, piTex(2, n), { label: 'period =' }), num(n * a, `${n * a}`, { label: 'max speed =' })],
        solution: [`$v^2 = ${n * n}(${a * a} - (x ${sgn(-c)})^2)$, of the form $n^2(a^2 - (x - c)^2)$ with $n = ${n}$.`, `$\\ddot x = \\frac{d}{dx}\\left(\\tfrac12 v^2\\right) = -${n * n}(x ${sgn(-c)})$: SHM about $x = ${c}$.`, `Period $\\frac{2\\pi}{n} = ${piTex(2, n)}$, max speed $na = ${n * a}$.`],
        marks: 4,
      }
    },
  },
  {
    id: 'me2.resist',
    skill: 'me2.mech.res',
    make: (r, d) => {
      const m = r.int(1, 10)
      const k = r.pick([0.1, 0.2, 0.5, 2, 5])
      const g = 10
      if (d <= 2)
        return {
          stem: `A body of mass ${m} kg falls from rest under gravity ($g = 10$ m/s²) against air resistance of magnitude ${k}$v$ newtons. Find its terminal velocity.`,
          fields: [num(round((m * g) / k, 6), `${round((m * g) / k, 4)}\\text{ m/s}`)],
          solution: [`$m\\ddot x = mg - ${k}v$`, `Terminal velocity when $\\ddot x = 0$: $v_T = \\dfrac{mg}{${k}} = ${round((m * g) / k, 4)}$ m/s`],
          marks: 2,
        }
      if (d === 3) {
        const v0 = r.int(5, 30)
        const kk = r.pick([0.1, 0.2, 0.5])
        return {
          stem: `A boat moving at ${v0} m/s switches off its engine. Its motion is then $\\ddot x = -${kk}v$. How far does it travel before (theoretically) coming to rest?`,
          fields: [num(round(v0 / kk, 6), `${round(v0 / kk, 4)}\\text{ m}`)],
          solution: ['$v\\dfrac{dv}{dx} = -kv \\Rightarrow \\dfrac{dv}{dx} = -k$', `$v = ${v0} - ${kk}x$, so $v = 0$ when $x = ${round(v0 / kk, 4)}$ m.`],
          marks: 3,
        }
      }
      return {
        stem: `A body of mass ${m} kg falls from rest against air resistance ${k}$v^2$ newtons ($g = 10$ m/s²). Find the terminal velocity, exactly.`,
        fields: [num(`sqrt(${(m * g) / k})`, `\\sqrt{${round((m * g) / k, 4)}}\\text{ m/s}`)],
        solution: [`$m\\ddot x = mg - ${k}v^2 = 0 \\Rightarrow v_T = \\sqrt{\\dfrac{mg}{${k}}}$`],
        marks: 2,
      }
    },
  },
]

// keep helpers referenced for tree-shaking clarity
void exactTex
void tf
