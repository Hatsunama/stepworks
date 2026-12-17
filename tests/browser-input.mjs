import {exercisePointers} from './fixtures/stage-input.mjs'
// Standalone browser regression. Uses an ephemeral development server, never the release.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
const server = await createServer({optimizeDeps:{entries:["index.html"]},server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false}})
await server.listen()
let browser
try {
  browser = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'})
  const page = await browser.newPage()
  page.setDefaultTimeout(4000)
  page.setDefaultNavigationTimeout(60000)
  const route = server.resolvedUrls.local[0]+'play/step-soup'
  await page.goto(route)
  await page.locator('canvas').waitFor()
  await page.mouse.move(300,300)
  await page.mouse.down()
  await page.mouse.move(500,300,{steps:10})
  await page.locator('canvas[data-active-pointers="1"][data-moved-pointers="1"]').waitFor()
  await page.mouse.up()
  await page.locator('canvas[data-active-pointers=""]').waitFor()
  const workload = () => page.evaluate(exercisePointers,{duration:700,id:'step-soup'})
  await page.addInitScript(()=>{const type=location.search.slice(1);if(type)window.addEventListener(type,e=>e.stopImmediatePropagation(),true)})
  for (const type of ['pointerdown','pointermove','pointercancel','blur']) {
    await page.goto(route+'?'+type)
    await page.locator('canvas[data-active-pointers=""]').waitFor()

    await assert.rejects(workload(), /consumed/, type+' must reach the game')
  }
  await page.goto(route)
  await page.locator('canvas[data-active-pointers=""]').waitFor()
  assert.equal((await workload()).remaining,0)
  await page.addInitScript(()=>{ HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto(route)
  await page.locator('[data-stage-error]').waitFor()
  assert.match(await page.locator('[data-stage-error]').innerText(), /unavailable/)
} finally {
  await browser?.close()
  await server.close()
}


