import { useMemo, useState } from 'react'
import { COURSE_LABEL } from '../lib/errorLog'
import { store, useStore } from '../lib/store'
import { newSummerId, summerProgress, type SummerItem, type SummerWeek } from '../lib/summerPlan'
import type { CourseId } from '../lib/types'
import { Icon } from '../components/Icon'
import { Bar } from './Home'

const WEEKS: { week: SummerWeek; title: string; blurb: string }[] = [
  { week: 1, title: 'Week 1', blurb: 'Term 4 lock-in: Vectors Ch 9, Induction, Combinatorics, and 3U error clearance.' },
  { week: 2, title: 'Week 2', blurb: 'Diff of Logs & Exponentials, then 4U Complex Numbers and Proofs.' },
]

export function SummerPlan() {
  const items = useStore((s) => s.summerPlan)
  const progress = useMemo(() => summerProgress(items), [items])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [week, setWeek] = useState<SummerWeek>(1)
  const [course, setCourse] = useState<CourseId | 'ALL'>('ALL')

  const resetForm = () => {
    setTitle('')
    setNote('')
    setWeek(1)
    setCourse('ALL')
    setAdding(false)
    setEditing(null)
  }

  const startEdit = (item: SummerItem) => {
    setEditing(item.id)
    setAdding(false)
    setTitle(item.title)
    setNote(item.note ?? '')
    setWeek(item.week)
    setCourse(item.course ?? 'ALL')
  }

  const save = () => {
    const t = title.trim()
    if (!t) return
    if (editing) {
      store.update((s) => ({
        summerPlan: s.summerPlan.map((item) =>
          item.id === editing ? { ...item, title: t, note: note.trim() || undefined, week, course } : item,
        ),
      }))
    } else {
      const item: SummerItem = {
        id: newSummerId(),
        week,
        title: t,
        note: note.trim() || undefined,
        course,
        done: false,
      }
      store.update((s) => ({ summerPlan: [...s.summerPlan, item] }))
    }
    resetForm()
  }

  const toggle = (id: string) => {
    store.update((s) => ({
      summerPlan: s.summerPlan.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
    }))
  }

  const remove = (id: string) => {
    store.update((s) => ({ summerPlan: s.summerPlan.filter((item) => item.id !== id) }))
    if (editing === id) resetForm()
  }

  return (
    <div className="page narrow">
      <header className="pagehead">
        <h1>Summer plan</h1>
        <p className="muted">Week 1–2 checklist for the summer block. Ticks and edits stay on this device.</p>
      </header>

      <div className="pattern-card summer-progress">
        <div className="row static">
          <strong>
            {progress.done} / {progress.total} done
          </strong>
          <span className="muted small">{Math.round(progress.pct * 100)}%</span>
        </div>
        <Bar v={progress.pct} />
      </div>

      {WEEKS.map((w) => {
        const weekItems = items.filter((i) => i.week === w.week)
        const weekDone = weekItems.filter((i) => i.done).length
        return (
          <section key={w.week} className="summer-week">
            <div className="section-head">
              <h2>{w.title}</h2>
              <span className="muted small">
                {weekDone}/{weekItems.length}
              </span>
            </div>
            <p className="muted small">{w.blurb}</p>
            {weekItems.length ? (
              <div className="list mistake-list">
                {weekItems.map((item) => (
                  <div key={item.id} className={`mistake-row ${item.done ? 'faded' : ''}`}>
                    <button
                      type="button"
                      className={`check-tick ${item.done ? 'on' : ''}`}
                      title={item.done ? 'Mark as not done' : 'Tick off'}
                      aria-pressed={item.done}
                      onClick={() => toggle(item.id)}
                    >
                      {item.done ? <Icon name="check" size={14} /> : null}
                    </button>
                    <div className="row-main">
                      <div>{item.title}</div>
                      <div className="muted small">
                        {item.course && item.course !== 'ALL' ? COURSE_LABEL[item.course] : 'All courses'}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                    <div className="mistake-actions">
                      <button type="button" className="ghost sm" onClick={() => startEdit(item)}>
                        Edit
                      </button>
                      <button type="button" className="ghost sm danger" title="Remove" onClick={() => remove(item.id)}>
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted small">No items in this week yet.</p>
            )}
          </section>
        )
      })}

      {(adding || editing) && (
        <form
          className="card form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <h3>{editing ? 'Edit item' : 'Add item'}</h3>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What to finish" autoFocus />
          </label>
          <label>
            Note
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </label>
          <div className="error-log-grid">
            <label>
              Week
              <select value={week} onChange={(e) => setWeek(Number(e.target.value) as SummerWeek)}>
                <option value={1}>Week 1</option>
                <option value={2}>Week 2</option>
              </select>
            </label>
            <label>
              Course
              <select value={course} onChange={(e) => setCourse(e.target.value as CourseId | 'ALL')}>
                <option value="ALL">All courses</option>
                <option value="MA">2U Advanced</option>
                <option value="ME1">3U Extension 1</option>
                <option value="ME2">4U Extension 2</option>
              </select>
            </label>
          </div>
          <div className="row static">
            <button className="primary" type="submit" disabled={!title.trim()}>
              {editing ? 'Save' : 'Add'}
            </button>
            <button type="button" className="ghost" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {!adding && !editing && (
        <button
          type="button"
          className="primary"
          onClick={() => {
            resetForm()
            setAdding(true)
          }}
        >
          <Icon name="plus" size={16} /> Add item
        </button>
      )}
    </div>
  )
}
