import { useEffect } from 'react'
import { useRoute, type Route } from './lib/router'
import { useStore } from './lib/store'
import { COURSES } from './data/syllabus'
import { Home } from './views/Home'
import { Practice } from './views/Practice'
import { MapView } from './views/MapView'
import { Exam } from './views/Exam'
import { Library } from './views/Library'
import { Mistakes } from './views/Mistakes'
import { Settings } from './views/Settings'
import { Onboarding, SharedQuestion, TutorPage } from './views/Misc'

const NAV = [
  { path: 'home', icon: '⌂', label: 'Home' },
  { path: 'practice', icon: '✎', label: 'Practice' },
  { path: 'exam', icon: '⏱', label: 'Exam' },
  { path: 'map', icon: '◎', label: 'Syllabus' },
  { path: 'tutor', icon: '💬', label: 'Tutor' },
  { path: 'library', icon: '📚', label: 'Library' },
  { path: 'mistakes', icon: '↺', label: 'Mistakes' },
  { path: 'settings', icon: '⚙', label: 'Settings' },
]
const MOBILE = ['home', 'practice', 'exam', 'map', 'settings']

function View({ route }: { route: Route }) {
  switch (route.path) {
    case 'practice':
      return <Practice route={route} />
    case 'map':
      return <MapView route={route} />
    case 'exam':
      return <Exam />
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
  const course = useStore((s) => s.profile.course)
  const theme = useStore((s) => s.settings.theme)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  if (!onboarded && route.path !== 'q') return <Onboarding />

  return (
    <div className="shell">
      <nav className="side">
        <a className="brand" href="#/home">
          <span className="logo">∇</span>
          <span>
            Gradient
            <small>{COURSES[course].short}</small>
          </span>
        </a>
        {NAV.map((n) => (
          <a key={n.path} href={`#/${n.path}`} className={route.path === n.path ? 'on' : ''}>
            <span className="ni">{n.icon}</span>
            {n.label}
          </a>
        ))}
      </nav>
      <main>
        <View route={route} />
      </main>
      <nav className="tabbar">
        {NAV.filter((n) => MOBILE.includes(n.path)).map((n) => (
          <a key={n.path} href={`#/${n.path}`} className={route.path === n.path ? 'on' : ''}>
            <span className="ni">{n.icon}</span>
            <span>{n.label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
