import {beginEvidence, reportPath} from './release-evidence.mjs'
// Exercise the production bundle and real local bridge with isolated, synthetic SDK inputs.
// Run after npm run build. No real cameras or sensor permissions are requested.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { compiler, compileFixture } from '../tests/fixtures/compile-kinect.mjs'

assert.ok(compiler, 'Windows .NET Framework compiler required')
const root = await mkdtemp(join(tmpdir(), 'stepworks-wall-test-'))
const poseFile = join(root, 'pose')
const pose = name => writeFile(poseFile, name)
const runs = []
const errors = []
let server, browser
try {
  for (const model of ['v1', 'v2']) await compileFixture(join(root, model), model)
  server = spawn(process.execPath, ['scripts/serve-release.mjs'], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: {...process.env, PORT: '0', STEPWORKS_TEST_POSE: poseFile,
      KINECTSDK10_DIR: join(root, 'v1'), KINECTSDK20_DIR: join(root, 'v2')},
  })
  const [line] = await once(server.stdout, 'data', {signal: AbortSignal.timeout(8000)})
  const base = String(line).trim().split(' ').at(-1)
  const evidence = await beginEvidence(base)
  const report = reportPath('artifacts/wall-check','wall',evidence)
  const out = report.slice(0,-5)
  await mkdir(out,{recursive:true})
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  })
  for (const [model, id] of [
    ['v1','ridge-run'], ['v2','powder-line'], ['auto','powder-line'], ['v2','ridge-run'],
  ]) {
    const p = await browser.newPage({viewport:{width:1280,height:720}})
    p.setDefaultTimeout(10000)
    p.on('pageerror', e => errors.push(e.message))
    const click = name => p.getByRole('button', {name, exact:true}).click()
    const shot = name => p.screenshot({path:out+'/'+id+'-'+model+'-'+name+'.png'})
    const phase = async key => {
      await p.locator('.wall-ui[data-phase="'+key+'"],[data-stage-error]').first().waitFor()
      assert.equal(await p.locator('[data-stage-error]').count(),0,'Stage stopped')
    }
    const distance = () => p.locator('.wall-ui').getAttribute('data-distance')
    const sessions = []
    p.on('request', req => {
      if (req.resourceType() === 'eventsource') sessions.push(new URL(req.url()).searchParams.get('model'))
    })
    await p.goto(base)
    await p.getByRole('radio', {name:'POV sports'}).click()
    assert.equal(await p.locator('li button').count(), 2)
    await p.getByRole('radio', {name:'Floor',exact:true}).click()
    assert.equal(await p.locator('li button').count(), 0)
    await p.getByRole('radio', {name:'Wall',exact:true}).click()
    await p.locator('li button').filter({has:p.locator('img[data-pilot-cover="'+id+'"]')}).click()
    await phase('ready')
    await p.evaluate(() => document.fonts.ready)
    await shot('start')
    await click('Play with Kinect')
    assert.equal(sessions.length, 0)
    await pose('neutral')
    await click('Connect Kinect')
    await click('Cancel')
    await phase('ready')
    await click('Play with Kinect')
    await p.locator('select').selectOption(model)
    const reversed = model === 'auto'
    if (reversed) await p.getByLabel('Reverse steering').check()
    await click('Connect Kinect')
    await phase('countdown')
    await phase('running')
    // The SDK runs in real time while the game caps its frame step. Hold each
    // gesture until the browser has observed its effect, even during screenshots.
    await pose('right')
    await p.waitForFunction(sign => sign * Number(document.querySelector('.wall-ui').dataset.x) > 1, reversed ? -1 : 1)
    await shot('turn')
    await pose('left')
    await p.waitForFunction(sign => sign * Number(document.querySelector('.wall-ui').dataset.x) < -1, reversed ? -1 : 1)
    // Delay the first observer beyond the 650 ms feedback window. A dip must still be available.
    if (!runs.length) await p.waitForTimeout(850)
    assert.equal(await p.getByText('Boost', {exact:true}).count(), 0)
    await pose('dip')
    await p.getByText('Boost', {exact:true}).waitFor()
    await pose('lost')
    await phase('lost')
    const lost = await distance()
    await shot('lost')
    await p.waitForTimeout(300)
    assert.equal(await distance(), lost)
    await pose('neutral')
    await phase('countdown')
    assert.equal(await distance(), lost)
    await phase('running')
    await p.waitForFunction(n => Number(document.querySelector('.wall-ui').dataset.distance) > n, Number(lost))
    await click('Kinect controls')
    await click('Disconnect')
    await phase('paused')
    await click('Resume')
    await phase('running')
    await p.keyboard.down('ArrowLeft')
    await p.waitForFunction(() => Number(document.querySelector('.wall-ui').dataset.x) < -1)
    await p.keyboard.up('ArrowLeft')
    await p.keyboard.press('Escape')
    await phase('paused')
    await click('Restart')
    await phase('countdown')
    assert.equal(Number(await distance()), 0)
    assert.deepEqual(sessions, ['auto',model])
    assert.equal(await p.locator('[data-stage-error]').count(),0)
    await click('Back')
    await p.getByRole('heading',{name:'Stepworks',exact:true}).waitFor()
    runs.push({id,model,sessions})
    await p.close()
    console.log(id+' completed with simulated '+(reversed?'auto (v1, reverse steering)':model)+' input')
  }
  assert.deepEqual(errors, [])
  await evidence.verify()
  await writeFile(report,JSON.stringify({...evidence,runs},null,2))
} finally {
  await browser?.close()
  server?.kill()
  await rm(root, {recursive:true,force:true,maxRetries:4})
}
