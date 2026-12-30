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
  // The optional 3D map hasn't been visited online. The fallback still lets
  // players select a city and read the map status in either orientation.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#adventure').click()
  await page.locator('#cityTag').waitFor()
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 720, height: 480 },
  ]) {
    await page.setViewportSize(viewport)
    const statusBottom = await page.locator('#mapLoading').evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect().bottom
    })
    const city = await page.locator('#cityTag').boundingBox()
    const play = await page.locator('#deploy').boundingBox()
    assert.ok(city.y > statusBottom && city.y + city.height < play.y)
  }
  await page.locator('#closeMap').click()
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
