// Claude integration. The app is a static site, so each user supplies their own
// Anthropic API key (stored only on their device) or a proxy base URL.
import Anthropic from '@anthropic-ai/sdk'
import { AREAS, SKILLS, skillById, areaById } from '../data/syllabus'
import type { Difficulty, Field, Question } from './types'
import { store } from './store'

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (best marking)' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (faster, cheaper)' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (cheapest)' },
]

export const aiAvailable = () => {
  const s = store.get().settings
  return Boolean(s.apiKey || s.baseURL)
}

function client() {
  const s = store.get().settings
  return new Anthropic({
    apiKey: s.apiKey || 'proxy',
    baseURL: s.baseURL || undefined,
    dangerouslyAllowBrowser: true,
  })
}

const SYLLABUS_LIST = SKILLS.map((s) => `${s.id}: ${areaById.get(s.area)!.course} · ${areaById.get(s.area)!.name} · ${s.name}. ${s.desc}`).join('\n')

const BASE_SYSTEM = `You are Gradient, an expert NSW HSC mathematics teacher and experienced HSC marker for Mathematics Advanced, Extension 1 and Extension 2 under the 2024 NESA syllabuses (first HSC exam 2027).
Use Australian spelling and NSW conventions (e.g. "primitive", exact values, ln for natural log, "cis", radians unless degrees are stated).
Write mathematics in LaTeX between $...$ (inline) or $$...$$ (display). Never use \\( \\) or \\[ \\].`

/** Structured JSON call with server-side refusal fallback */
async function callJSON<T>(opts: {
  system: string
  content: Anthropic.Beta.Messages.BetaContentBlockParam[]
  schema: Record<string, unknown>
  effort?: 'low' | 'medium' | 'high'
  maxTokens?: number
}): Promise<T> {
  const s = store.get().settings
  const params: Anthropic.Beta.Messages.MessageCreateParamsNonStreaming = {
    model: s.model,
    max_tokens: opts.maxTokens ?? 16000,
    system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: opts.content }],
    output_config: { effort: opts.effort ?? 'medium', format: { type: 'json_schema', schema: opts.schema } },
  }
  const withFallback = s.model.includes('haiku') ? params : { ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
  let msg: Anthropic.Beta.Messages.BetaMessage
  try {
    msg = await client().beta.messages.stream(withFallback as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming).finalMessage()
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message)) {
      msg = await client().beta.messages.stream(params).finalMessage()
    } else throw friendly(e)
  }
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined this request.')
  if (msg.stop_reason === 'max_tokens') throw new Error('The response was cut off. Try a shorter input.')
  const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('Claude returned something unexpected. Please try again.')
  }
}

function friendly(e: unknown): Error {
  if (e instanceof Anthropic.AuthenticationError) return new Error('Your API key was rejected. Check it in Settings.')
  if (e instanceof Anthropic.RateLimitError) return new Error('Rate limited by the API. Wait a moment and try again.')
  if (e instanceof Anthropic.APIConnectionError) return new Error("Couldn't reach the Claude API. Are you offline?")
  if (e instanceof Anthropic.APIError) return new Error(`Claude API error: ${e.message}`)
  return e instanceof Error ? e : new Error(String(e))
}

const dataUrlParts = (url: string) => {
  const m = /^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,(.*)$/.exec(url)
  if (!m) throw new Error('Unsupported file')
  return { media: m[1], data: m[3] }
}

function questionContext(q: Question): string {
  const sk = skillById.get(q.skill)
  const fieldsDesc = q.fields
    .map((f, i) => `  [${i}] ${f.label ?? ''} kind=${f.kind}${f.kind === 'mcq' ? ` choices=${JSON.stringify(f.choices)} correctIndex=${f.value}` : ''} reference answer: ${f.tex ?? f.value}`)
    .join('\n')
  return `QUESTION (${q.marks} mark${q.marks === 1 ? '' : 's'}, syllabus: ${sk?.name ?? q.skill}, difficulty D${q.difficulty}/4):
${q.stem}

ANSWER BOXES:
${fieldsDesc}

REFERENCE SOLUTION (verified):
${q.solution.join('\n')}`
}

// ───────────────────────── Marking handwritten / typed working
export type LineNote = { y: number; latex: string; verdict: 'ok' | 'error' | 'unclear'; comment: string }
export type MarkResult = {
  transcription: string
  lines: LineNote[]
  finalAnswers: string[]
  marksAwarded: number
  marksAvailable: number
  summary: string
  errorType: 'none' | 'arithmetic' | 'algebra' | 'concept' | 'method' | 'notation' | 'incomplete' | 'misread'
  nextStep: string
}

