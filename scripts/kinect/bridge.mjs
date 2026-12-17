import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'

class ReaderSetupError extends Error {}
class MissingSdk extends ReaderSetupError {}

export async function startReader(model, signal, env = process.env) {
  const v1 = model === 'v1'
  const version = v1 ? 'v1.8' : 'v2.0'
  const sdk = [env[v1 ? 'KINECTSDK10_DIR' : 'KINECTSDK20_DIR'],
    ...[env.ProgramW6432, env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean)
      .map(root => join(root, 'Microsoft SDKs', 'Kinect', version))]
    .filter(Boolean).map(root => join(root, 'Assemblies', 'Microsoft.Kinect.dll')).find(existsSync)
  if (!sdk) throw new MissingSdk('Kinect for Windows SDK ' + version + ' was not found.')
  const compiler = ['Framework64', 'Framework']
    .map(dir => join(env.SystemRoot, 'Microsoft.NET', dir, 'v4.0.30319', 'csc.exe')).find(existsSync)
  if (!compiler) throw new ReaderSetupError('Install .NET Framework 4.8 to run Kinect.')
  const dir = await mkdtemp(join(tmpdir(), 'stepworks-kinect-'))
  const cleanup = () => rm(dir, { recursive: true, force: true, maxRetries: 4 }).catch(() => {})
  try {
    const exe = join(dir, 'Reader.exe')
    const dll = join(dir, 'Microsoft.Kinect.dll')
    await copyFile(sdk, dll)
    await promisify(execFile)(compiler, ['/nologo', '/define:' + model.toUpperCase(),
      '/reference:System.Web.Extensions.dll', '/reference:' + dll, '/out:' + exe,
      join(import.meta.dirname, 'Reader.cs')], { signal, windowsHide: true, timeout: 15000 })
    signal.throwIfAborted()
    const child = spawn(exe, [], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    child.once('close', cleanup)
    return child
  } catch {
    await cleanup()
    throw new ReaderSetupError('Could not build Kinect reader. Check .NET Framework and SDK ' + version + '.')
  }
}

const usbHint = 'Check Kinect power and USB, close other Kinect apps and retry.'

function validPoint(point) {
  return Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)
}

function streamReader(child, model, res, signal, timeout) {
  return new Promise(resolve => {
    let started = false
    let done = false
    const lines = createInterface({ input: child.stdout })
    const timer = setTimeout(() => finish('Reader timed out. ' + usbHint), timeout)
    const abort = () => finish()
    const ended = () => finish((started ? 'Reader disconnected. ' : 'Reader failed to start. ') + usbHint)

    // A failed spawn may never emit stdout EOF. Settle directly on every terminal event.
    function finish(reason) {
      if (done) return
      done = true
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      lines.close()
      if (child.exitCode === null && !child.killed) child.kill('SIGKILL')
      resolve({ started, reason })
    }

    child.on('error', ended)
    child.once('close', ended)
    // readline removes its pipe error listener on close, before the process exits.
    child.stdout.on('error', ended)
    lines.on('error', ended)
    lines.once('close', ended)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) return abort()
    lines.on('line', line => {
      if (done) return
      let frame
      try {
        frame = JSON.parse(line)
      } catch {
        return finish('Invalid frame from Kinect reader.')
      }
      if (frame?.model !== model || !Array.isArray(frame.bodies) ||
          !frame.bodies.every(body => typeof body?.id === 'string' && body.id &&
            validPoint(body.hip) && validPoint(body.shoulder))) {
        return finish('Invalid frame from Kinect reader.')
      }
      timer.refresh()
      started = true
      if (!res.writableNeedDrain && !signal.aborted) res.write('data: ' + JSON.stringify(frame) + '\n\n')
    })
  })
}

export function createKinectHandler(open = startReader, timeout = 10000) {
  return async function serveKinect(req, res) {
    const { host, origin, accept } = req.headers
    const site = req.headers['sec-fetch-site']
    const port = req.socket.localPort
    if (req.method !== 'GET' || req.socket.remoteAddress !== '127.0.0.1' ||
        !['127.0.0.1:' + port, 'localhost:' + port].includes(host) ||
        (origin && origin !== 'http://' + host) || (site && site !== 'same-origin') ||
        (!origin && !site) || accept !== 'text/event-stream') {
      res.writeHead(403).end()
      return
    }
    const model = new URL(req.url, 'http://' + host).searchParams.get('model') ?? 'auto'
    if (!['auto', 'v1', 'v2'].includes(model)) {
      res.writeHead(400).end()
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
    const controller = new AbortController()
    const { signal } = controller
    res.once('close', () => controller.abort())
    const errors = []
    let missing = 0
    for (const version of model === 'auto' ? ['v1', 'v2'] : [model]) {
      if (signal.aborted) return
      try {
        const child = await open(version, signal)
        const { started, reason } = await streamReader(child, version, res, signal, timeout)
        if (started) errors.length = 0
        errors.push(version + ': ' + reason)
        if (started) break
      } catch (error) {
        if (error instanceof MissingSdk) missing++
        errors.push(version + ': ' + (error instanceof ReaderSetupError ? error.message : 'Reader failed to start.'))
      }
    }
    if (signal.aborted) return
    const error = missing === 2
      ? 'Kinect SDK missing. Use SDK 1.8 for Xbox 360 or SDK 2.0 for Xbox One.'
      : errors.join(' ')
    res.end('data: ' + JSON.stringify({ error }) + '\n\n')
  }
}

export const serveKinect = createKinectHandler()
