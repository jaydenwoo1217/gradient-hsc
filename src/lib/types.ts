export type CourseId = 'MA' | 'ME1' | 'ME2'
export type Difficulty = 1 | 2 | 3 | 4

/** One answer box. Values are mathjs-parseable strings. */
export type Field = {
  label?: string // shown before the input, e.g. "R =" or "(i)"
  kind: 'num' | 'expr' | 'set' | 'antideriv' | 'mcq' | 'proof' | 'text'
  value: string | string[] // for set: list; for mcq: index of correct choice as string
  tex?: string // how the correct answer is displayed
  vars?: string[] // for expr: variables (default ['x'])
  tol?: number // absolute tolerance for rounded answers
  choices?: string[] // mcq choices (mixed text/TeX)
  forbid?: { re: string; msg: string }[] // form checks (e.g. unrationalised denominators)
  placeholder?: string
}

export type Question = {
  id: string // g:<gen>:<seed>:<d> | ai:<uuid> | imp:<uuid>
  skill: string
  difficulty: Difficulty
  marks: number
  stem: string // mixed text with $inline$ and $$display$$ TeX
  fields: Field[]
  solution: string[] // worked solution steps (mixed text/TeX)
  hints?: string[]
  source: 'generated' | 'ai' | 'imported'
  sourceNote?: string // e.g. paper name for imported questions
  image?: string // data URL of a diagram/cropped question image (imported)
}

/** What a generator returns (the engine fills id/skill/source/difficulty) */
export type GenOut = Omit<Question, 'id' | 'skill' | 'source' | 'difficulty' | 'marks'> & { marks?: number }

export type Attempt = {
  t: number // timestamp
  qid: string
  skill: string
  d: Difficulty
  score: number // 0..1
  mode: 'practice' | 'exam' | 'review'
  ms?: number
  error?: string // error category from AI diagnosis, if any
}

export type SkillState = {
  theta: number // ability on the logit scale
  n: number // number of attempts
  correct: number
  last: number // timestamp of last attempt
  interval: number // spaced repetition interval (days)
  streak: number
}
