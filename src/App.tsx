import { useCallback, useEffect, useState } from 'react'
import { Library } from '@/ui/Library'
import { Stage } from '@/ui/Stage'

function readPathname(): string {
  return window.location.pathname
}

export function go(to: string): void {
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function playIdFromPath(pathname: string): string | null {
  const match = /^\/play\/([^/]+)\/?$/.exec(pathname)
  return match ? decodeURIComponent(match[1]) : null
}

export default function App() {
  const [pathname, setPathname] = useState(readPathname)

  useEffect(() => {
    const onPop = () => setPathname(readPathname())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const playId = playIdFromPath(pathname)
  const onPlay = useCallback((id: string) => {
    go(`/play/${encodeURIComponent(id)}`)
  }, [])
  const onBack = useCallback(() => {
    go('/')
  }, [])

  if (playId !== null) {
    return <Stage gameId={playId} onBack={onBack} />
  }

  return <Library onPlay={onPlay} />
}