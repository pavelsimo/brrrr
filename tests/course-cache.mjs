import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { levels } from '../src/levels.ts'

const server = await preview({ preview: { host: '127.0.0.1', port: 4387 } })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 350 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  let trainingWorker = false
  page.on('worker', (worker) => {
    if (worker.url().includes('training-worker')) trainingWorker = true
  })
  // Keep the number of frames identical on hardware and software WebGL.
  await page.addInitScript(() => {
    const tasks = []
    let time = 0
    window.requestAnimationFrame = (callback) => tasks.push(callback)
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        time += 100
        tasks.splice(0).forEach((callback) => callback(time))
      }
    }
  })
  const advance = (n) => page.evaluate((count) => window.advance(count), n)
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#start').waitFor({ timeout: 45000 })
  await page.keyboard.press('f')
  // Revisit the first three courses after eviction, including the Hopper model.
  for (const [i, key] of Array.from('1234567890-=1232').entries()) {
    await page.keyboard.press(key)
    if (i === 2) {
      // Volta has not been previewed. Give the artwork a frame before the first draw.
      await advance(1)
      assert.ok(await page.locator('#courseLoad').isVisible())
      assert.equal(await page.locator('#loadNumber').textContent(), 'Course 03')
      assert.equal(await page.locator('#loadName').textContent(), 'Volta')
      assert.equal(await page.locator('#loadTitle').textContent(), 'Coil gardens')
      assert.match(await page.locator('#loadTip').textContent(), /copper coils/)
      assert.equal(await page.locator('#time').textContent(), '00.00')
    }
    await page.evaluate(() => document.querySelector('#skip').click())
    await advance(1)
    assert.ok(await page.locator('#courseLoad').isHidden())
    const expected = levels['1234567890-='.indexOf(key)]
    const title = await page.locator('#course').textContent()
    assert.ok(
      title.toLowerCase().startsWith(expected),
      'Course ' + i + ' expected ' + expected + ' but got ' + title,
    )
    assert.equal(await page.locator('#failure').isVisible(), false)
  }
  await page.keyboard.down('w')
  await advance(16)
  await page.keyboard.up('w')
  await page.keyboard.down('a')
  await advance(64)
  await page.keyboard.up('a')
  await page.keyboard.press('r')
  await page.waitForFunction(() => localStorage.getItem('brrrr.student.hopper.acts1') !== null, null, {
    polling: 100,
    timeout: 30000,
  })
  assert.ok(trainingWorker)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
