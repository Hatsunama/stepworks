import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { exercisePointers } from './fixtures/stage-input.mjs'

const outDir = await mkdtemp(join(tmpdir(), 'soup-budget-'))
let browser, server
try {
  const config = { build: { outDir }, logLevel: 'error' }
  await build(config)
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/play/step-soup')
  await page.locator('canvas').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(260)
  const result = await page.evaluate(exercisePointers, { id: 'step-soup', duration: 8500 })
  const { p50, p90, max, samples, response, participants } = result
  console.log({ p50, p90, max, samples, response, participants })
  assert.ok(p90 <= 60, 'Step Soup p90 exceeded 60 ms')
} finally {
  await browser?.close()
  await server?.close()
  await rm(outDir, { recursive: true, force: true })
}
