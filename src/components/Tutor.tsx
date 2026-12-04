import { useEffect, useRef, useState } from 'react'
import { aiAvailable, tutorStream, type ChatMsg } from '../lib/ai'
import type { Question } from '../lib/types'
import { useStore } from '../lib/store'
import { COURSES } from '../data/syllabus'
import { Tex } from './Tex'

export function Tutor({ question, getWorkImage, starter, compact }: { question?: Question; getWorkImage?: () => string | null; starter?: string; compact?: boolean }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([])
  const [input, setInput] = useState(starter ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [attach, setAttach] = useState<string | null>(null)
  const profile = useStore((s) => s.profile)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [msgs])
  useEffect(() => {
    setMsgs([])
  }, [question?.id])

  if (!aiAvailable())
    return (
      <div className="tutor empty">
        <p>The AI tutor needs a Claude API key. Add one in <a href="#/settings">Settings</a>.</p>
      </div>
    )

  const send = async (text: string, image?: string | null) => {
    if (!text.trim() && !image) return
    setErr('')
    const next: ChatMsg[] = [...msgs, { role: 'user', content: text, image: image ?? undefined }, { role: 'assistant', content: '' }]
    setMsgs(next)
    setInput('')
    setAttach(null)
    setBusy(true)
    try {
      let acc = ''
      for await (const chunk of tutorStream(next.slice(0, -1), { question, profileNote: `The student studies ${COURSES[profile.course].name}${profile.name ? ` and is called ${profile.name}` : ''}.` })) {
        acc += chunk
        setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content: acc }])
      }
    } catch (e) {
      setErr((e as Error).message)
      setMsgs((m) => m.slice(0, -1))
    } finally {
      setBusy(false)
    }
  }

  const quick = question ? ['Give me a hint', 'Where did I go wrong?', 'Explain the method', 'Show the full solution'] : ['Explain this concept', 'Give me a practice question', 'Check my working']

  const pickImage = (file: File) => {
    const fr = new FileReader()
    fr.onload = () => setAttach(String(fr.result))
    fr.readAsDataURL(file)
  }

  return (
    <div className={`tutor ${compact ? 'compact' : ''}`}>
      <div className="tutor-log">
        {!msgs.length && <div className="muted small">Ask anything. The tutor guides you step by step instead of just giving the answer.</div>}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.image && <img src={m.image} alt="attached working" className="bubble-img" />}
            {m.content ? <Tex src={m.content} /> : busy && i === msgs.length - 1 ? <span className="typing">●●●</span> : null}
          </div>
        ))}
        <div ref={end} />
      </div>
      {err && <div className="error">{err}</div>}
      <div className="quick">
        {quick.map((q) => (
          <button key={q} disabled={busy} onClick={() => send(q, q === 'Where did I go wrong?' || q === 'Check my working' ? getWorkImage?.() ?? attach : attach)}>
            {q}
          </button>
        ))}
      </div>
      {attach && (
        <div className="attach-preview">
          <img src={attach} alt="" /> <button onClick={() => setAttach(null)}>✕</button>
        </div>
      )}
      <form
        className="tutor-input"
        onSubmit={(e) => {
          e.preventDefault()
          send(input, attach)
        }}
      >
        <label className="icon-btn" title="Attach a photo">
          📷
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pickImage(e.target.files[0])} />
        </label>
        {getWorkImage && (
          <button type="button" className="icon-btn" title="Attach my handwriting" onClick={() => setAttach(getWorkImage())}>
            ✍️
          </button>
        )}
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask the tutor…" disabled={busy} />
        <button className="primary" disabled={busy || (!input.trim() && !attach)}>Send</button>
      </form>
    </div>
  )
}
