import { useCallback, useEffect, useRef, useState } from 'react'
import { createGame } from '@/games/registry'
import { MotionField } from '@/engine/motion'
import type { PointerSample } from '@/engine/motion'
import { Synth } from '@/engine/audio'
import { RoomCamera } from '@/engine/camera'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const IDLE_THRESHOLD = 2.4
const DT_CAP = 0.05
const CALIBRATION_SECONDS = 1

type StageProps = {
  gameId: string
  onBack: () => void
}

export function Stage({ gameId, onBack }: StageProps) {
  const game = createGame(gameId)

  if (game === null) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
        <h1 className="font-heading text-center text-3xl text-foreground">
          That game is not in the dish
        </h1>
        <Button type="button" variant="secondary" onClick={onBack}>
          Back
        </Button>
      </div>
    )
  }

  return <StagePlay game={game} onBack={onBack} />
}

type StagePlayProps = {
  game: NonNullable<ReturnType<typeof createGame>>
  onBack: () => void
}

function StagePlay({ game, onBack }: StagePlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const [idle, setIdle] = useState(false)
  const [loopError, setLoopError] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraMessage, setCameraMessage] = useState('')

  const idleRef = useRef(false)
  const cameraRef = useRef(new RoomCamera())
  const motionRef = useRef(new MotionField())
  const audioRef = useRef(new Synth())
  const pointersRef = useRef(new Map<number, PointerSample>())
  const rafRef = useRef(0)
  const calibratingUntilRef = useRef<number | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])

  useEffect(() => {
    const canvas = canvasRef.current
    const shell = shellRef.current
    if (!canvas || !shell) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motion = motionRef.current
    const audio = audioRef.current
    const camera = cameraRef.current
    let disposed = false
    let inited = false
    let lastTime = performance.now()
    let w = 0
    let h = 0
    let dpr = 1

    const syncIdle = (next: boolean) => {
      if (next === idleRef.current) return
      idleRef.current = next
      setIdle(next)
    }

    const layoutCanvas = () => {
      const rect = shell.getBoundingClientRect()
      const cssW = Math.max(1, Math.floor(rect.width))
      const cssH = Math.max(1, Math.floor(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(cssW * dpr)
      canvas.height = Math.floor(cssH * dpr)
      w = cssW
      h = cssH
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!inited) {
        game.init(w, h)
        inited = true
      } else {
        game.resize(w, h)
      }
    }

    const cssToCanvas = (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = canvas.getBoundingClientRect()
      return { x: clientX - rect.left, y: clientY - rect.top }
    }

    const pointerList = (): PointerSample[] => Array.from(pointersRef.current.values())

    const setPointer = (id: number, clientX: number, clientY: number, down: boolean) => {
      const { x, y } = cssToCanvas(clientX, clientY)
      pointersRef.current.set(id, { id, x, y, down })
    }

    const removePointer = (id: number) => {
      pointersRef.current.delete(id)
    }

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId)
      audio.unlock()
      setPointer(e.pointerId, e.clientX, e.clientY, true)
    }

    const onPointerMove = (e: PointerEvent) => {
      const down = e.buttons !== 0
      setPointer(e.pointerId, e.clientX, e.clientY, down)
    }

    const onPointerUp = (e: PointerEvent) => {
      setPointer(e.pointerId, e.clientX, e.clientY, false)
      removePointer(e.pointerId)
    }

    const onPointerCancel = (e: PointerEvent) => {
      removePointer(e.pointerId)
    }

    layoutCanvas()
    const resizeObserver = new ResizeObserver(() => layoutCanvas())
    resizeObserver.observe(shell)

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)

    const tick = (now: number) => {
      if (disposed) return
      let dt = (now - lastTime) / 1000
      lastTime = now
      if (dt > DT_CAP) dt = DT_CAP

      const calUntil = calibratingUntilRef.current
      if (calUntil !== null) {
        camera.accumulate()
        if (now >= calUntil) {
          camera.commitBaseline()
          calibratingUntilRef.current = null
          setCameraOpen(false)
        }
      }

      try {
        const blobs = camera.sample(w, h)
        motion.begin(pointerList(), blobs)
        motion.step(dt, w, h)
        syncIdle(motion.idleFor > IDLE_THRESHOLD)

        const frame = {
          w,
          h,
          dt,
          time: motion.time,
          motion,
          audio,
        }
        game.update(frame)
        game.draw(ctx, frame)
        if (hudRef.current) {
          hudRef.current.textContent = game.hud()
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setLoopError(message)
        return
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      disposed = true
      cancelAnimationFrame(rafRef.current)
      resizeObserver.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      audio.dispose()
      camera.stop()
      pointersRef.current.clear()
    }
  }, [game])

  const startCamera = useCallback(async () => {
    const camera = cameraRef.current
    setCameraMessage('')
    await camera.start()
    const status = camera.status
    if (status === 'live') {
      camera.accumulate()
      calibratingUntilRef.current = performance.now() + CALIBRATION_SECONDS * 1000
      return
    }
    if (status === 'denied' || status === 'missing') {
      setCameraMessage(camera.message)
    }
  }, [])

  const title = game.meta.title

  return (
    <div ref={shellRef} className="stage-shell relative h-dvh w-full overflow-hidden bg-background">
      <canvas ref={canvasRef} className="play-surface" aria-label={title} />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4">
        <Button
          type="button"
          variant="secondary"
          className="pointer-events-auto shadow-md"
          onClick={onBack}
        >
          Back
        </Button>
        <h1 className="font-heading pointer-events-auto max-w-[50%] truncate text-center text-lg text-foreground drop-shadow-sm sm:text-xl">
          {title}
        </h1>
        <Button
          type="button"
          variant="outline"
          className="pointer-events-auto shadow-md"
          onClick={() => setCameraOpen(true)}
        >
          Camera
        </Button>
      </div>

      <div
        ref={hudRef}
        className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-[min(100%,20rem)] text-sm text-foreground/90 drop-shadow-md"
      />

      {idle ? (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center bg-background/50 p-8 pb-16"
          aria-hidden
        >
          <p className="max-w-lg text-center text-base text-foreground/95">
            {game.meta.howTo}
          </p>
        </div>
      ) : null}

      {loopError ? (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background/90 p-6">
          <p className="max-w-md text-center text-destructive">{loopError}</p>
          <Button type="button" onClick={onBack}>
            Back
          </Button>
        </div>
      ) : null}

      <CameraDialog
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        message={cameraMessage}
        onConfirm={startCamera}
      />
    </div>
  )
}

type CameraDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  message: string
  onConfirm: () => void
}

function CameraDialog({ open, onOpenChange, message, onConfirm }: CameraDialogProps) {
  const showFallback = message.length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">Room camera</DialogTitle>
          <DialogDescription>
            The room becomes the controller. Stand where the camera can see you,
            then hold still while the baseline is captured.
          </DialogDescription>
        </DialogHeader>
        {showFallback ? (
          <p className="text-sm text-muted-foreground">{message}</p>
        ) : null}
        <DialogFooter className="gap-2 sm:gap-0">
          {showFallback ? (
            <Button type="button" onClick={() => onOpenChange(false)}>
              Keep using the pointer
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={onConfirm}>
                Use camera
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}