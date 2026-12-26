import { useEffect, useState } from 'react'
import { useRoute, type Route } from './lib/router'
import { useStore } from './lib/store'
import { Home } from './views/Home'
import { Practice } from './views/Practice'
import { MapView } from './views/MapView'
import { Exam } from './views/Exam'
import { Library } from './views/Library'
import { Mistakes } from './views/Mistakes'
import { ErrorLog } from './views/ErrorLog'
import { SummerPlan } from './views/SummerPlan'
import { Settings } from './views/Settings'
import { Onboarding, SharedQuestion, TutorPage } from './views/Misc'
import { Papers } from './views/Papers'
import { Insights } from './views/Insights'
import { Recall } from './views/Recall'
import { Icon } from './components/Icon'
import { aiAvailable } from './lib/ai'

type NavItem = { path: string; label: string; icon?: string; ai?: boolean }

/** Primary destinations — Leibniz-style calm IA */
const PRIMARY: NavItem[] = [
  { path: 'home', label: 'Home' },
  { path: 'practice', label: 'Practice' },
  { path: 'papers', label: 'Papers' },
  { path: 'map', label: 'Syllabus', icon: 'syllabus' },
]

/** Overflow — never compete with the study loop */
const MORE: NavItem[] = [
  { path: 'exam', label: 'Mock exam' },
  { path: 'recall', label: 'Recall' },
  { path: 'insights', label: 'Insights' },
  { path: 'mistakes', label: 'Mistakes' },
  { path: 'errors', label: 'Error log' },
  { path: 'summer', label: 'Summer' },
  { path: 'tutor', label: 'Tutor', ai: true },
  { path: 'library', label: 'Question bank', icon: 'library', ai: true },
  { path: 'settings', label: 'Settings' },
]

const MOBILE_PRIMARY = ['home', 'practice', 'papers', 'map'] as const

function View({ route }: { route: Route }) {
  switch (route.path) {
    case 'practice':
      return <Practice route={route} />
    case 'map':
      return <MapView route={route} />
    case 'exam':
      return <Exam />
    case 'papers':
      return <Papers />
    case 'insights':
      return <Insights />
    case 'recall':
      return <Recall />
    case 'library':
      return <Library />
    case 'mistakes':
      return <Mistakes />
    case 'errors':
      return <ErrorLog />
    case 'summer':
      return <SummerPlan />
    case 'settings':
      return <Settings />
    case 'tutor':
      return <TutorPage />
    case 'q':
      return <SharedQuestion qid={route.rest} />
    default:
      return <Home />
  }
}

function visible(items: NavItem[]) {
  return items.filter((n) => !n.ai || aiAvailable())
}

export default function App() {
  const route = useRoute()
  const onboarded = useStore((s) => s.profile.onboarded)
  useStore((s) => s.settings.apiKey + s.settings.baseURL)
  const theme = useStore((s) => s.settings.theme)
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    setMoreOpen(false)
  }, [route.path])

  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  const moreItems = visible(MORE)
  const moreActive = moreItems.some((n) => n.path === route.path)

  if (!onboarded && route.path !== 'q') return <Onboarding />

  return (
    <div className={`shell ${moreOpen ? 'more-open' : ''}`}>
      <nav className="side" aria-label="Primary">
        <a className="brand" href="#/home" title="Gradient home">
          <span className="logo" aria-hidden>
            ∇
          </span>
          <span className="brand-word">Gradient</span>
        </a>
        {PRIMARY.map((n) => (
          <a
            key={n.path}
            href={`#/${n.path}`}
            className={route.path === n.path ? 'on' : ''}
            title={n.label}
            aria-current={route.path === n.path ? 'page' : undefined}
          >
            <Icon name={n.icon ?? n.path} size={20} />
            <span className="nl">{n.label}</span>
          </a>
        ))}
        <button
          type="button"
          className={`nav-more-btn ${moreActive || moreOpen ? 'on' : ''}`}
          aria-expanded={moreOpen}
          aria-controls="nav-more-panel"
          onClick={() => setMoreOpen((o) => !o)}
        >
          <Icon name="more" size={20} />
          <span className="nl">More</span>
        </button>
      </nav>

      <main>
        <View route={route} />
      </main>

      <nav className="tabbar" aria-label="Mobile">
        {PRIMARY.filter((n) => (MOBILE_PRIMARY as readonly string[]).includes(n.path)).map((n) => (
          <a key={n.path} href={`#/${n.path}`} className={route.path === n.path ? 'on' : ''} aria-current={route.path === n.path ? 'page' : undefined}>
            <Icon name={n.icon ?? n.path} size={22} />
            <span>{n.label}</span>
          </a>
        ))}
        <button
          type="button"
          className={`tab-more ${moreActive || moreOpen ? 'on' : ''}`}
          aria-expanded={moreOpen}
          aria-controls="nav-more-panel"
          onClick={() => setMoreOpen((o) => !o)}
        >
          <Icon name="more" size={22} />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="more-scrim" role="presentation" onClick={() => setMoreOpen(false)} />
      )}
      <aside id="nav-more-panel" className={`more-panel ${moreOpen ? 'open' : ''}`} aria-hidden={!moreOpen} aria-label="More destinations">
        <div className="more-panel-head">
          <h2>More</h2>
          <button type="button" className="ghost sm" onClick={() => setMoreOpen(false)} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="more-list">
          {moreItems.map((n) => (
            <a
              key={n.path}
              href={`#/${n.path}`}
              className={route.path === n.path ? 'on' : ''}
              onClick={() => setMoreOpen(false)}
              aria-current={route.path === n.path ? 'page' : undefined}
            >
              <Icon name={n.icon ?? n.path} size={18} />
              <span>{n.label}</span>
            </a>
          ))}
        </div>
      </aside>
    </div>
  )
}
