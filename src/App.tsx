import { Component, type ReactNode, lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Library } from '@/ui/Library'

const Stage = lazy(async () => ({ default: (await import('@/ui/Stage')).Stage }))

class StageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="grid h-dvh place-content-center gap-4 text-center" data-stage-error>
        <h1 role="alert">The game couldn’t load.</h1>
        <button className="underline" onClick={() => window.location.reload()}>Retry</button>
        <button className="underline" onClick={() => window.location.replace('/')}>Back to Library</button>
      </main>
    )
  }
}

function readPathname(): string {
  return window.location.pathname
}

export function go(to: string): void {
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function playIdFromPath(pathname: string): string | null {
  const match = /^\/play\/([^/]+)\/?$/.exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return ''
  }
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
    return (
      <StageBoundary key={playId}>
        <Suspense fallback={<div className="grid h-dvh place-items-center" role="status">Loading game…</div>}>
          <Stage gameId={playId} onBack={onBack} />
        </Suspense>
      </StageBoundary>
    )
  }

  return <Library onPlay={onPlay} />
}
