import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Use real touch hit testing and a fixed game clock so a fast swipe cannot
// accidentally span different simulation ticks on slow software renderers.
const server = process.env.TOUCH_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4321 } })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    let queue = [],
      time = 0
    window.requestAnimationFrame = (cb) => queue.push(cb)
    window.advance = () => {
      time += 1000 / 15
      queue.splice(0).forEach((cb) => cb(time))
    }
  })
  await page.goto(process.env.TOUCH_URL ?? server.resolvedUrls.local[0])
  await page.locator('#start').waitFor({ timeout: 45000 })
  const session = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const point = async (selector, id = 1, x = 0.5, y = 0.5) => {
    const b = await page.locator(selector).boundingBox()
    assert.ok(b, selector)
    return { id, x: b.x + b.width * x, y: b.y + b.height * y }
  }
  const tap = async (selector) => {
    await send('touchStart', await point(selector))
    await send('touchEnd')
  }
  const tick = () => page.evaluate(() => window.advance())
  const pressed = () => page.locator('#touchControls .pressed').evaluateAll((nodes) => nodes.map((n) => n.id))
  const time = () => page.locator('#time').textContent()
  await tap('#start')
  await tap('#play')
  await tap('#skip')
  await tick()
  assert.ok(await page.locator('#speech.nearby').isVisible())
  assert.ok(await page.locator('#stick').isVisible())
  const gather = await point('#gather', 2)
  const jump = await point('#jump', 2)
  await send('touchStart', gather)
  await tick()
  assert.equal(await time(), '00.00')
  await send('touchMove', jump)
  await tick()
  assert.notEqual(await time(), '00.00')
  assert.deepEqual(await pressed(), ['gather', 'jump'])
  const bubble = await page.locator('#speech').boundingBox()
  assert.ok(bubble && bubble.y + bubble.height < (await page.locator('#gather').boundingBox()).y)
  await send('touchEnd')
  await tick()
  assert.deepEqual(await pressed(), ['gather'])
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Spread')
  assert.ok(await page.locator('#coherence').isVisible())
  await tap('#gather')
  await tick()
  assert.deepEqual(await pressed(), [])
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Gather')
  await tap('#gather')
  await tick()
  const charge = () => page.locator('#coherence').getAttribute('aria-valuenow')
  const beforePause = await charge()
  await tap('#menu')
  await tick()
  assert.equal(await charge(), beforePause)
  assert.ok(await page.locator('#stick').isHidden())
  await tap('#settings')
  assert.ok(await page.locator('#touchHelp').isVisible())
  await tap('#settingsBack')
  await tap('#restart')
  await tick()
  assert.ok(await page.locator('#coherence').isHidden())
  assert.equal(await page.locator('#gather').getAttribute('aria-pressed'), 'false')
  await page.setViewportSize({ width: 667, height: 375 })
  await tick()
  const cap = await point('#stick', 1, 0.6, 0.5)
  const up = { ...cap, y: cap.y - 50, x: cap.x + 7 }
  await send('touchStart', cap, await point('#jump', 2))
  await send('touchMove', up, await point('#gather', 2))
  await tick()
  assert.deepEqual(await pressed(), ['stick', 'gather'])
  assert.match(await page.locator('#stick i').evaluate((n) => n.style.transform), /^translate\(0px, -/)
  await send('touchCancel')
  await tick()
  assert.deepEqual(await pressed(), ['gather'])
  await tap('#gather')
  await tick()
  assert.deepEqual(await pressed(), [])
  await send('touchStart', up, await point('#gather', 2), await point('#jump', 3))
  await tick()
  assert.deepEqual(await pressed(), ['stick', 'gather', 'jump'])
  await send('touchEnd')
  assert.deepEqual(await pressed(), ['gather'])
  await tap('#choose')
  await tap('#nextCourse')
  assert.equal(await page.locator('#list .current strong').textContent(), 'Volta')
  await tap('#play')
  await tap('#skip')
  await tick()
  assert.equal(await page.locator('#jumpLabel').textContent(), 'Jump')
  assert.ok(await page.locator('#gather').isVisible())
  // Reach NVLink through Volta's two opening jumps and the copper coil.
  const forward = await point('#stick', 1, 0.5, 0.15)
  const jumpButton = await point('#jump', 2)
  const advance = (frames) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.advance()
    }, frames)
  await send('touchStart', forward)
  await advance(15)
  for (const frames of [17, 42]) {
    await send('touchEnd')
    await send('touchStart', forward, jumpButton)
    await advance(frames)
  }
  await send('touchEnd')
  assert.ok(await page.locator('#gather').isHidden())
  assert.equal(await page.locator('#jumpLabel').textContent(), 'Boost')
  const gold = await point('#stick', 1, 0.24, 0.24)
  await send('touchStart', gold)
  await advance(14)
  assert.ok(await page.locator('#jump.charged').isVisible())
  await send('touchStart', gold, await point('#jump', 2))
  await tick()
  assert.equal(await page.locator('#jumpLabel').textContent(), 'Armed')
  await advance(12)
  assert.match(await page.locator('#toast').textContent(), /Peer copy/)
  await send('touchEnd')
  // Wrap past Hopper and redirect the first prism while airborne.
  await tap('#choose')
  await tap('#prevCourse')
  await tap('#prevCourse')
  assert.equal(await page.locator('#list .current strong').textContent(), 'Ada Lovelace')
  await tap('#play')
  await tap('#skip')
  await tick()
  await tap('#jump')
  await advance(4)
  await tap('#gather')
  await tick()
  assert.match(await page.locator('#toast').textContent(), /Refracted/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
