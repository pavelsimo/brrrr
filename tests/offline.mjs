import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4329 } })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#start').waitFor({ timeout: 45000 })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 45000 })
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('#start').waitFor({ timeout: 45000 })
  await page.locator('#start').click()
  assert.ok(await page.locator('#play').isVisible())
  await page.locator('#play').click()
  await page.locator('#skip').click()
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#time').textContent !== '00.00')
  await page.goBack()
  assert.ok(await page.locator('#resume').isVisible())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
