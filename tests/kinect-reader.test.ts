import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { compiler, compileFixture } from './fixtures/compile-kinect.mjs'
import { startReader } from '../scripts/kinect/bridge.mjs'

const SystemRoot = process.env.SystemRoot

for (const [model, sdk, id] of [
  ['v1', 'KINECTSDK10_DIR', '2147483647'],
  ['v2', 'KINECTSDK20_DIR', '18446744073709551614'],
]) {
  test(model + ' reader filters untracked bodies and invalid joints and maps the tracked torso', { timeout: 35000 }, async t => {
    if (!compiler) return t.skip('Requires Windows .NET Framework compiler')
    const root = await mkdtemp(join(tmpdir(), 'stepworks-sdk-'))
    t.after(() => rm(root, { recursive: true, force: true, maxRetries: 4 }))
    await compileFixture(root, model)
    const child = await startReader(model, t.signal, { SystemRoot, [sdk]: root })
    const timer = setTimeout(() => child.kill(), 4000)
    try {
      let empty = false
      for await (const line of createInterface({ input: child.stdout })) {
        const frame = JSON.parse(line)
        if (!frame.bodies.length) {
          assert.deepEqual(frame, { model, bodies: [] })
          empty = true
          continue
        }
        assert.ok(empty, 'expected dropout before neutral')
        assert.deepEqual(frame, { model, bodies: [{ id, hip: [.125, -.25, 2], shoulder: [.125, .25, 2.125] }] })
        return
      }
      assert.fail('reader ended before neutral')
    } finally {
      clearTimeout(timer)
      child.kill()
    }
  })
}