const MARK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['transcription', 'lines', 'finalAnswers', 'marksAwarded', 'marksAvailable', 'summary', 'errorType', 'nextStep'],
  properties: {
    transcription: { type: 'string', description: "The student's full working transcribed line by line as LaTeX, lines separated by \\n" },
    lines: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['y', 'latex', 'verdict', 'comment'],
        properties: {
          y: { type: 'number', description: 'Vertical centre of this handwritten line as a fraction (0 = top, 1 = bottom) of the image height. Use the order of lines for typed work.' },
          latex: { type: 'string' },
          verdict: { type: 'string', enum: ['ok', 'error', 'unclear'] },
          comment: { type: 'string', description: 'Short marker comment for this line (empty string if nothing to say).' },
        },
      },
    },
    finalAnswers: { type: 'array', items: { type: 'string' }, description: 'The final answer for each answer box in order, written in plain calculator syntax (e.g. 3*sqrt(2)/2, pi/6, 2x+1; separate multiple solutions with commas). Use "" if not given.' },
    marksAwarded: { type: 'number' },
    marksAvailable: { type: 'number' },
    summary: { type: 'string', description: 'Two or three sentences of feedback addressed to the student.' },
    errorType: { type: 'string', enum: ['none', 'arithmetic', 'algebra', 'concept', 'method', 'notation', 'incomplete', 'misread'] },
    nextStep: { type: 'string', description: 'One concrete thing to practise next.' },
  },
}

export async function markWork(q: Question, work: { image?: string; typed?: string }): Promise<MarkResult> {
  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = []
  if (work.image) {
    const { media, data } = dataUrlParts(work.image)
    content.push({ type: 'image', source: { type: 'base64', media_type: media as 'image/png', data } })
  }
  content.push({
    type: 'text',
    text: `${questionContext(q)}

STUDENT WORKING${work.image ? ' (handwritten, in the image above)' : ''}:
${work.typed ?? ''}

Mark this like an HSC marker using a standard NESA-style marking guideline for a ${q.marks}-mark question: award marks for correct method and progress, allow follow-through from an earlier error where the method stays valid, and require exact answers when the question asks for them. The reference solution is verified correct; equivalent methods and equivalent forms of the answer are fully acceptable.
Transcribe each line of the student's working, judge each line, and point to the first line that goes wrong. If the handwriting is ambiguous, mark that line "unclear" instead of guessing. Be encouraging but honest.`,
  })
  return callJSON<MarkResult>({
    system: `${BASE_SYSTEM}\nYou are marking a student's working.`,
    content,
    schema: MARK_SCHEMA,
    effort: 'medium',
  })
}

// ───────────────────────── Fresh HSC-style questions
type GenQ = {
  stem: string
  marks: number
  answers: { label: string; kind: 'num' | 'expr' | 'set' | 'proof'; value: string; tex: string }[]
  solution: string[]
  hints: string[]
}
const GEN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['stem', 'marks', 'answers', 'solution', 'hints'],
  properties: {
    stem: { type: 'string' },
    marks: { type: 'integer' },
    answers: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'kind', 'value', 'tex'],
        properties: {
          label: { type: 'string', description: 'Short label shown before the answer box, e.g. "(a) x =" (may be empty)' },
          kind: { type: 'string', enum: ['num', 'expr', 'set', 'proof'] },
          value: { type: 'string', description: 'num: exact value in calculator syntax (e.g. 3*sqrt(2)/4, pi/3, ln(5)); expr: expression in x; set: comma-separated list of exact values; proof: empty string' },
          tex: { type: 'string', description: 'The correct answer in LaTeX (for proof: a model proof)' },
        },
      },
    },
    solution: { type: 'array', items: { type: 'string' }, description: 'Worked solution steps' },
    hints: { type: 'array', items: { type: 'string' } },
  },
}

export async function generateQuestion(skillId: string, d: Difficulty, studentNote: string): Promise<Question> {
  const sk = skillById.get(skillId)!
  const area = areaById.get(sk.area)!
  const g = await callJSON<GenQ>({
    system: `${BASE_SYSTEM}\nYou write original, exam-quality questions in the style of NSW HSC and school trial papers. Never copy a real past paper question verbatim.`,
    content: [
      {
        type: 'text',
        text: `Write ONE original ${area.course} question for the dot point "${sk.name}" (${sk.desc}) in focus area "${area.name}" (Year ${area.year}).
Difficulty D${d} on a 1–4 scale (D1 = routine one-step, D2 = standard 2-mark, D3 = Band 5–6 multi-step, D4 = hardest HSC last-question style, may combine topics).
${studentNote ? `Student context: ${studentNote}` : ''}
It may have parts (a), (b), ... with one answer box per part. Prefer answer boxes that can be checked automatically (num/expr/set); use "proof" only for "show that"/"prove" parts.
Before finalising, solve the question yourself from scratch and confirm every answer value is correct and exactly matches the tex.`,
      },
    ],
    schema: GEN_SCHEMA,
    effort: d >= 3 ? 'high' : 'medium',
  })
  const fields: Field[] = g.answers.map((a) =>
    a.kind === 'set'
      ? { kind: 'set', value: a.value.split(',').map((x) => x.trim()).filter(Boolean), tex: a.tex, label: a.label || undefined }
      : { kind: a.kind, value: a.value, tex: a.tex, label: a.label || undefined },
  )
  return {
    id: `ai:${crypto.randomUUID()}`,
    skill: skillId,
    difficulty: d,
    marks: g.marks,
    stem: g.stem,
    fields,
    solution: g.solution,
    hints: g.hints,
    source: 'ai',
  }
}

