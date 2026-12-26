import { useEffect, useState } from 'react'
import { store, useStore, type Pack } from '../lib/store'
import { loadRecogniser, modelCached } from '../lib/ocr'
import { MODELS } from '../lib/ai'
import { COURSES } from '../data/syllabus'
import type { CourseId } from '../lib/types'
import { addLocalFile, formatBytes, listLocalDocs, localLibraryBytes, onLocalDocsChange, removeLocalDoc, type LocalDocMeta } from '../lib/localdocs'
import { Icon } from '../components/Icon'

export function Settings() {
  const settings = useStore((s) => s.settings)
  const profile = useStore((s) => s.profile)
  const [showKey, setShowKey] = useState(false)
  const [msg, setMsg] = useState('')
  const packs = useStore((s) => s.packs)
  const [model, setModel] = useState<'checking' | 'missing' | 'ready' | number | string>('checking')
  const [localDocs, setLocalDocs] = useState<LocalDocMeta[]>([])
  const [localBytes, setLocalBytes] = useState(0)
  useEffect(() => {
    modelCached().then((ok) => setModel(ok ? 'ready' : 'missing'))
  }, [])
  useEffect(() => {
    const load = () => {
      listLocalDocs().then(setLocalDocs)
      localLibraryBytes().then(setLocalBytes)
    }
    load()
    return onLocalDocsChange(load)
  }, [])
  const getModel = async () => {
    setModel(0)
    try {
      await loadRecogniser((p) => p.stage === 'download' && setModel(p.loaded / p.total))
      setModel('ready')
    } catch (e) {
      setModel((e as Error).message)
    }
  }
  const importPack = async (f: File) => {
    try {
      const d = JSON.parse(await f.text())
      if (d.app !== 'gradient-pack' || !Array.isArray(d.items)) throw new Error('That file isn’t a Gradient resource pack.')
      const pack: Pack = { name: String(d.name ?? f.name), created: d.created, items: d.items }
      store.update((st) => ({ packs: [...st.packs.filter((p) => p.name !== pack.name), pack] }))
      setMsg(`Added “${pack.name}” (${pack.items.length} files). Find them under Papers → My Drive.`)
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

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
    <div className="page narrow settings-page">
      <header className="pagehead">
        <h1>Settings</h1>
        <p className="muted">Course, handwriting, and what stays on this device. Nothing here is required to start practising.</p>
      </header>

      <div className="settings-section">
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

      <div className="settings-section">
        <h3>Handwriting recognition</h3>
        <p className="muted small">
          “Check my working” reads your handwriting on this device with pix2text-mfr 1.5 and checks every line. It’s free, needs no account, and nothing you write leaves the device. The recogniser is a one-time download of about 120 MB, then it works offline.
        </p>
        <div className="row static">
          <span className="grow">
            {model === 'checking' && 'Checking…'}
            {model === 'missing' && 'Not downloaded yet (it downloads the first time you check your working).'}
            {model === 'ready' && <span className="okc">Ready, works offline</span>}
            {typeof model === 'number' && (
              <span className="bar inline">
                <span style={{ width: `${Math.round(model * 100)}%` }} />
              </span>
            )}
            {typeof model === 'string' && !['checking', 'missing', 'ready'].includes(model) && <span className="bad">{model}</span>}
          </span>
          {model !== 'ready' && typeof model !== 'number' && <button onClick={getModel}>Download now</button>}
        </div>
      </div>

      <div className="settings-section">
        <h3>Local papers &amp; resources</h3>
        <p className="muted small">
          Extra PDFs you upload stay on this device (IndexedDB) as a supplement. Official, THSC, and Drive maths packs live in the private Gradient library under Papers → Library.
        </p>
        <div className="row static">
          <span className="grow muted small">
            {localDocs.length} file{localDocs.length === 1 ? '' : 's'} · {formatBytes(localBytes)}
          </span>
          <label className="button">
            <Icon name="upload" size={14} /> Upload PDF
            <input
              type="file"
              accept="application/pdf"
              multiple
              hidden
              onChange={async (e) => {
                const files = e.target.files
                if (!files?.length) return
                try {
                  for (const f of [...files]) {
                    await addLocalFile(f, { title: f.name.replace(/\.[^.]+$/, ''), kind: /sol|mark/i.test(f.name) ? 'solutions' : 'exam', course: profile.course })
                  }
                  setMsg(`Saved ${files.length} PDF${files.length === 1 ? '' : 's'} locally.`)
                } catch (err) {
                  setMsg((err as Error).message)
                }
              }}
            />
          </label>
        </div>
        {localDocs.slice(0, 8).map((d) => (
          <div key={d.id} className="row static">
            <span className="grow">
              {d.title} <span className="muted small">· {d.kind} · {formatBytes(d.size)}</span>
            </span>
            <button className="ghost" onClick={() => removeLocalDoc(d.id)}>
              Remove
            </button>
          </div>
        ))}
        {localDocs.length > 8 && <p className="muted small">…and {localDocs.length - 8} more under Papers → On this device.</p>}
      </div>

      <div className="settings-section">
        <h3>Resource packs (links)</h3>
        <p className="muted small">
          A pack is a list of links to your own papers (for example Google Drive). Import one and it shows under Papers → My Drive. For true local hosting, upload the PDFs above. Packs stay on this device and are never uploaded.
        </p>
        {packs.map((p) => (
          <div key={p.name} className="row static">
            <span className="grow">
              {p.name} <span className="muted small">· {p.items.length} files</span>
            </span>
            <button className="ghost" onClick={() => store.update((st) => ({ packs: st.packs.filter((x) => x.name !== p.name) }))}>
              Remove
            </button>
          </div>
        ))}
        <div className="actions">
          <label className="button">
            Import a pack
            <input type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importPack(e.target.files[0])} />
          </label>
        </div>
      </div>

      <div className="settings-section">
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

      <div className="settings-section">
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

      <div className="settings-section">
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

      <div className="settings-section">
        <details open={!!settings.apiKey}>
        <summary><h3>Optional: Claude</h3></summary>
        <p className="muted small">
          Everything in Gradient is free and works without this. If you have an Anthropic API key, you can also turn on Claude for marking proofs like an HSC marker, a tutor chat, AI-written questions and importing your own papers as questions. Get a key at{' '}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
            console.anthropic.com
          </a>
          . It is stored only in this browser and sent only to Anthropic.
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
        </details>
      </div>

      <div className="settings-section">
        <h3>About</h3>
        <p className="muted small">
          Gradient is an independent study tool, not affiliated with NESA or any other app. Syllabus content is paraphrased from the NSW 2024 Mathematics Advanced, Extension 1 and Extension 2 syllabuses. Generated questions are original and every one is checked by an automated verifier. Past papers are linked where NESA and THSC Online host them, not copied. Exam weightings come from NESA's published marking-guideline mapping grids. Handwriting recognition uses the open pix2text-mfr 1.5 model (MIT licence).
        </p>
      </div>
    </div>
  )
}
