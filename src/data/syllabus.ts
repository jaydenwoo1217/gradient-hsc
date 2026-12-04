// Syllabus map for the NSW 2024 Stage 6 Mathematics syllabuses
// (Mathematics Advanced, Extension 1, Extension 2; first HSC exam 2027).
// Focus areas follow NESA's published structure. Skill descriptions are
// paraphrased summaries written for this app, not NESA text.
import type { CourseId } from '../lib/types'

export type FocusArea = { id: string; course: CourseId; year: 11 | 12; name: string }
export type Skill = {
  id: string
  area: string
  name: string
  desc: string
  weight?: number // relative exam weight (default 1)
  pre?: string[] // prerequisite skills
}

// HSC exam specifications (NESA, 2024 syllabuses): Section I is 10 multiple-choice marks.
export const COURSES: Record<CourseId, { name: string; short: string; examMarks: number; examMins: number; items: string; includes: CourseId[] }> = {
  MA: { name: 'Mathematics Advanced', short: 'Advanced (2U)', examMarks: 100, examMins: 180, items: 'Section I: 10 MCQ · Section II: 90 marks, 37–42 items', includes: ['MA'] },
  ME1: { name: 'Mathematics Extension 1', short: 'Extension 1 (3U)', examMarks: 70, examMins: 120, items: 'Section I: 10 MCQ · Section II: 60 marks, 23–28 items', includes: ['MA', 'ME1'] },
  ME2: { name: 'Mathematics Extension 2', short: 'Extension 2 (4U)', examMarks: 100, examMins: 180, items: 'Section I: 10 MCQ · Section II: 90 marks, 37–42 items', includes: ['MA', 'ME1', 'ME2'] },
}

export const AREAS: FocusArea[] = [
  // Mathematics Advanced — Year 11
  { id: 'ma.fn', course: 'MA', year: 11, name: 'Working with functions' },
  { id: 'ma.trig', course: 'MA', year: 11, name: 'Trigonometry and measure of angles' },
  { id: 'ma.trid', course: 'MA', year: 11, name: 'Trigonometric identities and equations' },
  { id: 'ma.diff', course: 'MA', year: 11, name: 'Introduction to differentiation' },
  { id: 'ma.exp', course: 'MA', year: 11, name: 'Exponential and logarithmic functions' },
  { id: 'ma.tf', course: 'MA', year: 11, name: 'Graph transformations' },
  { id: 'ma.prob', course: 'MA', year: 11, name: 'Probability and data' },
  // Mathematics Advanced — Year 12
  { id: 'ma.ftm', course: 'MA', year: 12, name: 'Further graph transformations and modelling' },
  { id: 'ma.seq', course: 'MA', year: 12, name: 'Sequences and series' },
  { id: 'ma.dc', course: 'MA', year: 12, name: 'Differential calculus' },
  { id: 'ma.int', course: 'MA', year: 12, name: 'Integral calculus' },
  { id: 'ma.app', course: 'MA', year: 12, name: 'Applications of calculus' },
  { id: 'ma.rv', course: 'MA', year: 12, name: 'Random variables' },
  { id: 'ma.fin', course: 'MA', year: 12, name: 'Financial mathematics' },
  // Extension 1 — Year 11
  { id: 'me1.fn', course: 'ME1', year: 11, name: 'Further work with functions' },
  { id: 'me1.poly', course: 'ME1', year: 11, name: 'Polynomials' },
  { id: 'me1.trig', course: 'ME1', year: 11, name: 'Further trigonometry' },
  { id: 'me1.pc', course: 'ME1', year: 11, name: 'Permutations and combinations' },
  { id: 'me1.bin', course: 'ME1', year: 11, name: 'The binomial theorem' },
  // Extension 1 — Year 12
  { id: 'me1.ind', course: 'ME1', year: 12, name: 'Proof by mathematical induction' },
  { id: 'me1.vec', course: 'ME1', year: 12, name: 'Introduction to vectors' },
  { id: 'me1.itf', course: 'ME1', year: 12, name: 'Inverse trigonometric functions' },
  { id: 'me1.fcs', course: 'ME1', year: 12, name: 'Further calculus skills' },
  { id: 'me1.fac', course: 'ME1', year: 12, name: 'Further applications of calculus' },
  { id: 'me1.bd', course: 'ME1', year: 12, name: 'Binomial distribution and sampling distribution of the mean' },
  // Extension 2 — Year 12
  { id: 'me2.proof', course: 'ME2', year: 12, name: 'The nature of proof' },
  { id: 'me2.vec', course: 'ME2', year: 12, name: 'Further work with vectors' },
  { id: 'me2.cx', course: 'ME2', year: 12, name: 'Introduction to complex numbers' },
  { id: 'me2.int', course: 'ME2', year: 12, name: 'Further integration' },
  { id: 'me2.mech', course: 'ME2', year: 12, name: 'Applications of calculus to mechanics' },
]

