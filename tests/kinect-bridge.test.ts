import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer, get } from 'node:http'
import { test, type TestContext } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createKinectHandler, startReader, serveKinect } from '../scripts/kinect/bridge.mjs'

async function listen(t: TestContext, handler: typeof serveKinect) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  t.after(() => { server.closeAllConnections(); server.close() })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  const connect = (model: string, headers = {}) => fetch(origin + '/kinect?model=' + model, {
    headers: { origin, accept: 'text/event-stream', ...headers },
    signal: AbortSignal.timeout(8000),
  })
  return Object.assign(connect, { origin })
}

const frame = { model: 'v2', bodies: [{ id: '18446744073709551614', hip: [.2, 0, 2], shoulder: [.1, .5, 2] }] }
test('rejects unrelated browser requests before starting a camera', async t => {
  let starts = 0
  const connect = await listen(t, createKinectHandler(() => { starts++; throw Error('unexpected') }))
  assert.equal((await connect('v1', { origin: 'http://elsewhere.example' })).status, 403)
  assert.equal((await connect('auto', { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await connect('auto', { accept: 'text/html' })).status, 403)
  assert.equal((await connect('v3')).status, 400)
  const spoof = get(connect.origin + '/kinect', {
    headers: { host: 'example.org', origin: 'http://example.org', accept: 'text/event-stream' },
  })
  const [response] = await once(spoof, 'response')
  response.resume()
  assert.equal(response.statusCode, 403)
  assert.equal(starts, 0)
})

test('auto falls back after no frames and releases the reader on disconnect, then reconnects', { timeout: 10000 }, async t => {
  const starts: string[] = []
  const stopped: Promise<unknown>[] = []
  const connect = await listen(t, createKinectHandler((model: string) => {
    starts.push(model)
    const child = spawn(process.execPath, ['-e', model === 'v1' ? 'process.exit(1)' :
      'console.log(' + JSON.stringify(JSON.stringify(frame)) + ');setInterval(()=>{},1000)'])
    t.after(() => { child.kill() })
    stopped.push(once(child, 'close'))
    return child
  }))
  for (const model of ['auto', 'v2']) {
    const res = await connect(model)
    assert.match(res.headers.get('content-type')!, /text\/event-stream/)
    const stream = res.body!.getReader()
    const bytes = (await stream.read()).value
    assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes).slice(5)), frame)
    await stream.cancel()
    await Promise.all(stopped)
  }
  assert.deepEqual(starts, ['v1', 'v2', 'v2'])
})
test('missing SDK returns a useful SSE error and closes', async t => {
  const connect = await listen(t, createKinectHandler((model: string, signal: AbortSignal) => startReader(model, signal, {})))
  const res = await connect('v1')
  assert.match(JSON.parse((await res.text()).slice(5)).error, /SDK/)
  const auto = await connect('auto')
  const message = JSON.parse((await auto.text()).slice(5)).error
  assert.match(message, /Xbox 360.*or.*Xbox One/i, 'explain the choice when neither SDK is installed')
})

test('stalled reader is terminated and a new request can report an empty frame', async t => {
  let tries = 0
  const connect = await listen(t, createKinectHandler(() => {
    const child = spawn(process.execPath, ['-e', tries++ === 0
      ? 'setInterval(()=>{},1000)'
      : 'console.log(JSON.stringify({model:"v1",bodies:[]}))'])
    t.after(() => { child.kill() })
    return child
  }, 1000))
  const failure = await connect('v1')
  assert.match(JSON.parse((await failure.text()).slice(5)).error, /timed out.*USB/i)
  const recovered = await connect('v1')
  const [empty, exit] = (await recovered.text()).split('\n\n')
  assert.deepEqual(JSON.parse(empty.slice(5)), { model: 'v1', bodies: [] })
  assert.match(JSON.parse(exit.slice(5)).error, /disconnect.*retry/i)
})

test('asynchronous spawn failure settles immediately and permits fallback', { timeout: 4000 }, async t => {
  const connect = await listen(t, createKinectHandler(async (model: string) => {
    await delay(1)
    if (model === 'v1') return spawn('stepworks-nonexistent-reader.exe', [], { windowsHide: true })
    return spawn(process.execPath, ['-e', 'console.log(JSON.stringify({model:"v2",bodies:[]}))'], { windowsHide: true })
  }))
  const [first, last] = (await (await connect('auto')).text()).split('\n\n')
  assert.deepEqual(JSON.parse(first.slice(5)), { model: 'v2', bodies: [] })
  assert.match(JSON.parse(last.slice(5)).error, /^v2:.*disconnect/i)
  assert.match(await (await connect('v1')).text(), /v1:.*start/i)
})

test('auto reports both models and hides launch exceptions', async t => {
  const connect = await listen(t, createKinectHandler((model: string, signal: AbortSignal) => {
    if (model === 'v1') throw Error('private/path.exe')
    return startReader(model, signal, {})
  }))
  const message = await (await connect('auto')).text()
  assert.doesNotMatch(message, /private/)
  assert.match(message, /v1:.*start.*v2:.*SDK.*2\.0/i)
})

test('malformed frames and startup exits have distinct reasons', async t => {
  for (const line of ['invalid', '{"model":"v1","bodies":[null]}']) {
    const connect = await listen(t, createKinectHandler((model: string) =>
      spawn(process.execPath, ['-e', model === 'v1'
        ? 'console.log(' + JSON.stringify(line + '\n{"model":"v1","bodies":[]}') + ')'
        : 'process.exit(1)'],
        { windowsHide: true })))
    const message = await (await connect('auto')).text()
    assert.doesNotMatch(message, /bodies/, 'ignore buffered frames from a rejected reader')
    assert.match(message, /v1:.*invalid frame.*v2:.*start.*USB/i)
  }
})

test('cancellation during startup kills a late reader and skips fallback', { timeout: 4000 }, async t => {
  const opening = Promise.withResolvers<void>()
  const stopped = Promise.withResolvers<void>()
  const starts: string[] = []
  const connect = await listen(t, createKinectHandler(async (model: string, signal: AbortSignal) => {
    starts.push(model)
    opening.resolve()
    await once(signal, 'abort')
    const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { windowsHide: true })
    t.after(() => { child.kill() })
    child.once('close', () => stopped.resolve())
    return child
  }))
  const request = get(connect.origin + '/kinect', { headers: { origin: connect.origin, accept: 'text/event-stream' } })
  request.on('error', () => {})
  await opening.promise
  request.destroy()
  await stopped.promise
  assert.deepEqual(starts, ['v1'])
})
