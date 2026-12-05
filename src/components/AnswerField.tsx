import { useMemo, useState } from 'react'
import type { Field } from '../lib/types'
import type { CheckResult } from '../lib/check'
import { toTex } from '../lib/check'
import { MathTex, Tex } from './Tex'
import { Icon } from './Icon'

const KEYS: { label: string; insert: string; wide?: boolean }[] = [
  { label: 'x²', insert: '^2' },
  { label: 'xⁿ', insert: '^' },
  { label: '√', insert: 'sqrt(' },
  { label: 'π', insert: 'pi' },
  { label: 'θ', insert: 'theta' },
  { label: '∞', insert: 'oo' },
  { label: '÷', insert: '/' },
  { label: '×', insert: '*' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'ln', insert: 'ln(' },
  { label: 'eˣ', insert: 'e^' },
  { label: '|x|', insert: 'abs(' },
  { label: '≤', insert: '<=' },
  { label: '≥', insert: '>=' },
  { label: '±', insert: '+-' },
  { label: ',', insert: ', ' },
]

export function AnswerField({
  f,
  value,
  onChange,
  result,
  disabled,
  onEnter,
  onHandwrite,
}: {
  f: Field
  value: string
  onChange: (v: string) => void
  result?: CheckResult
  disabled?: boolean
  onEnter?: () => void
  /** Switch the parent card into writing-paper mode for this answer */
  onHandwrite?: () => void
}) {
  const preview = useMemo(() => (f.kind === 'mcq' || f.kind === 'proof' || f.kind === 'text' ? null : toTex(value)), [value, f.kind])
  const status = result ? (result.ok ? 'ok' : 'bad') : ''
  const [pad, setPad] = useState(false)

  if (f.kind === 'mcq')
    return (
      <div className="mcq">
        {f.label && <div className="field-label">{f.label}</div>}
        {f.choices!.map((c, i) => {
          const chosen = value === String(i)
          const correct = result && String(i) === String(f.value)
          return (
            <button
              key={i}
              disabled={disabled}
              className={`mcq-opt ${chosen ? 'chosen' : ''} ${result ? (correct ? 'correct' : chosen ? 'wrong' : '') : ''}`}
              onClick={() => onChange(String(i))}
            >
              <span className="mcq-letter">{'ABCD'[i]}</span>
              <span className="mcq-body">
                <Tex src={c} block={false} />
              </span>
            </button>
          )
        })}
      </div>
    )

  if (f.kind === 'proof' || f.kind === 'text')
    return (
      <div className="field field-proof">
        {f.label && <div className="field-label">{f.label}</div>}
        <textarea
          className="proof-input"
          placeholder="Write on the lined paper, or type your reasoning here…"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
        />
        {onHandwrite && (
          <button type="button" className="ghost hw-btn" onClick={onHandwrite}>
            <Icon name="pen" size={14} /> Handwrite
          </button>
        )}
      </div>
    )

  const insert = (s: string) => onChange(value + s)

  return (
    <div className={`field ${status}`}>
      {f.label && <div className="field-label">{f.label}</div>}
      <div className="field-row">
        <input
          className="answer-input"
          inputMode="text"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={
            f.placeholder ??
            (f.kind === 'set'
              ? 'Separate answers with commas'
              : f.kind === 'expr' || f.kind === 'antideriv'
                ? 'e.g. 3x^2 - 2/x + sqrt(x)'
                : 'e.g. 3sqrt(2)/2, pi/6, ln(5)')
          }
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
          onFocus={() => setPad(true)}
        />
        <button
          type="button"
          className={`ghost pad-toggle ${pad ? 'on' : ''}`}
          onClick={() => setPad((p) => !p)}
          title="Maths keypad"
          disabled={disabled}
        >
          <Icon name="keyboard" size={15} />
        </button>
        {onHandwrite && (
          <button type="button" className="ghost hw-btn" onClick={onHandwrite} title="Answer on writing paper" disabled={disabled}>
            <Icon name="pen" size={14} />
          </button>
        )}
        {result && <span className={`mark ${status}`}>{result.ok ? '✓' : '✗'}</span>}
      </div>
      {pad && !disabled && (
        <div className="math-pad" role="group" aria-label="Maths keypad">
          {KEYS.map((k) => (
            <button key={k.label} type="button" onClick={() => insert(k.insert)}>
              {k.label}
            </button>
          ))}
          <button type="button" className="wide" onClick={() => onChange(value.slice(0, -1))}>
            ⌫
          </button>
        </div>
      )}
      {value && (
        <div className="preview" aria-live="polite">
          {preview ? <MathTex tex={preview} /> : <span className="muted">…</span>}
        </div>
      )}
      {result?.msg && !result.ok && <div className="field-msg">{result.msg}</div>}
    </div>
  )
}
