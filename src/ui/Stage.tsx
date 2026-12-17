import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createGame } from '@/games/registry'
import { wallSession } from '@/games/wall/game'
import { WallControls } from '@/ui/WallControls'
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
const CLEAR_ROOM_SECONDS = 3
const CALIBRATION_SECONDS = 1

type CameraPhase = 'off' | 'starting' | 'waiting' | 'capturing' | 'live'

type StageProps = {
  gameId: string
  onBack: () => void
}

export function Stage({ gameId, onBack }: StageProps) {
  const game = useMemo(() => createGame(gameId), [gameId])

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

  return <StagePlay key={gameId} game={game} onBack={onBack} />
}

type StagePlayProps = {
  game: NonNullable<ReturnType<typeof createGame>>
  onBack: () => void
}

function StagePlay({ game, onBack }: StagePlayProps) {
  const wall = wallSession(game)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const [idle, setIdle] = useState(false)
  const [loopError, setLoopError] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraMessage, setCameraMessage] = useState('')
  const [cameraPhase, setCameraPhase] = useState<CameraPhase>('off')
  const [camera] = useState(() => new RoomCamera())
  const [motion] = useState(() => new MotionField())
  const [audio] = useState(() => new Synth())

  const idleRef = useRef(false)
  const stageFailedRef = useRef(false)
  const cameraOpenRef = useRef(false)
  const cameraAttemptRef = useRef(0)
  const cameraPhaseRef = useRef<CameraPhase>('off')
  const calibrationRef = useRef<{ startsAt: number; endsAt: number | null } | null>(null)

  const changePhase = useCallback((phase: CameraPhase) => {
    cameraPhaseRef.current = phase
    setCameraPhase(phase)
  }, [])

  const stopCamera = useCallback(() => {
    cameraAttemptRef.current++
    calibrationRef.current = null
    camera.stop()
  }, [camera])

  const changeCameraOpen = useCallback((open: boolean) => {
    cameraOpenRef.current = open
    setCameraOpen(open)
    if (open) {
      setCameraMessage('')
    } else if (cameraPhaseRef.current !== 'live') {
      stopCamera()
      changePhase('off')
    }
  }, [changePhase, stopCamera])

  const cameraFailed = useCallback(() => {
    stopCamera()
    audio.dispose()
    changePhase('off')
    changeCameraOpen(true)
    setCameraMessage('Camera frames could not be read. The pointer still plays.')
  }, [audio, changeCameraOpen, changePhase, stopCamera])

  useEffect(() => {
    if (wall) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented && !cameraOpenRef.current) onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack, wall])

  useEffect(() => {
    const canvas = canvasRef.current
    const shell = shellRef.current
    if (!canvas || !shell) return

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      stageFailedRef.current = true
      setLoopError('The play surface is unavailable.')
      return
    }

    stageFailedRef.current = false
    let disposed = false
    let inited = false
    let lastTime = performance.now()
    let raf = 0
    let w = 0
    let h = 0
    let resizeObserver: ResizeObserver | null = null
    const pointers = new Map<number, PointerSample>()
    const tappedPointers = new Map<number, PointerSample>()
    const pressed = new Set<number>()
    const released = new Set<number>()
    // Publish IDs only after a successful game frame. No coordinates or camera samples.
    const moved = new Set<number>()
    const publishPointers = () => {
      const down = motion.pointers.filter(p => p.down).map(p => p.id)
      const active = down.join(',')
      let changed = canvas.dataset.activePointers !== active
      if (changed) {
        canvas.dataset.activePointers = active
        for (const id of moved) if (!down.includes(id)) moved.delete(id)
      }
      for (const id of motion.pressedIds) if (moved.delete(id)) changed = true
      if (moved.size < down.length) {
        for (const b of motion.blobs) {
          if (b.source === 'pointer' && (b.vx || b.vy) && down.includes(b.id) && !moved.has(b.id)) {
            moved.add(b.id)
            changed = true
          }
        }
      }
      if (changed) canvas.dataset.movedPointers = down.filter(id => moved.has(id)).join(',')
    }

    const syncIdle = (next: boolean) => {
      if (next === idleRef.current) return
      idleRef.current = next
      setIdle(next)
    }

    const layoutCanvas = () => {
      const rect = shell.getBoundingClientRect()
      const cssW = Math.max(1, Math.floor(rect.width))
      const cssH = Math.max(1, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2,
        wall ? Math.sqrt(3000000 / (cssW * cssH)) : Infinity)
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

    const setPointer = (e: PointerEvent, down: boolean) => {
      const rect = canvas.getBoundingClientRect()
      pointers.set(e.pointerId, {
        id: e.pointerId,
        timeStamp: e.timeStamp,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        down,
      })
    }

    const endPointer = (id: number) => {
      const pointer = pointers.get(id)
      if (pointer?.down) {
        released.add(id)
        if (pressed.has(id)) tappedPointers.set(id, { ...pointer, down: false })
      }
      pointers.delete(id)
    }

    const clearPointers = () => {
      pressed.clear()
      tappedPointers.clear()
      for (const id of pointers.keys()) {
        endPointer(id)
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (cameraOpenRef.current || wall?.dialog) return
      canvas.setPointerCapture(e.pointerId)
      if (!wall?.muted) audio.unlock()
      if (!pointers.get(e.pointerId)?.down) pressed.add(e.pointerId)
      tappedPointers.delete(e.pointerId)
      setPointer(e, true)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (cameraOpenRef.current || wall?.dialog) return
      const wasDown = pointers.get(e.pointerId)?.down === true
      if (wasDown && e.buttons === 0) endPointer(e.pointerId)
      setPointer(e, wasDown && e.buttons !== 0)
    }

    const onPointerUp = (e: PointerEvent) => {
      if (pointers.get(e.pointerId)?.down) setPointer(e, true)
      endPointer(e.pointerId)
    }

    const onPointerCancel = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return
      pressed.delete(e.pointerId)
      tappedPointers.delete(e.pointerId)
      endPointer(e.pointerId)
    }

    const onPointerLeave = (e: PointerEvent) => {
      if (!canvas.hasPointerCapture(e.pointerId)) endPointer(e.pointerId)
    }

    const halt = () => {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(raf)
      resizeObserver?.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('lostpointercapture', onPointerCancel)
      window.removeEventListener('blur', clearPointers)
      wall?.disconnect()
      stopCamera()
      audio.dispose()
      clearPointers()
    }

    const failStage = (error: unknown) => {
      stageFailedRef.current = true
      halt()
      changePhase('off')
      cameraOpenRef.current = false
      setCameraOpen(false)
      setLoopError(error instanceof Error ? error.message : String(error))
    }

    const cameraFrame = (now: number, dt: number) => {
      try {
        const calibration = calibrationRef.current
        if (calibration && now >= calibration.startsAt) {
          if (calibration.endsAt === null) {
            calibration.endsAt = now + CALIBRATION_SECONDS * 1000
            changePhase('capturing')
          }
          camera.accumulate(dt)
          if (!calibrationRef.current) return []
          if (now >= calibration.endsAt) {
            if (!camera.commitBaseline()) throw new Error('No camera frames arrived.')
            calibrationRef.current = null
            changePhase('live')
            changeCameraOpen(false)
          }
          return []
        }
        return camera.sample(w, h, dt)
      } catch {
        cameraFailed()
        return []
      }
    }

    const tick = (now: number) => {
      if (disposed) return
      const elapsed = Math.max(0, (now - lastTime) / 1000)
      lastTime = now
      const dt = Math.min(elapsed, DT_CAP)

      try {
        const blobs = cameraFrame(now, elapsed)
        if ((cameraOpenRef.current || wall?.dialog) && pointers.size) clearPointers()
        const samples = [...pointers.values()]
        for (const [id, pointer] of tappedPointers) {
          if (!pointers.has(id)) samples.push(pointer)
        }
        motion.begin(samples, blobs, { pressed, released })
        tappedPointers.clear()
        pressed.clear()
        released.clear()
        motion.step(dt, w, h, elapsed)
        if (!wall) syncIdle(motion.idleFor > IDLE_THRESHOLD)

        const frame = { w, h, dt, time: motion.time, motion, audio }
        game.update(frame)
        game.draw(ctx, frame)
        if (hudRef.current) hudRef.current.textContent = game.hud()
        if (dt > 0) publishPointers()
      } catch (error) {
        failStage(error)
        return
      }

      raf = requestAnimationFrame(tick)
    }

    const resize = () => {
      if (disposed) return
      try {
        layoutCanvas()
      } catch (error) {
        failStage(error)
      }
    }

    resize()
    if (disposed) return
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(shell)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)
    canvas.addEventListener('pointerleave', onPointerLeave)
    canvas.addEventListener('lostpointercapture', onPointerCancel)
    window.addEventListener('blur', clearPointers)
    raf = requestAnimationFrame(tick)
    return halt
  }, [audio, camera, cameraFailed, changeCameraOpen, changePhase, game, motion, stopCamera, wall])

  const startCamera = async () => {
    if (!cameraOpenRef.current || stageFailedRef.current || cameraPhaseRef.current !== 'off') return
    const attempt = ++cameraAttemptRef.current
    changePhase('starting')
    setCameraMessage('')
    await camera.start(cameraFailed)
    if (attempt !== cameraAttemptRef.current) return
    if (camera.status === 'live') {
      calibrationRef.current = {
        startsAt: performance.now() + CLEAR_ROOM_SECONDS * 1000,
        endsAt: null,
      }
      changePhase('waiting')
    } else {
      changePhase('off')
      setCameraMessage(camera.message)
    }
  }

  const title = game.meta.title

  return (
    <div ref={shellRef} data-art-pilot className="stage-shell relative h-dvh w-full overflow-hidden bg-background">
      <canvas ref={canvasRef} className="play-surface" aria-label={title} />

      {wall && !loopError ? (
        <WallControls wall={wall} title={title} onBack={onBack} audio={audio} />
      ) : null}

      {!wall ? <>
      <div className="stage-toolbar pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-4">
        <Button
          type="button"
          variant="secondary"
          className="pointer-events-auto shadow-md"
          onClick={onBack}
        >
          Back
        </Button>
        <h1 className="stage-title font-heading pointer-events-auto max-w-[50%] truncate text-center text-lg text-foreground drop-shadow-sm sm:text-xl">
          {title}
        </h1>
        <Button
          type="button"
          variant="outline"
          className="pointer-events-auto shadow-md"
          onClick={() => changeCameraOpen(true)}
          disabled={loopError !== null}
        >
          Camera
        </Button>
      </div>

      <div
        ref={hudRef}
        className="stage-hud pointer-events-none absolute bottom-4 left-4 z-10 max-w-[min(100%,20rem)] text-sm text-foreground/90 drop-shadow-md"
      />

      {idle ? (
        <div
          className="stage-idle pointer-events-none absolute inset-0 z-10 flex items-end justify-center bg-background/50 p-8 pb-16"
          aria-hidden
        >
          <p className="max-w-lg text-center text-base text-foreground/95">
            {game.meta.howTo}
          </p>
        </div>
      ) : null}

      </> : null}

      {loopError !== null ? (
        <div data-stage-error className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background/90 p-6">
          <p className="max-w-md text-center text-destructive">{loopError}</p>
          <Button type="button" onClick={onBack}>
            Back
          </Button>
        </div>
      ) : null}

      {!wall && <CameraDialog
        open={cameraOpen}
        onOpenChange={changeCameraOpen}
        message={cameraMessage}
        phase={cameraPhase}
        onConfirm={startCamera}
        onStop={() => {
          changePhase('off')
          changeCameraOpen(false)
        }}
      />}
    </div>
  )
}

type CameraDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  message: string
  phase: CameraPhase
  onConfirm: () => void
  onStop: () => void
}

function CameraDialog({ open, onOpenChange, message, phase, onConfirm, onStop }: CameraDialogProps) {
  const description = {
    off: 'Leave the camera view empty for calibration. After allowing camera access, step out of view within three seconds. Step back in when this dialog closes.',
    starting: 'Waiting for camera access.',
    waiting: 'Step out of the camera view. Capture starts shortly.',
    capturing: 'Capturing the empty room. Step back in when this dialog closes.',
    live: 'The room camera is active.',
  }[phase]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">Room camera</DialogTitle>
          <DialogDescription aria-live="polite">{description}</DialogDescription>
        </DialogHeader>
        {message ? (
          <p className="text-sm text-muted-foreground" role="status">{message}</p>
        ) : null}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {message ? 'Keep using the pointer' : phase === 'live' ? 'Done' : 'Cancel'}
          </Button>
          {phase === 'off' ? (
            <Button type="button" onClick={onConfirm}>
              {message ? 'Retry' : 'Use camera'}
            </Button>
          ) : null}
          {phase === 'live' ? (
            <Button type="button" onClick={onStop}>Turn off camera</Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
