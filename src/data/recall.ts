// Formula decks for Recall. Answers are checked by value (any equivalent form passes),
// and every card carries an independent check that scripts/selftest.ts verifies:
//   eq:    `value` equals `verify`
//   deriv: `value` is the derivative (in x) of `verify`
//   int:   the derivative (in x) of `value` is `verify`
import type { CourseId } from '../lib/types'

export type RCard = {
  id: string
  deck: string
  course: CourseId
  front: string // TeX shown with a blank, e.g. \dfrac{d}{dx}\tan x = \square
  back: string // the full fact, TeX
  kind: 'num' | 'expr' | 'antideriv' | 'self'
  value?: string // mathjs
  vars?: string[]
  verify?: string
  mode?: 'eq' | 'deriv' | 'int'
  hint?: string
}

export const DECKS: { id: string; name: string; blurb: string }[] = [
  { id: 'exact', name: 'Exact values', blurb: 'The 30°, 45°, 60° family' },
  { id: 'deriv', name: 'Derivatives', blurb: 'Standard derivatives on the reference sheet' },
  { id: 'int', name: 'Integrals', blurb: 'Standard integrals, including inverse trig' },
  { id: 'trig', name: 'Trig identities', blurb: 'Pythagorean, double angle, compound angle, t-formulae' },
  { id: 'alg', name: 'Algebra and logs', blurb: 'Roots of polynomials, log laws, discriminant' },
  { id: 'series', name: 'Series and finance', blurb: 'Arithmetic and geometric sequences, interest' },
  { id: 'stats', name: 'Statistics', blurb: 'Expected value, variance, binomial, normal' },
  { id: 'ext', name: 'Vectors, complex, mechanics', blurb: 'Extension 1 and 2 essentials' },
]

const d = (id: string, fn: string, fnTex: string, value: string, backTex: string, course: CourseId = 'MA', vars = ['x']): RCard => ({
  id: `deriv.${id}`,
  deck: 'deriv',
  course,
  front: `\\dfrac{d}{dx}\\left(${fnTex}\\right) = \\square`,
  back: `\\dfrac{d}{dx}\\left(${fnTex}\\right) = ${backTex}`,
  kind: 'expr',
  value,
  vars,
  verify: fn,
  mode: 'deriv',
})
const I = (id: string, integrand: string, inTex: string, value: string, backTex: string, course: CourseId = 'MA', vars = ['x']): RCard => ({
  id: `int.${id}`,
  deck: 'int',
  course,
  front: `\\displaystyle\\int ${inTex}\\,dx = \\square + C`,
  back: `\\displaystyle\\int ${inTex}\\,dx = ${backTex} + C`,
  kind: 'antideriv',
  value,
  vars,
  verify: integrand,
  mode: 'int',
})
const ex = (id: string, lhs: string, value: string, tex: string): RCard => ({
  id: `exact.${id}`,
  deck: 'exact',
  course: 'MA',
  front: `${lhs} = \\square`,
  back: `${lhs} = ${tex}`,
  kind: 'num',
  value,
})
const eq = (deck: string, id: string, course: CourseId, front: string, back: string, value: string, vars: string[], verify?: string, hint?: string): RCard => ({
  id: `${deck}.${id}`,
  deck,
  course,
  front,
  back,
  kind: 'expr',
  value,
  vars,
  verify,
  mode: verify ? 'eq' : undefined,
  hint,
})
const self = (deck: string, id: string, course: CourseId, front: string, back: string): RCard => ({ id: `${deck}.${id}`, deck, course, front, back, kind: 'self' })

