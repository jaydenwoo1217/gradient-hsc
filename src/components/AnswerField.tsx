import { useMemo } from 'react'
import type { Field } from '../lib/types'
import type { CheckResult } from '../lib/check'
import { toTex } from '../lib/check'
import { MathTex, Tex } from './Tex'

export function AnswerField({ f, value, onChange, result, disabled, onEnter }: { f: Field; value: string; onChange: (v: string) => void; result?: CheckResult; disabled?: boolean; onEnter?: () => void }) {
  const preview = useMemo(() => (f.kind === 'mcq' || f.kind === 'proof' || f.kind === 'text' ? null : toTex(value)), [value, f.kind])
  const status = result ? (result.ok ? 'ok' : 'bad') : ''

  if (f.kind === 'mcq')
    return (
      <div className="mcq">
        {f.label && <div className="field-label">{f.label}</div>}
        {f.choices!.map((c, i) => {
          const chosen = value === String(i)
          const correct = result && String(i) === String(f.value)
          return (
            <button key={i} disabled={disabled} className={`mcq-opt ${chosen ? 'chosen' : ''} ${result ? (correct ? 'correct' : chosen ? 'wrong' : '') : ''}`} onClick={() => onChange(String(i))}>
              <span className="mcq-letter">{'ABCD'[i]}</span>
              <Tex src={c} block={false} />
            </button>
          )
        })}
      </div>
    )

  if (f.kind === 'proof' || f.kind === 'text')
    return (
      <div className="field">
        {f.label && <div className="field-label">{f.label}</div>}
        <textarea className="proof-input" placeholder="Write your proof in the handwriting area, or type it here…" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} rows={4} />
      </div>
    )

  return (
    <div className={`field ${status}`}>
      <div className="field-row">
        {f.label && <span className="field-label">{f.label}</span>}
        <input
          className="answer-input"
          inputMode="text"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={f.placeholder ?? (f.kind === 'set' ? 'Separate answers with commas' : f.kind === 'expr' || f.kind === 'antideriv' ? 'e.g. 3x^2 - 2/x + sqrt(x)' : 'e.g. 3sqrt(2)/2, pi/6, ln(5)')}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
        />
        {result && <span className={`mark ${status}`}>{result.ok ? '✓' : '✗'}</span>}
      </div>
      {value && (
        <div className="preview">{preview ? <MathTex tex={preview} /> : <span className="muted">…</span>}</div>
      )}
      {result?.msg && !result.ok && <div className="field-msg">{result.msg}</div>}
    </div>
  )
}
