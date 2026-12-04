import { useState } from 'react'
import { store, useStore } from '../lib/store'
import { MODELS } from '../lib/ai'
import { COURSES } from '../data/syllabus'
import type { CourseId } from '../lib/types'

export function Settings() {
  const settings = useStore((s) => s.settings)
  const profile = useStore((s) => s.profile)
  const [showKey, setShowKey] = useState(false)
  const [msg, setMsg] = useState('')

  const exportData = () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `gradient-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const importData = async (f: File) => {
    try {
      store.importJSON(await f.text())
      setMsg('Progress imported.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="page narrow">
      <h1>Settings</h1>

      <div className="card form">
        <h3>You</h3>
        <label>
          Name
          <input value={profile.name} onChange={(e) => store.setProfile({ name: e.target.value })} placeholder="First name" />
        </label>
        <label>
          Course
          <select value={profile.course} onChange={(e) => store.setProfile({ course: e.target.value as CourseId })}>
            {(['MA', 'ME1', 'ME2'] as CourseId[]).map((c) => (
              <option key={c} value={c}>
                {COURSES[c].name} ({COURSES[c].short})
              </option>
            ))}
          </select>
        </label>
        <label>
          HSC exam (or next assessment) date
          <input type="date" value={profile.examDate} onChange={(e) => store.setProfile({ examDate: e.target.value })} />
        </label>
      </div>

      <div className="card form">
        <h3>Claude AI</h3>
        <p className="muted small">
          Handwriting marking, the tutor, AI-written questions and paper importing use Claude. Gradient is a static app with no server, so each person uses their own key from{' '}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
            console.anthropic.com
          </a>
          . The key is stored only in this browser and sent only to Anthropic. Everything else works offline without a key.
        </p>
        <label>
          API key
          <div className="row static">
            <input type={showKey ? 'text' : 'password'} value={settings.apiKey} onChange={(e) => store.setSettings({ apiKey: e.target.value.trim() })} placeholder="sk-ant-…" autoComplete="off" spellCheck={false} />
            <button type="button" onClick={() => setShowKey((x) => !x)}>
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </label>
        <label>
          Model
          <select value={settings.model} onChange={(e) => store.setSettings({ model: e.target.value })}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          AI-written share of practice questions: {Math.round(settings.aiMix * 100)}%
          <input type="range" min={0} max={1} step={0.05} value={settings.aiMix} onChange={(e) => store.setSettings({ aiMix: Number(e.target.value) })} />
        </label>
        <details>
          <summary className="small">Advanced: proxy URL</summary>
          <p className="muted small">For a teacher or school sharing one key: point this at a proxy that adds the key server-side, and leave the API key blank.</p>
          <input value={settings.baseURL} onChange={(e) => store.setSettings({ baseURL: e.target.value.trim() })} placeholder="https://your-proxy.example.com" />
        </details>
      </div>

      <div className="card form">
        <h3>Handwriting & display</h3>
        <label className="check">
          <input type="checkbox" checked={settings.pencilOnly} onChange={(e) => store.setSettings({ pencilOnly: e.target.checked })} /> Apple Pencil only (ignore finger and palm touches)
        </label>
        <label>
          Theme
          <select value={settings.theme} onChange={(e) => store.setSettings({ theme: e.target.value as 'auto' | 'light' | 'dark' })}>
            <option value="auto">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </div>

      <div className="card form">
        <h3>Your data</h3>
        <p className="muted small">Progress is stored on this device. Export it to move to another device (the API key is never exported).</p>
        <div className="actions">
          <button onClick={exportData}>Export progress</button>
          <label className="button">
            Import progress
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          </label>
          <button className="danger" onClick={() => confirm('Erase all progress on this device? This cannot be undone.') && store.reset()}>
            Reset progress
          </button>
        </div>
        {msg && <div className="muted small">{msg}</div>}
      </div>

      <div className="card form">
        <h3>Install as an app</h3>
        <ul className="small">
          <li>
            <strong>iPad / iPhone:</strong> open this page in Safari → Share → <em>Add to Home Screen</em>.
          </li>
          <li>
            <strong>Mac:</strong> Safari → File → <em>Add to Dock</em>, or in Chrome use the install icon in the address bar.
          </li>
          <li>Once installed it works offline (AI features need internet).</li>
        </ul>
      </div>

      <div className="card form">
        <h3>About</h3>
        <p className="muted small">
          Gradient is an independent study tool, not affiliated with NESA or any other app. Syllabus content is paraphrased from the NSW 2024 Mathematics Advanced, Extension 1 and Extension 2 syllabuses. Generated questions are original and every one is checked by an automated verifier. No past papers are distributed with the app; papers you import stay on your device.
        </p>
      </div>
    </div>
  )
}