export const CARDS: RCard[] = [
  // ── Exact values
  ex('sin30', '\\sin\\dfrac{\\pi}{6}', '1/2', '\\dfrac12'),
  ex('cos30', '\\cos\\dfrac{\\pi}{6}', 'sqrt(3)/2', '\\dfrac{\\sqrt3}{2}'),
  ex('tan30', '\\tan\\dfrac{\\pi}{6}', '1/sqrt(3)', '\\dfrac{1}{\\sqrt3}'),
  ex('sin45', '\\sin\\dfrac{\\pi}{4}', '1/sqrt(2)', '\\dfrac{1}{\\sqrt2}'),
  ex('tan45', '\\tan\\dfrac{\\pi}{4}', '1', '1'),
  ex('sin60', '\\sin\\dfrac{\\pi}{3}', 'sqrt(3)/2', '\\dfrac{\\sqrt3}{2}'),
  ex('cos60', '\\cos\\dfrac{\\pi}{3}', '1/2', '\\dfrac12'),
  ex('tan60', '\\tan\\dfrac{\\pi}{3}', 'sqrt(3)', '\\sqrt3'),
  ex('cos120', '\\cos\\dfrac{2\\pi}{3}', '-1/2', '-\\dfrac12'),
  ex('sin150', '\\sin\\dfrac{5\\pi}{6}', '1/2', '\\dfrac12'),
  ex('tan135', '\\tan\\dfrac{3\\pi}{4}', '-1', '-1'),
  ex('cos210', '\\cos\\dfrac{7\\pi}{6}', '-sqrt(3)/2', '-\\dfrac{\\sqrt3}{2}'),
  ex('sin300', '\\sin\\dfrac{5\\pi}{3}', '-sqrt(3)/2', '-\\dfrac{\\sqrt3}{2}'),
  ex('atan1', '\\tan^{-1} 1', 'pi/4', '\\dfrac{\\pi}{4}'),
  ex('asinhalf', '\\sin^{-1}\\dfrac12', 'pi/6', '\\dfrac{\\pi}{6}'),
  ex('acoshalf', '\\cos^{-1}\\left(-\\dfrac12\\right)', '2*pi/3', '\\dfrac{2\\pi}{3}'),

  // ── Derivatives
  d('pow', 'x^n', 'x^n', 'n*x^(n-1)', 'nx^{n-1}', 'MA', ['x', 'n']),
  d('exp', 'e^(a*x)', 'e^{ax}', 'a*e^(a*x)', 'ae^{ax}', 'MA', ['x', 'a']),
  d('ln', 'log(x)', '\\ln x', '1/x', '\\dfrac1x'),
  d('ax', 'a^x', 'a^x', 'a^x*log(a)', 'a^x\\ln a', 'MA', ['x', 'a']),
  d('loga', 'log(x)/log(a)', '\\log_a x', '1/(x*log(a))', '\\dfrac{1}{x\\ln a}', 'MA', ['x', 'a']),
  d('sin', 'sin(a*x)', '\\sin ax', 'a*cos(a*x)', 'a\\cos ax', 'MA', ['x', 'a']),
  d('cos', 'cos(a*x)', '\\cos ax', '-a*sin(a*x)', '-a\\sin ax', 'MA', ['x', 'a']),
  d('tan', 'tan(a*x)', '\\tan ax', 'a*sec(a*x)^2', 'a\\sec^2 ax', 'MA', ['x', 'a']),
  d('asin', 'asin(x/a)', '\\sin^{-1}\\dfrac{x}{a}', '1/sqrt(a^2-x^2)', '\\dfrac{1}{\\sqrt{a^2-x^2}}', 'ME1', ['x', 'a']),
  d('acos', 'acos(x/a)', '\\cos^{-1}\\dfrac{x}{a}', '-1/sqrt(a^2-x^2)', '-\\dfrac{1}{\\sqrt{a^2-x^2}}', 'ME1', ['x', 'a']),
  d('atan', 'atan(x/a)', '\\tan^{-1}\\dfrac{x}{a}', 'a/(a^2+x^2)', '\\dfrac{a}{a^2+x^2}', 'ME1', ['x', 'a']),
  d('sqrt', 'sqrt(x)', '\\sqrt x', '1/(2*sqrt(x))', '\\dfrac{1}{2\\sqrt x}'),
  d('recip', '1/x', '\\dfrac1x', '-1/x^2', '-\\dfrac{1}{x^2}'),
  self('deriv', 'product', 'MA', '\\dfrac{d}{dx}(uv) = \\square', "\\dfrac{d}{dx}(uv) = u'v + uv'"),
  self('deriv', 'quotient', 'MA', '\\dfrac{d}{dx}\\left(\\dfrac uv\\right) = \\square', "\\dfrac{d}{dx}\\left(\\dfrac uv\\right) = \\dfrac{u'v - uv'}{v^2}"),
  self('deriv', 'chain', 'MA', '\\dfrac{d}{dx}f(g(x)) = \\square', "\\dfrac{d}{dx}f(g(x)) = f'(g(x))\\,g'(x)"),
  self('deriv', 'fp', 'MA', "f'(x) = \\square \\quad\\text{(first principles)}", "f'(x) = \\lim_{h\\to0}\\dfrac{f(x+h)-f(x)}{h}"),

  // ── Integrals
  I('pow', 'x^n', 'x^n', 'x^(n+1)/(n+1)', '\\dfrac{x^{n+1}}{n+1}', 'MA', ['x', 'n']),
  I('exp', 'e^(a*x)', 'e^{ax}', 'e^(a*x)/a', '\\dfrac1a e^{ax}', 'MA', ['x', 'a']),
  I('recip', '1/x', '\\dfrac1x', 'log(abs(x))', '\\ln|x|'),
  I('ax', 'a^x', 'a^x', 'a^x/log(a)', '\\dfrac{a^x}{\\ln a}', 'MA', ['x', 'a']),
  I('sin', 'sin(a*x)', '\\sin ax', '-cos(a*x)/a', '-\\dfrac1a\\cos ax', 'MA', ['x', 'a']),
  I('cos', 'cos(a*x)', '\\cos ax', 'sin(a*x)/a', '\\dfrac1a\\sin ax', 'MA', ['x', 'a']),
  I('sec2', 'sec(a*x)^2', '\\sec^2 ax', 'tan(a*x)/a', '\\dfrac1a\\tan ax', 'MA', ['x', 'a']),
  I('asin', '1/sqrt(a^2-x^2)', '\\dfrac{1}{\\sqrt{a^2-x^2}}', 'asin(x/a)', '\\sin^{-1}\\dfrac xa', 'ME1', ['x', 'a']),
  I('atan', '1/(a^2+x^2)', '\\dfrac{1}{a^2+x^2}', 'atan(x/a)/a', '\\dfrac1a\\tan^{-1}\\dfrac xa', 'ME1', ['x', 'a']),
  I('acos', '-1/sqrt(a^2-x^2)', '\\dfrac{-1}{\\sqrt{a^2-x^2}}', 'acos(x/a)', '\\cos^{-1}\\dfrac xa', 'ME1', ['x', 'a']),
  I('lin', '(a*x+b)^n', '(ax+b)^n', '(a*x+b)^(n+1)/(a*(n+1))', '\\dfrac{(ax+b)^{n+1}}{a(n+1)}', 'MA', ['x', 'a', 'b', 'n']),
  I('sin2', 'sin(x)^2', '\\sin^2 x', 'x/2 - sin(2*x)/4', '\\dfrac x2 - \\dfrac14\\sin 2x', 'ME1'),
  I('cos2', 'cos(x)^2', '\\cos^2 x', 'x/2 + sin(2*x)/4', '\\dfrac x2 + \\dfrac14\\sin 2x', 'ME1'),
  self('int', 'log', 'MA', "\\displaystyle\\int \\dfrac{f'(x)}{f(x)}\\,dx = \\square", "\\displaystyle\\int \\dfrac{f'(x)}{f(x)}\\,dx = \\ln|f(x)| + C"),
  self('int', 'parts', 'ME2', '\\displaystyle\\int u\\,dv = \\square', '\\displaystyle\\int u\\,dv = uv - \\int v\\,du'),
  self('int', 'trap', 'MA', '\\displaystyle\\int_a^b f(x)\\,dx \\approx \\square\\quad\\text{(trapezoidal rule)}', '\\dfrac{b-a}{2n}\\Big[f(x_0) + 2\\big(f(x_1)+\\dots+f(x_{n-1})\\big) + f(x_n)\\Big]'),
  self('int', 'vol', 'ME1', 'V = \\square\\quad\\text{(rotate } y=f(x) \\text{ about the } x\\text{-axis)}', 'V = \\pi\\displaystyle\\int_a^b y^2\\,dx'),

  // ── Trig identities
  eq('trig', 'pyth', 'MA', '\\sin^2 x + \\cos^2 x = \\square', '\\sin^2 x + \\cos^2 x = 1', '1', ['x'], 'sin(x)^2+cos(x)^2'),
  eq('trig', 'pyth2', 'MA', '1 + \\tan^2 x = \\square', '1 + \\tan^2 x = \\sec^2 x', 'sec(x)^2', ['x'], '1+tan(x)^2'),
  eq('trig', 'pyth3', 'MA', '1 + \\cot^2 x = \\square', '1 + \\cot^2 x = \\operatorname{cosec}^2 x', '1/sin(x)^2', ['x'], '1+cot(x)^2'),
  eq('trig', 'sin2', 'ME1', '\\sin 2x = \\square', '\\sin 2x = 2\\sin x\\cos x', '2*sin(x)*cos(x)', ['x'], 'sin(2*x)'),
  eq('trig', 'cos2a', 'ME1', '\\cos 2x = \\square \\quad\\text{(in } \\sin x\\text{ only)}', '\\cos 2x = 1 - 2\\sin^2 x', '1-2*sin(x)^2', ['x'], 'cos(2*x)'),
  eq('trig', 'cos2b', 'ME1', '\\cos 2x = \\square \\quad\\text{(in } \\cos x\\text{ only)}', '\\cos 2x = 2\\cos^2 x - 1', '2*cos(x)^2-1', ['x'], 'cos(2*x)'),
  eq('trig', 'tan2', 'ME1', '\\tan 2x = \\square', '\\tan 2x = \\dfrac{2\\tan x}{1-\\tan^2 x}', '2*tan(x)/(1-tan(x)^2)', ['x'], 'tan(2*x)'),
  eq('trig', 'sinab', 'ME1', '\\sin(x+y) = \\square', '\\sin(x+y) = \\sin x\\cos y + \\cos x\\sin y', 'sin(x)*cos(y)+cos(x)*sin(y)', ['x', 'y'], 'sin(x+y)'),
  eq('trig', 'cosab', 'ME1', '\\cos(x+y) = \\square', '\\cos(x+y) = \\cos x\\cos y - \\sin x\\sin y', 'cos(x)*cos(y)-sin(x)*sin(y)', ['x', 'y'], 'cos(x+y)'),
  eq('trig', 'cosamb', 'ME1', '\\cos(x-y) = \\square', '\\cos(x-y) = \\cos x\\cos y + \\sin x\\sin y', 'cos(x)*cos(y)+sin(x)*sin(y)', ['x', 'y'], 'cos(x-y)'),
  eq('trig', 'tanab', 'ME1', '\\tan(x+y) = \\square', '\\tan(x+y) = \\dfrac{\\tan x + \\tan y}{1 - \\tan x\\tan y}', '(tan(x)+tan(y))/(1-tan(x)*tan(y))', ['x', 'y'], 'tan(x+y)'),
  eq('trig', 'tsin', 'ME1', '\\sin x = \\square \\quad\\text{where } t = \\tan\\tfrac x2', '\\sin x = \\dfrac{2t}{1+t^2}', '2*t/(1+t^2)', ['t'], 'sin(2*atan(t))'),
  eq('trig', 'tcos', 'ME1', '\\cos x = \\square \\quad\\text{where } t = \\tan\\tfrac x2', '\\cos x = \\dfrac{1-t^2}{1+t^2}', '(1-t^2)/(1+t^2)', ['t'], 'cos(2*atan(t))'),
  eq('trig', 'ttan', 'ME1', '\\tan x = \\square \\quad\\text{where } t = \\tan\\tfrac x2', '\\tan x = \\dfrac{2t}{1-t^2}', '2*t/(1-t^2)', ['t'], 'tan(2*atan(t))'),
  eq('trig', 'sinsq', 'ME1', '\\sin^2 x = \\square \\quad\\text{(in } \\cos 2x\\text{)}', '\\sin^2 x = \\tfrac12(1 - \\cos 2x)', '(1-cos(2*x))/2', ['x'], 'sin(x)^2'),
  eq('trig', 'aux', 'ME1', 'a\\sin x + b\\cos x = R\\sin(x+\\alpha), \\quad R = \\square', 'R = \\sqrt{a^2+b^2}', 'sqrt(a^2+b^2)', ['a', 'b']),
  self('trig', 'prod', 'ME1', '\\cos A\\cos B = \\square', '\\cos A\\cos B = \\tfrac12\\big[\\cos(A-B) + \\cos(A+B)\\big]'),
  self('trig', 'sine', 'MA', '\\dfrac{a}{\\sin A} = \\square \\quad\\text{(sine rule)}', '\\dfrac{a}{\\sin A} = \\dfrac{b}{\\sin B} = \\dfrac{c}{\\sin C}'),
  eq('trig', 'cosine', 'MA', 'c^2 = \\square \\quad\\text{(cosine rule)}', 'c^2 = a^2 + b^2 - 2ab\\cos C', 'a^2+b^2-2*a*b*cos(C)', ['a', 'b', 'C']),
  eq('trig', 'area', 'MA', 'A = \\square \\quad\\text{(area of a triangle, sides } a, b\\text{, included angle } C)', 'A = \\tfrac12 ab\\sin C', 'a*b*sin(C)/2', ['a', 'b', 'C']),
  eq('trig', 'arc', 'MA', 'l = \\square \\quad\\text{(arc length, radius } r\\text{, angle } \\theta)', 'l = r\\theta', 'r*theta', ['r', 'theta']),
  eq('trig', 'sector', 'MA', 'A = \\square \\quad\\text{(sector area)}', 'A = \\tfrac12 r^2\\theta', 'r^2*theta/2', ['r', 'theta']),

  // ── Algebra and logs
  eq('alg', 'disc', 'MA', '\\Delta = \\square \\quad\\text{for } ax^2+bx+c', '\\Delta = b^2 - 4ac', 'b^2-4*a*c', ['a', 'b', 'c']),
  self('alg', 'quad', 'MA', 'x = \\square \\quad\\text{solves } ax^2+bx+c=0', 'x = \\dfrac{-b \\pm \\sqrt{b^2-4ac}}{2a}'),
  eq('alg', 'sum2', 'MA', '\\alpha + \\beta = \\square \\quad\\text{for } ax^2+bx+c=0', '\\alpha + \\beta = -\\dfrac ba', '-b/a', ['a', 'b']),
  eq('alg', 'prod2', 'MA', '\\alpha\\beta = \\square \\quad\\text{for } ax^2+bx+c=0', '\\alpha\\beta = \\dfrac ca', 'c/a', ['a', 'c']),
  eq('alg', 'sum3', 'ME1', '\\alpha+\\beta+\\gamma = \\square \\quad\\text{for } ax^3+bx^2+cx+d=0', '\\alpha+\\beta+\\gamma = -\\dfrac ba', '-b/a', ['a', 'b']),
  eq('alg', 'pair3', 'ME1', '\\alpha\\beta+\\beta\\gamma+\\gamma\\alpha = \\square \\quad\\text{for } ax^3+bx^2+cx+d=0', '\\alpha\\beta+\\beta\\gamma+\\gamma\\alpha = \\dfrac ca', 'c/a', ['a', 'c']),
  eq('alg', 'prod3', 'ME1', '\\alpha\\beta\\gamma = \\square \\quad\\text{for } ax^3+bx^2+cx+d=0', '\\alpha\\beta\\gamma = -\\dfrac da', '-d/a', ['a', 'd']),
  eq('alg', 'logprod', 'MA', '\\log_a x + \\log_a y = \\square', '\\log_a x + \\log_a y = \\log_a(xy)', 'log(x*y)/log(a)', ['a', 'x', 'y'], 'log(x)/log(a)+log(y)/log(a)'),
  eq('alg', 'logpow', 'MA', '\\log_a x^n = \\square', '\\log_a x^n = n\\log_a x', 'n*log(x)/log(a)', ['a', 'x', 'n'], 'log(x^n)/log(a)'),
  eq('alg', 'base', 'MA', '\\log_a x = \\square \\quad\\text{(change of base to } b)', '\\log_a x = \\dfrac{\\log_b x}{\\log_b a}', 'log(x)/log(a)', ['a', 'x']),
  eq('alg', 'aloga', 'MA', 'a^{\\log_a x} = \\square', 'a^{\\log_a x} = x', 'x', ['a', 'x'], 'a^(log(x)/log(a))'),
  eq('alg', 'ncr', 'ME1', '\\displaystyle\\binom nr = \\square', '\\displaystyle\\binom nr = \\dfrac{n!}{r!\\,(n-r)!}', 'n!/(r!*(n-r)!)', ['n', 'r']),

  // ── Series and finance
  eq('series', 'apn', 'MA', 'T_n = \\square \\quad\\text{(arithmetic)}', 'T_n = a + (n-1)d', 'a+(n-1)*d', ['a', 'n', 'd']),
  eq('series', 'aps', 'MA', 'S_n = \\square \\quad\\text{(arithmetic, using } a, d)', 'S_n = \\dfrac n2\\big[2a + (n-1)d\\big]', 'n/2*(2*a+(n-1)*d)', ['a', 'n', 'd']),
  eq('series', 'apsl', 'MA', 'S_n = \\square \\quad\\text{(arithmetic, first term } a\\text{, last term } l)', 'S_n = \\dfrac n2(a + l)', 'n/2*(a+l)', ['a', 'n', 'l']),
  eq('series', 'gpn', 'MA', 'T_n = \\square \\quad\\text{(geometric)}', 'T_n = ar^{n-1}', 'a*r^(n-1)', ['a', 'r', 'n']),
  eq('series', 'gps', 'MA', 'S_n = \\square \\quad\\text{(geometric)}', 'S_n = \\dfrac{a(r^n - 1)}{r-1}', 'a*(r^n-1)/(r-1)', ['a', 'r', 'n']),
  eq('series', 'inf', 'MA', 'S_\\infty = \\square \\quad (|r|<1)', 'S_\\infty = \\dfrac{a}{1-r}', 'a/(1-r)', ['a', 'r']),
  eq('series', 'ci', 'MA', 'A = \\square \\quad\\text{(compound interest, rate } r\\text{ per period, } n\\text{ periods)}', 'A = P(1+r)^n', 'P*(1+r)^n', ['P', 'r', 'n']),
  eq('series', 'fv', 'MA', 'FV = \\square \\quad\\text{(annuity: } \\$1\\text{ invested each period)}', 'FV = \\dfrac{(1+r)^n - 1}{r}', '((1+r)^n-1)/r', ['r', 'n']),

  // ── Statistics
  self('stats', 'ex', 'MA', 'E(X) = \\square', 'E(X) = \\sum x\\,P(X=x)'),
  self('stats', 'var', 'MA', '\\operatorname{Var}(X) = \\square \\quad\\text{(shortcut form)}', '\\operatorname{Var}(X) = E(X^2) - \\big[E(X)\\big]^2'),
  eq('stats', 'z', 'MA', 'z = \\square', 'z = \\dfrac{x-\\mu}{\\sigma}', '(x-mu)/sigma', ['x', 'mu', 'sigma']),
  eq('stats', 'bern', 'ME1', '\\operatorname{Var}(X) = \\square \\quad\\text{(Bernoulli, success prob } p)', '\\operatorname{Var}(X) = p(1-p)', 'p*(1-p)', ['p']),
  eq('stats', 'binE', 'ME1', 'E(X) = \\square \\quad X\\sim B(n,p)', 'E(X) = np', 'n*p', ['n', 'p']),
  eq('stats', 'binV', 'ME1', '\\operatorname{Var}(X) = \\square \\quad X\\sim B(n,p)', '\\operatorname{Var}(X) = np(1-p)', 'n*p*(1-p)', ['n', 'p']),
  self('stats', 'binP', 'ME1', 'P(X = r) = \\square \\quad X\\sim B(n,p)', 'P(X=r) = \\binom nr p^r (1-p)^{n-r}'),
  eq('stats', 'phat', 'ME1', '\\sigma_{\\hat p} = \\square \\quad\\text{(sample proportion)}', '\\sigma_{\\hat p} = \\sqrt{\\dfrac{p(1-p)}{n}}', 'sqrt(p*(1-p)/n)', ['p', 'n']),
  self('stats', 'union', 'MA', 'P(A\\cup B) = \\square', 'P(A\\cup B) = P(A) + P(B) - P(A\\cap B)'),
  self('stats', 'cond', 'MA', 'P(A\\mid B) = \\square', 'P(A\\mid B) = \\dfrac{P(A\\cap B)}{P(B)}'),
  self('stats', 'pdf', 'MA', '\\text{For a pdf } f(x):\\ \\displaystyle\\int_{-\\infty}^{\\infty} f(x)\\,dx = \\square', '\\displaystyle\\int_{-\\infty}^{\\infty} f(x)\\,dx = 1'),

  // ── Vectors, complex numbers, mechanics
  eq('ext', 'mag', 'ME1', '\\left|x\\,\\underset{\\sim}{i} + y\\,\\underset{\\sim}{j}\\right| = \\square', '\\left|x\\,\\underset{\\sim}{i} + y\\,\\underset{\\sim}{j}\\right| = \\sqrt{x^2+y^2}', 'sqrt(x^2+y^2)', ['x', 'y']),
  self('ext', 'dot', 'ME1', '\\underset{\\sim}{a}\\cdot\\underset{\\sim}{b} = \\square \\quad\\text{(angle form)}', '\\underset{\\sim}{a}\\cdot\\underset{\\sim}{b} = |\\underset{\\sim}{a}||\\underset{\\sim}{b}|\\cos\\theta'),
  self('ext', 'proj', 'ME1', '\\operatorname{proj}_{\\underset{\\sim}{b}}\\underset{\\sim}{a} = \\square', '\\operatorname{proj}_{\\underset{\\sim}{b}}\\underset{\\sim}{a} = \\dfrac{\\underset{\\sim}{a}\\cdot\\underset{\\sim}{b}}{\\underset{\\sim}{b}\\cdot\\underset{\\sim}{b}}\\,\\underset{\\sim}{b}'),
  self('ext', 'proj2', 'ME1', 'x(t),\\ y(t) = \\square \\quad\\text{(projectile from origin, speed } V\\text{, angle } \\theta)', 'x = Vt\\cos\\theta,\\quad y = Vt\\sin\\theta - \\tfrac12 gt^2'),
  self('ext', 'acc', 'ME1', '\\ddot x = \\square \\quad\\text{(in terms of } v \\text{ and } x)', '\\ddot x = \\dfrac{d}{dx}\\left(\\tfrac12 v^2\\right) = v\\dfrac{dv}{dx}'),
  eq('ext', 'shm', 'ME2', 'v^2 = \\square \\quad\\text{(SHM, amplitude } a\\text{, centre } 0)', 'v^2 = n^2(a^2 - x^2)', 'n^2*(a^2-x^2)', ['n', 'a', 'x']),
  self('ext', 'shm2', 'ME2', '\\ddot x = \\square \\quad\\text{(SHM about } x=c)', '\\ddot x = -n^2(x - c)'),
  self('ext', 'demoivre', 'ME2', '(\\cos\\theta + i\\sin\\theta)^n = \\square', '(\\cos\\theta + i\\sin\\theta)^n = \\cos n\\theta + i\\sin n\\theta'),
  self('ext', 'euler', 'ME2', 'e^{i\\theta} = \\square', 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta'),
  eq('ext', 'mod', 'ME2', '|x + iy| = \\square', '|x+iy| = \\sqrt{x^2+y^2}', 'sqrt(x^2+y^2)', ['x', 'y']),
  self('ext', 'conj', 'ME2', 'z\\bar z = \\square', 'z\\bar z = |z|^2'),
  self('ext', 'line', 'ME2', '\\text{Vector equation of a line through } \\underset{\\sim}{a} \\text{ parallel to } \\underset{\\sim}{b}: \\ \\square', '\\underset{\\sim}{r} = \\underset{\\sim}{a} + \\lambda\\underset{\\sim}{b}'),
]

export const cardById = new Map(CARDS.map((c) => [c.id, c]))
