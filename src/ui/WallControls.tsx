import { useEffect, useReducer, useRef, useState } from 'react'
import {
  ArrowLeft, Bike, ChevronRight, Flag, Maximize, Minimize, MountainSnow,
  Pause, Play, RotateCcw, ScanLine, Volume2, VolumeX,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { WallSession } from '@/games/wall/session'
import type { Synth } from '@/engine/audio'
import './wall.css'

type Props = { wall: WallSession; title: string; onBack: () => void; audio: Synth }
const controls = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyA', 'KeyD', 'KeyS', 'Space'])
const points = new Intl.NumberFormat('en-US')

export function WallControls({ wall, title, onBack, audio }: Props) {
  const [, refresh] = useReducer(n => n + 1, 0)
  const [model, setModel] = useState<'auto' | 'v1' | 'v2'>('auto')
  const [fullError, setFullError] = useState(false)
  const wake = () => { if (!wall.muted) audio.unlock() }
  const start = () => {
    wake()
    if (wall.ride.finished) wall.restart()
    else wall.start()
  }
  const trigger = useRef<HTMLButtonElement | null>(null)
  const open = (event: React.MouseEvent<HTMLButtonElement>) => {
    trigger.current = event.currentTarget
    wall.openSetup()
  }

  useEffect(() => {
    const unsubscribe = wall.subscribe(refresh)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const preference = () => wall.setReducedMotion(reduce.matches)
    preference()
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || wall.dialog || e.ctrlKey || e.altKey || e.metaKey) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.repeat) return
        if (wall.phase === 'running' || wall.phase === 'countdown') wall.pause()
        else if (wall.phase === 'paused' && e.code === 'KeyP') wall.start()
        else if (e.code === 'Escape') onBack()
        return
      }
      if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return
      if (!controls.has(e.code) && e.code !== 'Enter') return
      e.preventDefault()
      if (wall.sensor || e.repeat) return
      if (!wall.muted) audio.unlock()
      if (wall.phase === 'ready' || (wall.phase === 'paused' && e.code === 'Enter')) wall.start()
      if (wall.phase === 'finished' && e.code === 'Enter') wall.restart()
      if (controls.has(e.code)) wall.keys.add(e.code)
    }
    const release = (e: KeyboardEvent) => { wall.keys.delete(e.code) }
    const pause = () => wall.pause()
    const visibility = () => { if (document.hidden) pause() }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('fullscreenchange', refresh)
    reduce.addEventListener('change', preference)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('fullscreenchange', refresh)
      reduce.removeEventListener('change', preference)
    }
  }, [audio, onBack, wall])

  const {phase, ride, sensor} = wall
  const ready = phase === 'ready'
  const finish = phase === 'finished'
  const paused = phase === 'paused'
  const lost = phase === 'lost'
  const bike = ride.sport === 'bike'
  const active = phase === 'running' || phase === 'countdown'
  const full = !!document.fullscreenElement
  const pose = wall.calibration
  const needsRider = finish && sensor && pose.status !== 'ready'
  const setupPrompt = !sensor ? 'Looking for Kinect…'
    : pose.status === 'waiting' ? 'Kinect ' + sensor + ' · Step into view'
    : pose.status === 'ambiguous' ? 'Multiple riders detected. Leave only one rider in view.'
    : pose.status === 'upright' ? 'Stand upright and face the wall.'
    : 'Hold still and face forward'
  const toggleFull = async () => {
    try {
      if (full) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      setFullError(false)
    } catch { setFullError(true) }
  }
  const camera = (large: boolean) => (
    <button aria-label={large ? undefined : 'Kinect controls'} title="Kinect motion controls" className={large ? 'wall-action' : 'wall-icon'} onClick={open}>
      <ScanLine />{large && 'Play with Kinect'}
    </button>
  )

  return (
    <div className="wall-ui" data-phase={phase} data-distance={ride.distance.toFixed(2)} data-x={ride.x.toFixed(2)}>
      <div className="wall-top">
        <button className="wall-icon" aria-label="Back" title="Back to Stepworks" onClick={onBack}><ArrowLeft /></button>
        {ready ? <div className="wall-brand"><MountainSnow /> Stepworks</div> :
          <h1 className="wall-name">{title}</h1>}
        <div className="wall-tools">
          {active && sensor && <span className="wall-tracking">Kinect {sensor} · Tracking on</span>}
          {!ready && camera(false)}
          <button className="wall-icon" aria-label={wall.muted ? 'Unmute' : 'Mute'} onClick={() => {
            wall.toggleSound()
            if (wall.muted) audio.dispose()
            else audio.unlock()
          }}>{wall.muted ? <VolumeX /> : <Volume2 />}</button>
          {document.fullscreenEnabled && <button className="wall-icon" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFull}>
            {full ? <Minimize /> : <Maximize />}
          </button>}
          {active && <button className="wall-icon" aria-label="Pause" onClick={() => wall.pause()}><Pause /></button>}
        </div>
      </div>
      {fullError && <div className="wall-feedback" role="status">Fullscreen unavailable</div>}

      {!active ? (
        <section className="wall-intro">
          <div className="wall-discipline">
            {bike ? <Bike /> : <MountainSnow />} {bike ? 'Mountain biking' : 'Snowboarding'}
          </div>
          {ready ? <h1 className="wall-headline">{title}</h1> :
            <h2 className="wall-headline">{finish ? 'Finish' : lost ? 'Tracking lost' : 'Paused'}</h2>}
          {finish ? (
            <div className="wall-result" role="status">
              <b>{points.format(ride.score)} pts</b> · {ride.gates}/{ride.totalGates} gates · {ride.elapsed.toFixed(1)} s
            </div>
          ) : lost ? (
            <p>Return to your starting position and stand upright. Stay centered to resume.</p>
          ) : (
            <p>{bike ? 'Ride through the yellow gates. Hit the ramps and dodge the rocks.' :
              'Carve through the yellow gates. Catch air on the ramps for extra points.'}</p>
          )}
          <div className="wall-actions">
            {ready && camera(true)}
            {needsRider && <button className="wall-action" onClick={open}><ScanLine /> Recalibrate</button>}
            {lost ? <button className="wall-action" onClick={open}><ScanLine /> Recalibrate</button> :
              <button className={ready ? 'wall-alt' : 'wall-action'} onClick={start}>
                {ready ? 'Quick ride' : finish ? 'Ride again' : 'Resume'} <ChevronRight />
              </button>}
            {(paused || lost) && <button className="wall-alt" onClick={() => {
              if (lost) { wall.disconnect(); wall.start() }
              else wall.restart()
            }}>{lost ? <Play /> : <RotateCcw />} {lost ? 'Use keys or touch' : 'Restart'}</button>}
          </div>
          <div className="wall-hint">
            {sensor && !wall.dialog && <div className="wall-connection">
              {paused ? 'Paused · Kinect tracking stays on' : 'Kinect tracking on'}
              <button onClick={() => wall.disconnect()}>Disconnect</button>
            </div>}
            {needsRider ? 'Return to center and stand upright, or recalibrate for a new rider.'
              : sensor ? finish ? 'Bend your knees and rise to ride again.' : 'Lean to steer. Bend your knees briefly to boost.' :
              <><span className="wall-keys">Steer with ← → or drag. Boost with ↓ or drag down.</span>
                <span className="wall-touch">Drag to steer. Drag down to boost.</span></>}
          </div>
        </section>
      ) : (
        <>
          <div className="wall-stats">
            <div className="wall-readout">
              <b>{Math.round(ride.speed * 3.6)} <small>km/h</small></b>
              <span><Flag /> {ride.gates}/{ride.totalGates}</span>
              <b>{points.format(ride.score)} <small>pts</small></b>
            </div>
            <progress value={ride.distance} max={ride.length} aria-label="Course progress" />
          </div>
          {phase === 'countdown' ? <div className="wall-count" role="status">
            <b>{Math.ceil(wall.remaining)}</b>
            <span>{sensor ? 'Lean to steer · Dip to boost' : 'Aim for the yellow gates'}</span>
          </div> : ride.feedbackTime > 0 ? <div className="wall-feedback">
            {ride.feedback}{ride.combo > 1 && ride.feedback.includes('+') ? '  ·  ' + ride.combo + ' in a row' : ''}
          </div> : null}
          <div className="wall-line" aria-label="Steering" role="meter" aria-valuemin={-100} aria-valuemax={100}
            aria-valuenow={Math.round(ride.steer * 100)}>
            <i style={{left: (50 + ride.steer * 46) + '%'}} />
          </div>
        </>
      )}

      <Dialog open={wall.dialog} onOpenChange={value => { if (!value) wall.cancelSetup() }}>
        <DialogContent className="wall-setup" showCloseButton={false} onCloseAutoFocus={event => {
          if (trigger.current?.isConnected) {
            event.preventDefault()
            trigger.current.focus()
          }
        }}>
          <DialogTitle>Kinect wall setup</DialogTitle>
          <DialogDescription>
            Center the sensor below the picture, facing you. Stand where it can see your whole body.
            Face the wall with feet planted and knees relaxed.
          </DialogDescription>
          <div className="wall-tip"><ScanLine /> Lean left or right to steer. Briefly bend your knees for a boost. Ramps launch you automatically.</div>
          {wall.connecting ? <div role="status">
            <strong>{setupPrompt}</strong>
            <progress max={1} value={pose.progress} aria-label="Calibrating" />
          </div> : <>
            <label>Sensor
              <select value={model} onChange={e => setModel(e.target.value as typeof model)}>
                <option value="auto">Auto detect</option>
                <option value="v1">Kinect v1 · Xbox 360</option>
                <option value="v2">Kinect v2 · Xbox One</option>
              </select>
            </label>
            <label><input type="checkbox" checked={wall.mirror} onChange={e => wall.reverse(e.target.checked)} /> Reverse steering</label>
          </>}
          {wall.error && <p role="alert">{wall.error}</p>}
          <p>This browser receives the sensor model, tracking IDs and hip and shoulder positions
            for everyone tracked in view. Tracking stays local and continues during pause and after
            the finish until you disconnect or leave the game.</p>
          <p>Hold still for 1.5 seconds to start.</p>
          <div className="wall-actions">
            {!wall.connecting && <button className="wall-action" onClick={() => {wake(); wall.connect(model)}}>
              {wall.error ? 'Retry' : sensor ? 'Recalibrate' : 'Connect Kinect'}
            </button>}
            {sensor && !wall.connecting && <button className="wall-alt" onClick={() => {wall.disconnect(); wall.cancelSetup()}}>Disconnect</button>}
            <button className="wall-alt" onClick={() => wall.cancelSetup()}>Cancel</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
