import { useMemo, useState } from 'react'
import { COURSES } from '../data/syllabus'
import {
  COURSE_LABEL,
  ERROR_TOPICS,
  ERROR_TYPE_LABEL,
  ERROR_TYPES,
  filterErrorLog,
  newErrorId,
  summariseErrorLog,
  type ErrorLogEntry,
  type ErrorType,
} from '../lib/errorLog'
import { store, useStore } from '../lib/store'
import type { CourseId } from '../lib/types'
import { Icon } from '../components/Icon'
import { go } from '../lib/router'

const COURSES_LIST: CourseId[] = ['MA', 'ME1', 'ME2']

export function ErrorLog() {
  const entries = useStore((s) => s.errorLog)
  const profileCourse = useStore((s) => s.profile.course)
  const [course, setCourse] = useState<CourseId | 'all'>('all')
  const [topic, setTopic] = useState<string>('all')
  const [errorType, setErrorType] = useState<ErrorType | 'all'>('all')
  const [status, setStatus] = useState<'all' | 'open' | 'resolved'>('open')
  const [question, setQuestion] = useState('')
  const [formCourse, setFormCourse] = useState<CourseId>(profileCourse)
  const [formTopic, setFormTopic] = useState<string>('Vectors')
  const [customTopic, setCustomTopic] = useState('')
  const [formType, setFormType] = useState<ErrorType>('concept')
  const [note, setNote] = useState('')

  const filtered = useMemo(
    () => filterErrorLog(entries, { course, topic, errorType, status }).slice().sort((a, b) => b.t - a.t),
    [entries, course, topic, errorType, status],
  )
  const summary = useMemo(() => summariseErrorLog(entries), [entries])
  const topicsInUse = useMemo(() => [...new Set(entries.map((e) => e.topic))].sort(), [entries])

  const add = () => {
    const q = question.trim()
    if (!q) return
    const topicName = formTopic === 'Other' ? customTopic.trim() || 'Other' : formTopic
    const entry: ErrorLogEntry = {
      id: newErrorId(),
      t: Date.now(),
      course: formCourse,
      topic: topicName,
      errorType: formType,
      question: q,
      note: note.trim() || undefined,
      resolved: false,
    }
    store.update((s) => ({ errorLog: [entry, ...s.errorLog] }))
    setQuestion('')
    setNote('')
    setCustomTopic('')
  }

  const toggle = (id: string) => {
    store.update((s) => ({
      errorLog: s.errorLog.map((e) => (e.id === id ? { ...e, resolved: !e.resolved } : e)),
    }))
  }

  const remove = (id: string) => {
    store.update((s) => ({ errorLog: s.errorLog.filter((e) => e.id !== id) }))
  }

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Error log</h1>
        <p className="muted">
          Log wrong questions from papers, trials and homework. Filter by course, topic and error type. Everything stays on this device.
        </p>
      </header>

      <form
        className="card form error-log-form"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <h3>Log a wrong question</h3>
        <label>
          Question or reference
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. 2024 Ext 1 Q13 — projectile lands short" />
        </label>
        <div className="error-log-grid">
          <label>
            Course
            <select value={formCourse} onChange={(e) => setFormCourse(e.target.value as CourseId)}>
              {COURSES_LIST.map((c) => (
                <option key={c} value={c}>
                  {COURSE_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Topic
            <select value={formTopic} onChange={(e) => setFormTopic(e.target.value)}>
              {ERROR_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Error type
            <select value={formType} onChange={(e) => setFormType(e.target.value as ErrorType)}>
              {ERROR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ERROR_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {formTopic === 'Other' && (
          <label>
            Custom topic
            <input value={customTopic} onChange={(e) => setCustomTopic(e.target.value)} placeholder="Topic name" />
          </label>
        )}
        <label>
          Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What to redo, or the trap you fell into" />
        </label>
        <div className="row static">
          <button className="primary" type="submit" disabled={!question.trim()}>
            <Icon name="plus" size={16} /> Log question
          </button>
        </div>
      </form>

      <section className="error-summary" aria-label="Error log summary">
        <div className="pulse-stats error-pulse">
          <div>
            <strong>{summary.open}</strong>
            <span className="muted small">still needs redo</span>
          </div>
          <div>
            <strong>{summary.resolved}</strong>
            <span className="muted small">resolved</span>
          </div>
          <div>
            <strong>{summary.total}</strong>
            <span className="muted small">logged</span>
          </div>
        </div>
        <div className="grid2">
          <div className="pattern-card">
            <strong>By error type</strong>
            {summary.byType.length ? (
              <div className="chips">
                {summary.byType.map(({ key, n }) => (
                  <button
                    key={key}
                    type="button"
                    className={`tag tag-btn ${errorType === key ? 'on' : ''}`}
                    onClick={() => setErrorType(errorType === key ? 'all' : key)}
                  >
                    {ERROR_TYPE_LABEL[key]} × {n}
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted small">Open errors will count here by type.</p>
            )}
          </div>
          <div className="pattern-card">
            <strong>By topic</strong>
            {summary.byTopic.length ? (
              <div className="chips">
                {summary.byTopic.map(({ key, n }) => (
                  <button
                    key={key}
                    type="button"
                    className={`tag tag-btn ${topic === key ? 'on' : ''}`}
                    onClick={() => setTopic(topic === key ? 'all' : key)}
                  >
                    {key} × {n}
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted small">Open errors will count here by topic.</p>
            )}
          </div>
        </div>
      </section>

      <div className="filters">
        <div className="seg" role="group" aria-label="Course filter">
          <button type="button" className={course === 'all' ? 'on' : ''} onClick={() => setCourse('all')}>
            All courses
          </button>
          {COURSES_LIST.map((c) => (
            <button key={c} type="button" className={course === c ? 'on' : ''} onClick={() => setCourse(c)}>
              {COURSES[c].short}
            </button>
          ))}
        </div>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Filter by topic">
          <option value="all">All topics</option>
          {[...new Set([...ERROR_TOPICS, ...topicsInUse])].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={errorType} onChange={(e) => setErrorType(e.target.value as ErrorType | 'all')} aria-label="Filter by error type">
          <option value="all">All error types</option>
          {ERROR_TYPES.map((t) => (
            <option key={t} value={t}>
              {ERROR_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as 'all' | 'open' | 'resolved')} aria-label="Filter by status">
          <option value="open">Still needs redo</option>
          <option value="resolved">Resolved</option>
          <option value="all">All</option>
        </select>
      </div>

      {!filtered.length && (
        <div className="empty-state">
          <Icon name="mistakes" size={28} />
          <h3>{entries.length ? 'Nothing matches these filters' : 'No logged errors yet'}</h3>
          <p className="muted small">
            {entries.length
              ? 'Clear a filter or switch to All to see the rest of the log.'
              : 'After a paper or trial, write down each wrong question, tag the error type, and come back to redo it.'}
          </p>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="list mistake-list">
          {filtered.map((e) => (
            <div key={e.id} className={`mistake-row ${e.resolved ? 'faded' : ''}`}>
              <button
                type="button"
                className={`check-tick ${e.resolved ? 'on' : ''}`}
                title={e.resolved ? 'Mark as still needs redo' : 'Mark as resolved'}
                aria-pressed={e.resolved}
                onClick={() => toggle(e.id)}
              >
                {e.resolved ? <Icon name="check" size={14} /> : null}
              </button>
              <div className="row-main">
                <div>{e.question}</div>
                <div className="muted small">
                  {COURSE_LABEL[e.course]} · {e.topic} · {ERROR_TYPE_LABEL[e.errorType]} · {new Date(e.t).toLocaleDateString()}
                  {e.resolved ? ' · resolved' : ' · still needs redo'}
                </div>
                {e.note && <div className="muted small">{e.note}</div>}
              </div>
              <div className="mistake-actions">
                <button type="button" className="ghost sm" onClick={() => toggle(e.id)}>
                  {e.resolved ? 'Needs redo' : 'Resolved'}
                </button>
                <button type="button" className="ghost sm danger" title="Remove" onClick={() => remove(e.id)}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="muted small error-log-foot">
        Practice misses still land in <button type="button" className="linkish" onClick={() => go('mistakes')}>Mistakes</button>. This log is for questions you classify yourself.
      </p>
    </div>
  )
}
