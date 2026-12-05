// Private question bank: papers the student imports (kept on this device only)
// and questions Claude writes on demand.
import { useEffect, useMemo, useState } from 'react'
import { aiAvailable, extractPaper, generateQuestion } from '../lib/ai'
import { addToBank, getBank, onBankChange, removeFromBank } from '../lib/store'
import { skillById, skillsForStudent, areaById } from '../data/syllabus'
import { useStore } from '../lib/store'
import { go } from '../lib/router'
import type { Difficulty, Question } from '../lib/types'

const readAsDataURL = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(f)
  })

export function Library() {
  const course = useStore((s) => s.profile.course)
  const [bank, setBank] = useState<Question[]>([])
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [skill, setSkill] = useState('')
  const [d, setD] = useState<Difficulty>(3)
  const [count, setCount] = useState(3)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    const load = () => getBank().then((b) => setBank([...b]))
    load()
    const off = onBankChange(load)
    return () => {
      off()
    }
  }, [])

  const groups = useMemo(() => {
    const m = new Map<string, Question[]>()
    for (const q of bank) {
      const k = q.source === 'ai' ? 'AI-written questions' : (q.sourceNote ?? 'Imported').replace(/ Q[^ ]*$/, '')
      m.set(k, [...(m.get(k) ?? []), q])
    }
    return [...m.entries()]
  }, [bank])

  const importPaper = async () => {
    if (!files.length) return
    setErr('')
    const tooBig = files.find((f) => f.size > 30 * 1024 * 1024)
    if (tooBig) return setErr(`${tooBig.name} is over 30 MB. Split it into smaller PDFs.`)
    const paper = name.trim() || files[0].name.replace(/\.[^.]+$/, '')
    setBusy(`Reading “${paper}”. Claude is extracting every question and writing solutions; a full paper takes a minute or two…`)
    try {
      const urls = await Promise.all(files.map(readAsDataURL))
      const qs = await extractPaper(urls, paper)
      await addToBank(qs)
      setFiles([])
      setName('')
      setOpen(paper)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const write = async () => {
    if (!skill) return setErr('Choose a dot point first.')
    setErr('')
    const out: Question[] = []
    try {
      for (let k = 0; k < count; k++) {
        setBusy(`Claude is writing question ${k + 1} of ${count}…`)
        out.push(await generateQuestion(skill, d, `Question ${k + 1} of a set of ${count}; vary the context and structure from typical textbook questions.`))
      }
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      if (out.length) await addToBank(out)
      setBusy('')
    }
  }

  return (
    <div className="page narrow">
      <h1>Question bank</h1>
      <p className="muted">Import trial papers, past papers or worksheets you have, and Claude turns each into marked, tagged practice questions with worked solutions. Everything stays on this device; nothing is uploaded except to Claude for extraction. (Packed past-paper PDFs live under Papers.)</p>

      {!aiAvailable() && (
        <div className="card tip">
          Importing papers and writing new questions uses Claude. <a href="#/settings">Add an API key in Settings</a>.
        </div>
      )}

      <div className="grid2">
        <div className="card form">
          <h3>Import a paper</h3>
          <label>
            PDF or photos
            <input type="file" accept="application/pdf,image/*" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          </label>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2025 School X Ext 1 Trial" />
          </label>
          <p className="muted small">Include the marking guidelines in the PDF if you have them, so the solutions match.</p>
          <button className="primary" disabled={!aiAvailable() || !files.length || !!busy} onClick={importPaper}>
            Import {files.length ? `${files.length} file${files.length > 1 ? 's' : ''}` : ''}
          </button>
        </div>
        <div className="card form">
          <h3>Have Claude write questions</h3>
          <label>
            Dot point
            <select value={skill} onChange={(e) => setSkill(e.target.value)}>
              <option value="">Choose…</option>
              {skillsForStudent(course).map((s) => (
                <option key={s.id} value={s.id}>
                  {areaById.get(s.area)!.course} · {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="row static">
            <label>
              Difficulty
              <select value={d} onChange={(e) => setD(Number(e.target.value) as Difficulty)}>
                <option value={1}>D1 routine</option>
                <option value={2}>D2 standard</option>
                <option value={3}>D3 Band 5–6</option>
                <option value={4}>D4 last question</option>
              </select>
            </label>
            <label>
              How many
              <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[1, 3, 5, 10].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <button className="primary" disabled={!aiAvailable() || !!busy} onClick={write}>
            Write questions
          </button>
        </div>
      </div>

      {busy && <div className="card skeleton">{busy}</div>}
      {err && <div className="card error">{err}</div>}

      <h3>Your bank ({bank.length} questions)</h3>
      {!bank.length && <p className="muted">Nothing here yet.</p>}
      <div className="card list">
        {groups.map(([g, qs]) => (
          <div key={g}>
            <div className="row">
              <button className="row-main linkish" onClick={() => setOpen(open === g ? null : g)}>
                <strong>{g}</strong>
                <div className="muted small">
                  {qs.length} questions · {qs.reduce((a, q) => a + q.marks, 0)} marks
                </div>
              </button>
              <button onClick={() => go(`practice?skill=${[...new Set(qs.map((q) => q.skill))].join(',')}`)}>Practise</button>
              <button className="ghost" onClick={() => confirm(`Delete “${g}” from your bank?`) && removeFromBank((q) => qs.includes(q))}>
                Delete
              </button>
            </div>
            {open === g && (
              <ul className="bank-list">
                {qs.map((q) => (
                  <li key={q.id}>
                    <a href={`#/practice?qid=${encodeURIComponent(q.id)}`}>
                      {q.sourceNote?.match(/Q[^ ]*$/)?.[0] ?? 'Q'} · {skillById.get(q.skill)?.name} · {q.marks} mk · D{q.difficulty}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
