import { useEffect, useState } from 'react'
import { store } from '../lib/store'
import { COURSES } from '../data/syllabus'
import { loadQuestion } from '../lib/session'
import { QuestionCard } from '../components/QuestionCard'
import { Tutor } from '../components/Tutor'
import { go } from '../lib/router'
import type { CourseId, Question } from '../lib/types'

export function Onboarding() {
  const [name, setName] = useState('')
  const [course, setCourse] = useState<CourseId>('ME1')
  const [date, setDate] = useState('2027-10-20')
  return (
    <div className="onboard">
      <div className="card form">
        <div className="logo big">∇</div>
        <h1>Gradient</h1>
        <p className="muted">Adaptive practice for NSW HSC Mathematics Advanced, Extension 1 and Extension 2, built on the 2024 syllabuses.</p>
        <label>
          Your first name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" autoFocus />
        </label>
        <label>
          Highest maths course you take
          <div className="course-pick">
            {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
              <button key={c} type="button" className={course === c ? 'on' : ''} onClick={() => setCourse(c)}>
                <strong>{COURSES[c].short}</strong>
                <span className="small muted">{COURSES[c].name}</span>
              </button>
            ))}
          </div>
        </label>
        <label>
          HSC exam (or next assessment) date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button
          className="primary big"
          onClick={() => {
            store.setProfile({ name: name.trim(), course, examDate: date, onboarded: true })
            go('home')
          }}
        >
          Start
        </button>
        <p className="muted small">Everything is stored on this device. No account needed.</p>
      </div>
    </div>
  )
}

export function SharedQuestion({ qid }: { qid: string }) {
  const [q, setQ] = useState<Question | null | undefined>(undefined)
  useEffect(() => {
    loadQuestion(qid).then(setQ)
  }, [qid])
  if (q === undefined) return <div className="page narrow"><div className="card skeleton">Loading question…</div></div>
  if (q === null)
    return (
      <div className="page narrow">
        <div className="card error">This question isn't available on this device. Shared links work for generated questions; imported and AI-written questions stay in the sender's private library.</div>
      </div>
    )
  return (
    <div className="page narrow">
      <p className="muted small">Shared question</p>
      <QuestionCard q={q} onNext={() => go('practice')} />
    </div>
  )
}

export function TutorPage() {
  return (
    <div className="page narrow">
      <h1>Tutor</h1>
      <p className="muted">Ask about any concept, paste a question, or attach a photo of your working. The tutor guides you through it step by step.</p>
      <Tutor />
    </div>
  )
}