// ───────────────────────── Importing a paper (PDF / photos) into the private bank
type ExtractQ = { number: string; stem: string; marks: number; skill: string; difficulty: number; answer: string; answerKind: 'num' | 'expr' | 'set' | 'proof' | 'mcq'; choices: string[]; correctChoice: number; solution: string[] }
const EXTRACT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['number', 'stem', 'marks', 'skill', 'difficulty', 'answer', 'answerKind', 'choices', 'correctChoice', 'solution'],
        properties: {
          number: { type: 'string', description: 'Question number as printed, e.g. "11(c)(ii)"' },
          stem: { type: 'string', description: 'Full question text with LaTeX, including any needed context from the parent question. Describe diagrams in words in [brackets].' },
          marks: { type: 'integer' },
          skill: { type: 'string', enum: SKILLS.map((s) => s.id) },
          difficulty: { type: 'integer', minimum: 1, maximum: 4 },
          answer: { type: 'string', description: 'Final answer in calculator syntax if known or solvable (comma-separated for multiple solutions), else ""' },
          answerKind: { type: 'string', enum: ['num', 'expr', 'set', 'proof', 'mcq'] },
          choices: { type: 'array', items: { type: 'string' }, description: 'MCQ options A–D (empty otherwise)' },
          correctChoice: { type: 'integer', description: 'Index 0–3 of the correct MCQ option, or -1' },
          solution: { type: 'array', items: { type: 'string' }, description: 'Worked solution steps (use the marking guidelines if included; otherwise solve it)' },
        },
      },
    },
  },
}

export async function extractPaper(files: string[], paperName: string): Promise<Question[]> {
  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = files.map((f) => {
    const { media, data } = dataUrlParts(f)
    return media === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
      : { type: 'image', source: { type: 'base64', media_type: media as 'image/png', data } }
  })
  content.push({
    type: 'text',
    text: `This is "${paperName}", a mathematics exam/worksheet the student owns. Extract every question part as a separate item, tag it with the best matching syllabus skill id, estimate difficulty 1–4, and give the final answer and worked solution (use the marking guidelines/solutions if they are included, otherwise solve each question carefully yourself).

Syllabus skill ids:
${SYLLABUS_LIST}`,
  })
  const res = await callJSON<{ questions: ExtractQ[] }>({
    system: `${BASE_SYSTEM}\nYou convert exam papers into structured question banks.`,
    content,
    schema: EXTRACT_SCHEMA,
    effort: 'medium',
    maxTokens: 64000,
  })
  return res.questions.map((x) => {
    let field: Field
    if (x.answerKind === 'mcq' && x.choices.length && x.correctChoice >= 0) field = { kind: 'mcq', choices: x.choices, value: String(x.correctChoice), tex: x.choices[x.correctChoice] }
    else if (x.answerKind === 'set') field = { kind: 'set', value: x.answer.split(',').map((s) => s.trim()).filter(Boolean), tex: x.answer }
    else if (x.answerKind === 'proof' || !x.answer) field = { kind: 'proof', value: '', tex: x.solution.join(' ') }
    else field = { kind: x.answerKind, value: x.answer, tex: x.answer }
    return {
      id: `imp:${crypto.randomUUID()}`,
      skill: skillById.has(x.skill) ? x.skill : SKILLS[0].id,
      difficulty: Math.min(4, Math.max(1, x.difficulty)) as Difficulty,
      marks: x.marks || 1,
      stem: x.stem,
      fields: [field],
      solution: x.solution,
      source: 'imported',
      sourceNote: `${paperName} Q${x.number}`,
    }
  })
}

// ───────────────────────── Tutor chat (streaming)
export type ChatMsg = { role: 'user' | 'assistant'; content: string; image?: string }

export async function* tutorStream(history: ChatMsg[], ctx: { question?: Question; profileNote: string }): AsyncGenerator<string> {
  const s = store.get().settings
  const system = `${BASE_SYSTEM}
You are a patient, Socratic tutor. ${ctx.profileNote}
Rules: when the student is working on a question, do not give the full answer straight away. Ask one guiding question or give the next small hint, unless they explicitly ask for the full solution. Keep replies short (under 150 words) unless asked to explain in depth. When they make an error, name the exact misconception. Celebrate correct reasoning briefly.
${ctx.question ? `\nThe student is currently working on:\n${questionContext(ctx.question)}` : ''}`
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = history.map((m) => {
    if (m.role === 'user' && m.image) {
      const { media, data } = dataUrlParts(m.image)
      return {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: media as 'image/png', data } },
          { type: 'text', text: m.content || 'Here is my working.' },
        ],
      }
    }
    return { role: m.role, content: m.content }
  })
  const params = {
    model: s.model,
    max_tokens: 8000,
    system: [{ type: 'text' as const, text: system, cache_control: { type: 'ephemeral' as const } }],
    messages,
    output_config: { effort: 'low' as const },
  }
  let stream
  try {
    stream = client().beta.messages.stream(s.model.includes('haiku') ? params : ({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } as typeof params))
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text
    }
  } catch (e) {
    throw friendly(e)
  }
}

export const skillCatalogue = () => AREAS
