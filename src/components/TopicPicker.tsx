// Proed-style topic checklist: Available topics (left) vs Selected topics (right).
import { useMemo } from 'react'
import { COURSES } from '../data/syllabus'
import { topicOptions } from '../lib/sylmap'
import type { CourseId } from '../lib/types'
import { Icon } from './Icon'

export type TopicPickerProps = {
  course: CourseId
  /** Selected focus-area ids */
  value: string[]
  onChange: (ids: string[]) => void
  /** When true, also list nested skills under each area (practice targeting) */
  showSkills?: boolean
  /** Selected skill ids (only when showSkills) */
  skills?: string[]
  onSkillsChange?: (ids: string[]) => void
  className?: string
}

export function TopicPicker({ course, value, onChange, showSkills, skills = [], onSkillsChange, className }: TopicPickerProps) {
  const options = useMemo(() => topicOptions(course), [course])
  const selected = useMemo(() => options.filter((o) => value.includes(o.id)), [options, value])
  const selectedSet = useMemo(() => new Set(value), [value])
  const skillSet = useMemo(() => new Set(skills), [skills])

  const toggle = (id: string) => {
    if (selectedSet.has(id)) onChange(value.filter((x) => x !== id))
    else onChange([...value, id])
  }
  const toggleSkill = (id: string) => {
    if (!onSkillsChange) return
    if (skillSet.has(id)) onSkillsChange(skills.filter((x) => x !== id))
    else onSkillsChange([...skills, id])
  }
  const clear = () => {
    onChange([])
    onSkillsChange?.([])
  }

  return (
    <div className={`topic-picker ${className ?? ''}`}>
      <div className="topic-col">
        <div className="topic-col-head">Available topics</div>
        <div className="topic-list">
          {options.map((o) => (
            <div key={o.id} className="topic-group">
              <label className="topic-item">
                <input type="checkbox" checked={selectedSet.has(o.id)} onChange={() => toggle(o.id)} />
                <span>
                  <span className="topic-name">{o.name}</span>
                  <span className="muted small">
                    {' '}
                    · {COURSES[o.course].short.replace(/ \(.*\)/, '')} Y{o.year}
                  </span>
                </span>
              </label>
              {showSkills && selectedSet.has(o.id) && (
                <div className="topic-skills">
                  {o.skills.map((s) => (
                    <label key={s.id} className="topic-item nested">
                      <input type="checkbox" checked={skillSet.has(s.id)} onChange={() => toggleSkill(s.id)} />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="topic-col selected">
        <div className="topic-col-head">
          Selected topics
          {value.length > 0 && (
            <button type="button" className="ghost sm" onClick={clear}>
              Clear
            </button>
          )}
        </div>
        <div className="topic-list">
          {!selected.length && <div className="muted small empty-sel">Tick topics on the left to filter.</div>}
          {selected.map((o) => (
            <button key={o.id} type="button" className="topic-chip" onClick={() => toggle(o.id)} title="Remove">
              {o.name} <Icon name="x" size={12} />
            </button>
          ))}
          {showSkills &&
            skills.map((id) => {
              const s = options.flatMap((o) => o.skills).find((x) => x.id === id)
              if (!s) return null
              return (
                <button key={id} type="button" className="topic-chip skill" onClick={() => toggleSkill(id)} title="Remove">
                  {s.name} <Icon name="x" size={12} />
                </button>
              )
            })}
        </div>
      </div>
    </div>
  )
}
