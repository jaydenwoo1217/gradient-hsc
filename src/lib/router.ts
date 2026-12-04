import { useEffect, useState } from 'react'

export type Route = { path: string; params: URLSearchParams; rest: string }

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, qs] = h.split('?')
  const [path, ...rest] = p.split('/')
  return { path: path || 'home', params: new URLSearchParams(qs ?? ''), rest: decodeURIComponent(rest.join('/')) }
}

export function useRoute(): Route {
  const [r, setR] = useState(parse)
  useEffect(() => {
    const f = () => {
      setR(parse())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return r
}

export const go = (to: string) => {
  location.hash = to.startsWith('#') ? to : `#/${to}`
}