export const SKILLS: Skill[] = [
  // ── MA Y11: Working with functions
  { id: 'ma.fn.surds', area: 'ma.fn', name: 'Index laws and surds', desc: 'Simplify using index laws; simplify and rationalise surds.' },
  { id: 'ma.fn.quad', area: 'ma.fn', name: 'Solving quadratics', desc: 'Factorise, complete the square, quadratic formula.', weight: 1.3 },
  { id: 'ma.fn.disc', area: 'ma.fn', name: 'The discriminant', desc: 'Use Δ = b² − 4ac to decide the number of real roots.', pre: ['ma.fn.quad'] },
  { id: 'ma.fn.lines', area: 'ma.fn', name: 'Linear functions', desc: 'Gradient, forms of a line, parallel and perpendicular lines.' },
  { id: 'ma.fn.domain', area: 'ma.fn', name: 'Domain, range and notation', desc: 'Function notation, natural domain and range, vertical line test.' },
  { id: 'ma.fn.comp', area: 'ma.fn', name: 'Composite, even and odd functions', desc: 'Form f(g(x)); test for even/odd symmetry.', pre: ['ma.fn.domain'] },
  { id: 'ma.fn.sim', area: 'ma.fn', name: 'Simultaneous equations', desc: 'Linear–quadratic and quadratic–quadratic intersections.', pre: ['ma.fn.quad'] },
  { id: 'ma.fn.abs', area: 'ma.fn', name: 'Absolute value', desc: 'Graph |ax + b|; solve absolute value equations.' },
  { id: 'ma.fn.circ', area: 'ma.fn', name: 'Circles and hyperbolas', desc: 'Centre/radius by completing the square; reciprocal functions y = k/x.' },
  { id: 'ma.fn.var', area: 'ma.fn', name: 'Direct and inverse variation', desc: 'Model with y = kxⁿ and y = k/xⁿ.' },
  // ── MA Y11: Trigonometry and measure of angles
  { id: 'ma.trig.exact', area: 'ma.trig', name: 'Exact values and ASTC', desc: 'Exact trig ratios for special angles in all quadrants.' },
  { id: 'ma.trig.rules', area: 'ma.trig', name: 'Sine and cosine rules', desc: 'Non-right triangles, including the ambiguous case.', weight: 1.2 },
  { id: 'ma.trig.area', area: 'ma.trig', name: 'Area of a triangle', desc: 'Area = ½ab sin C.' },
  { id: 'ma.trig.rad', area: 'ma.trig', name: 'Radians, arcs and sectors', desc: 'Convert degrees/radians; arc length l = rθ, sector area ½r²θ.' },
  // ── MA Y11: Trig identities and equations
  { id: 'ma.trid.ident', area: 'ma.trid', name: 'Trigonometric identities', desc: 'Reciprocal ratios and Pythagorean identities.', pre: ['ma.trig.exact'] },
  { id: 'ma.trid.eqn', area: 'ma.trid', name: 'Solving trigonometric equations', desc: 'Solve trig equations within a given domain.', pre: ['ma.trig.exact'], weight: 1.3 },
  // ── MA Y11: Introduction to differentiation
  { id: 'ma.diff.fp', area: 'ma.diff', name: 'First principles', desc: 'Derivative as a limit of the gradient of a secant.' },
  { id: 'ma.diff.rules', area: 'ma.diff', name: 'Power, product, quotient, chain rules', desc: 'Differentiate using the standard rules.', weight: 1.5 },
  { id: 'ma.diff.tan', area: 'ma.diff', name: 'Tangents and normals', desc: 'Equations of tangents and normals to curves.', pre: ['ma.diff.rules', 'ma.fn.lines'] },
  { id: 'ma.diff.rate', area: 'ma.diff', name: 'Rates of change', desc: 'Average and instantaneous rates of change; displacement and velocity.' },
  // ── MA Y11: Exponential and logarithmic functions
  { id: 'ma.exp.laws', area: 'ma.exp', name: 'Logarithm laws', desc: 'Evaluate and simplify with log laws; change of base.' },
  { id: 'ma.exp.solve', area: 'ma.exp', name: 'Exponential equations', desc: 'Solve equations using logarithms, including quadratic-type.', pre: ['ma.exp.laws'] },
  { id: 'ma.exp.diff', area: 'ma.exp', name: 'Derivatives of eˣ and ln x', desc: 'Differentiate exponential and logarithmic functions.', pre: ['ma.diff.rules'] },
  // ── MA Y11: Graph transformations
  { id: 'ma.tf.trans', area: 'ma.tf', name: 'Transformations y = kf(a(x + b)) + c', desc: 'Dilations, reflections and translations of graphs.', weight: 1.2 },
  // ── MA Y11: Probability and data
  { id: 'ma.prob.rules', area: 'ma.prob', name: 'Probability rules', desc: 'Set notation, Venn diagrams, addition rule, complements, two-way tables.' },
  { id: 'ma.prob.cond', area: 'ma.prob', name: 'Conditional probability and independence', desc: 'P(A|B) and independent events.', pre: ['ma.prob.rules'] },
  { id: 'ma.prob.stats', area: 'ma.prob', name: 'Data and relative frequency', desc: 'Frequency tables, cumulative frequency, quartiles, relative frequency as probability.' },
  // ── MA Y12: Further graph transformations and modelling
  { id: 'ma.ftm.trig', area: 'ma.ftm', name: 'Transformed trig graphs', desc: 'Amplitude, period, phase and centre of y = k sin(a(x + b)) + c.', pre: ['ma.tf.trans'] },
  { id: 'ma.ftm.log', area: 'ma.ftm', name: 'Logarithmic scales', desc: 'Decibels, Richter scale, pH and other log-scale models.', pre: ['ma.exp.laws'] },
  // ── MA Y12: Sequences and series
  { id: 'ma.seq.ap', area: 'ma.seq', name: 'Arithmetic sequences and series', desc: 'nth term and sum of an AP.' },
  { id: 'ma.seq.gp', area: 'ma.seq', name: 'Geometric sequences and series', desc: 'nth term, sum and limiting sum of a GP.', weight: 1.2 },
  // ── MA Y12: Differential calculus
  { id: 'ma.dc.trig', area: 'ma.dc', name: 'Derivatives of trig functions', desc: 'Differentiate sin, cos, tan with the standard rules.', pre: ['ma.diff.rules'] },
  { id: 'ma.dc.curve', area: 'ma.dc', name: 'Stationary points and curve sketching', desc: 'Stationary points, nature, concavity and inflection.', pre: ['ma.diff.rules'], weight: 1.5 },
  // ── MA Y12: Integral calculus
  { id: 'ma.int.anti', area: 'ma.int', name: 'Antiderivatives', desc: 'Indefinite integrals of polynomials, exponentials, trig and 1/x.', pre: ['ma.diff.rules'], weight: 1.3 },
  { id: 'ma.int.def', area: 'ma.int', name: 'Definite integrals', desc: 'Evaluate definite integrals; properties of integrals.', pre: ['ma.int.anti'] },
  { id: 'ma.int.area', area: 'ma.int', name: 'Areas', desc: 'Area under and between curves, including signed areas.', pre: ['ma.int.def'], weight: 1.3 },
  { id: 'ma.int.trap', area: 'ma.int', name: 'Trapezoidal rule', desc: 'Approximate definite integrals.' },
  // ── MA Y12: Applications of calculus
  { id: 'ma.app.opt', area: 'ma.app', name: 'Optimisation', desc: 'Maximise and minimise in practical problems.', pre: ['ma.dc.curve'], weight: 1.4 },
  { id: 'ma.app.motion', area: 'ma.app', name: 'Motion in a straight line', desc: 'Displacement, velocity, acceleration via calculus.', pre: ['ma.diff.rules'], weight: 1.2 },
  { id: 'ma.app.growth', area: 'ma.app', name: 'Exponential growth and decay', desc: 'Models of the form N = N₀e^{kt}.', pre: ['ma.exp.solve'] },
  // ── MA Y12: Random variables
  { id: 'ma.rv.drv', area: 'ma.rv', name: 'Discrete random variables', desc: 'Probability distributions, E(X), Var(X).' },
  { id: 'ma.rv.crv', area: 'ma.rv', name: 'Continuous random variables', desc: 'PDFs, CDFs, median and quartiles, E(X) and Var(X) by integration.', pre: ['ma.int.def'], weight: 1.2 },
  { id: 'ma.rv.norm', area: 'ma.rv', name: 'The normal distribution', desc: 'z-scores, empirical rule and normal probabilities.', weight: 1.2 },
  // ── MA Y12: Financial mathematics
  { id: 'ma.fin.loan', area: 'ma.fin', name: 'Reducing balance loans', desc: 'Repayments, amount owing and time to repay a compound-interest loan.', pre: ['ma.seq.gp'], weight: 1.2 },
  { id: 'ma.fin.ann', area: 'ma.fin', name: 'Annuities', desc: 'Future value of an annuity using the geometric series sum.', pre: ['ma.seq.gp'], weight: 1.2 },

  // ── ME1 Y11: Further work with functions
  { id: 'me1.fn.graphs', area: 'me1.fn', name: 'Graphical relationships', desc: 'Graph 1/f(x), |f(x)|, f(|x|), and sums of functions.' },
  { id: 'me1.fn.inv', area: 'me1.fn', name: 'Inverse functions', desc: 'Find inverses, restrict domains, reflect in y = x.' },
  { id: 'me1.fn.param', area: 'me1.fn', name: 'Parametric equations', desc: 'Convert between parametric and Cartesian forms.' },
  { id: 'me1.fn.ineq', area: 'me1.fn', name: 'Inequalities', desc: 'Solve cubic, rational and absolute value inequalities.', weight: 1.2 },
  // ── ME1 Y11: Polynomials
  { id: 'me1.poly.rem', area: 'me1.poly', name: 'Remainder and factor theorems', desc: 'Division, remainder theorem, factor theorem.' },
  { id: 'me1.poly.roots', area: 'me1.poly', name: 'Sums and products of roots', desc: 'Relationships between roots and coefficients.', weight: 1.3 },
  // ── ME1 Y11: Further trigonometry
  { id: 'me1.trig.comp', area: 'me1.trig', name: 'Compound and double angles', desc: 'sin(A ± B), cos(A ± B), tan(A ± B) and double-angle results.' },
  { id: 'me1.trig.aux', area: 'me1.trig', name: 'Auxiliary angle method', desc: 'Write a sin x + b cos x as R sin(x + α).', pre: ['me1.trig.comp'] },
  { id: 'me1.trig.eqn', area: 'me1.trig', name: 'Further trigonometric equations', desc: 'Solve using factorisation and identities on restricted domains.', pre: ['me1.trig.comp'] },
  { id: 'me1.trig.3d', area: 'me1.trig', name: 'Trigonometry in three dimensions', desc: 'Apply trigonometry to 3D problems from diagrams or written descriptions.', pre: ['ma.trig.rules'] },
  // ── ME1 Y11: Permutations and combinations
  { id: 'me1.pc.perm', area: 'me1.pc', name: 'Permutations', desc: 'Arrangements, including repetition, restrictions and circles.' },
  { id: 'me1.pc.comb', area: 'me1.pc', name: 'Combinations', desc: 'Selections ⁿCᵣ, including with restrictions; pigeonhole principle.' },
  // ── ME1 Y11: Binomial theorem
  { id: 'me1.bin.exp', area: 'me1.bin', name: 'Binomial expansions', desc: 'General term, coefficients and constant terms.', pre: ['me1.pc.comb'], weight: 1.2 },
  // ── ME1 Y12
  { id: 'me1.ind.proof', area: 'me1.ind', name: 'Induction proofs', desc: 'Prove sum and divisibility results by induction.', weight: 1.4 },
  { id: 'me1.vec.ops', area: 'me1.vec', name: 'Vector operations', desc: '2D and 3D vectors: magnitude, unit vectors, scalar product, angles, projection.', weight: 1.2 },
  { id: 'me1.vec.motion', area: 'me1.vec', name: 'Motion in vector form', desc: 'Position, velocity and acceleration vectors; relative velocity.', pre: ['me1.vec.ops'] },
  { id: 'me1.vec.proj', area: 'me1.vec', name: 'Projectile motion', desc: 'Model projectiles with vector-valued functions.', pre: ['me1.vec.ops'], weight: 1.3 },
  { id: 'me1.itf.val', area: 'me1.itf', name: 'Inverse trig values and graphs', desc: 'Exact values, domains and ranges of sin⁻¹, cos⁻¹, tan⁻¹.' },
  { id: 'me1.itf.calc', area: 'me1.fcs', name: 'Calculus with inverse trig', desc: 'Derivatives of sin⁻¹, cos⁻¹, tan⁻¹ and integrals of 1/√(a² − x²), a/(a² + x²).', pre: ['me1.itf.val'] },
  { id: 'me1.fcs.param', area: 'me1.fcs', name: 'Parametric and inverse derivatives', desc: 'dy/dx = (dy/dt)/(dx/dt); derivative of an inverse function.', pre: ['me1.fn.param', 'me1.fn.inv'] },
  { id: 'me1.fcs.sub', area: 'me1.fcs', name: 'Integration by substitution', desc: 'Change of variable in indefinite and definite integrals.', pre: ['ma.int.def'], weight: 1.3 },
  { id: 'me1.fcs.trig', area: 'me1.fcs', name: 'Integrals of sin² and cos²', desc: 'Use double-angle identities to integrate.', pre: ['me1.trig.comp'] },
  { id: 'me1.fac.vol', area: 'me1.fac', name: 'Volumes of revolution', desc: 'Volumes of solids rotated about the axes.', pre: ['ma.int.def'] },
  { id: 'me1.fac.de', area: 'me1.fac', name: 'Differential equations', desc: 'Slope fields, separable DEs, dQ/dt = kQ, logistic equation.', weight: 1.4 },
  { id: 'me1.fac.rr', area: 'me1.fac', name: 'Related rates and dQ/dt = k(Q − P)', desc: 'Chain rule for connected rates; Newton’s law of cooling.' },
  { id: 'me1.fac.mult', area: 'me1.fac', name: 'Multiplicity of zeros', desc: 'Behaviour of polynomial graphs at repeated zeros.', pre: ['me1.poly.rem'] },
  { id: 'me1.bd.bin', area: 'me1.bd', name: 'Binomial distribution', desc: 'Bernoulli trials, P(X = r), mean and variance.', pre: ['me1.pc.comb'] },
  { id: 'me1.bd.samp', area: 'me1.bd', name: 'Sampling distribution of the mean', desc: 'Mean and standard error of sample means; normal approximation.', pre: ['ma.rv.norm'] },

  // ── ME2 Y12
  { id: 'me2.proof.logic', area: 'me2.proof', name: 'Language of proof', desc: 'Implication, converse, contrapositive, negation, quantifiers.' },
  { id: 'me2.proof.ineq', area: 'me2.proof', name: 'Proving inequalities', desc: 'AM–GM, squares ≥ 0, triangle inequality.', weight: 1.3 },
  { id: 'me2.proof.ind', area: 'me2.proof', name: 'Further induction', desc: 'Induction for inequalities, calculus and recursive results.', pre: ['me1.ind.proof'] },
  { id: 'me2.vec.3d', area: 'me2.vec', name: '3D vectors', desc: 'Vectors in three dimensions, scalar product, geometric proofs.', pre: ['me1.vec.ops'] },
  { id: 'me2.vec.lines', area: 'me2.vec', name: 'Vector equations of lines', desc: 'Lines in 2D and 3D, intersections, parallel and skew lines.', pre: ['me2.vec.3d'] },
  { id: 'me2.cx.arith', area: 'me2.cx', name: 'Complex arithmetic', desc: 'Add, multiply, divide, conjugates, square roots of complex numbers.' },
  { id: 'me2.cx.polar', area: 'me2.cx', name: 'Mod-arg and exponential form', desc: 'Modulus, argument, De Moivre, Euler form.', pre: ['me2.cx.arith'], weight: 1.3 },
  { id: 'me2.cx.roots', area: 'me2.cx', name: 'Complex roots and polynomials', desc: 'Roots of unity, complex quadratics, conjugate root theorem.', pre: ['me2.cx.polar'] },
  { id: 'me2.cx.locus', area: 'me2.cx', name: 'Geometry and loci', desc: 'Geometric meaning of operations and loci on the Argand diagram.', pre: ['me2.cx.polar'] },
  { id: 'me2.int.parts', area: 'me2.int', name: 'Integration by parts', desc: 'Including repeated parts and reduction formulae.', weight: 1.3 },
  { id: 'me2.int.pf', area: 'me2.int', name: 'Partial fractions and algebraic integrals', desc: 'Partial fractions, completing the square, t-substitution.', weight: 1.2 },
  { id: 'me2.mech.shm', area: 'me2.mech', name: 'Simple harmonic motion', desc: 'ẍ = −n²x, period, amplitude, maximum speed.', pre: ['ma.app.motion'] },
  { id: 'me2.mech.res', area: 'me2.mech', name: 'Resisted motion', desc: 'Motion with resistance; terminal velocity; projectiles with resistance.', pre: ['me1.fac.de'], weight: 1.3 },
]

export const skillById = new Map(SKILLS.map((s) => [s.id, s]))
export const areaById = new Map(AREAS.map((a) => [a.id, a]))
export const courseOfSkill = (id: string): CourseId => areaById.get(skillById.get(id)!.area)!.course

/** Skills examinable for a given course selection */
export function skillsForCourse(c: CourseId): Skill[] {
  return SKILLS.filter((s) => courseOfSkill(s.id) === c)
}
export function skillsForStudent(c: CourseId): Skill[] {
  const inc = COURSES[c].includes
  return SKILLS.filter((s) => inc.includes(courseOfSkill(s.id)))
}
