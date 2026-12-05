import { useEffect } from 'react'
import { useRoute, type Route } from './lib/router'
import { useStore } from './lib/store'
import { Home } from './views/Home'
import { Practice } from './views/Practice'
import { MapView } from './views/MapView'
import { Exam } from './views/Exam'
import { Library } from './views/Library'
import { Mistakes } from './views/Mistakes'
import { Settings } from './views/Settings'
import { Onboarding, SharedQuestion, TutorPage } from './views/Misc'
import { Papers } from './views/Papers'
import { Insights } from './views/Insights'
import { Recall } from './views/Recall'
import { Icon } from './components/Icon'
import { aiAvailable } from './lib/ai'

const NAV: { path: string; label: string; icon?: string; ai?: boolean; bottom?: boolean }[] = [
  { path: 'home', label: 'Home' },
  { path: 'practice', label: 'Practice' },
  { path: 'papers', label: 'Papers' },
  { path: 'exam', label: 'Exam' },
  { path: 'recall', label: 'Recall' },
  { path: 'insights', label: 'Insights' },
  { path: 'map', label: 'Syllabus', icon: 'syllabus' },
  { path: 'mistakes', label: 'Mistakes' },
  { path: 'tutor', label: 'Tutor', ai: true },
  { path: 'library', label: 'Library', ai: true },
  { path: 'settings', label: 'Settings', bottom: true },
]
const MOBILE = ['home', 'practice', 'papers', 'recall', 'settings']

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

export default function App() {
  const route = useRoute()
  const onboarded = useStore((s) => s.profile.onboarded)
  useStore((s) => s.settings.apiKey + s.settings.baseURL) // re-render when Claude is switched on/off
  const theme = useStore((s) => s.settings.theme)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  if (!onboarded && route.path !== 'q') return <Onboarding />

  return (
    <div className="shell">
      <nav className="side" aria-label="Primary">
        <a className="brand" href="#/home" title="Gradient home">
          <span className="logo" aria-hidden>
            ∇
          </span>
          <span className="brand-word">Gradient</span>
        </a>
        {NAV.filter((n) => !n.ai || aiAvailable()).map((n) => (
          <a
            key={n.path}
            href={`#/${n.path}`}
            className={`${route.path === n.path ? 'on' : ''} ${n.bottom ? 'bottom' : ''}`}
            title={n.label}
            aria-current={route.path === n.path ? 'page' : undefined}
          >
            <Icon name={n.icon ?? n.path} size={20} />
            <span className="nl">{n.label}</span>
          </a>
        ))}
      </nav>
      <main>
        <View route={route} />
      </main>
      <nav className="tabbar" aria-label="Mobile">
        {NAV.filter((n) => MOBILE.includes(n.path)).map((n) => (
          <a key={n.path} href={`#/${n.path}`} className={route.path === n.path ? 'on' : ''} aria-current={route.path === n.path ? 'page' : undefined}>
            <Icon name={n.icon ?? n.path} size={22} />
            <span>{n.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
