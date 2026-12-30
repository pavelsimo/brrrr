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
  await tap('#adventure')
  await tap('#prologue button')
  await page.locator('#mapLoading').waitFor({ state: 'hidden', timeout: 45000 })
  await tap('#mapToggle')
  await tap('#fly')
  assert.ok(await page.locator('#mapOptions').isHidden())
  await send('touchStart', await point('#fabric', 1, 0.35))
  await send('touchMove', await point('#fabric', 1, 0.65))
  for (let i = 0; i < 11; i++) await tick()
  await send('touchEnd')
  assert.equal(await page.locator('#clusterTitle').textContent(), 'Crystal shop')
  await tap('#mapToggle')
  await tap('#fly')
  assert.ok(await page.locator('#mapOptions').isHidden())
  await send('touchStart', await point('#fabric', 1, 0.7))
  await send('touchMove', await point('#fabric', 1, 0.2))
  await send('touchEnd')
  assert.ok(await page.locator('#cluster').isVisible())
  assert.equal(await page.locator('#nodeName').textContent(), '02 · Hopper')
  // Drag the map down to visit the next row, then return to Hopper.
  for (const [from, to, name] of [
    [0.4, 0.6, '07 · Fermi'],
    [0.6, 0.4, '02 · Hopper'],
  ]) {
    await send('touchStart', await point('#fabric', 1, 0.5, from))
    await send('touchMove', await point('#fabric', 1, 0.5, to))
    await send('touchEnd')
    assert.equal(await page.locator('#nodeName').textContent(), name)
  }
  assert.ok(await page.locator('#deploy').isDisabled())
  assert.ok(await page.locator('#deploy').isHidden())
  await tap('#mapToggle')
  await tap('#routeChart button:nth-child(2)')
  assert.ok(await page.locator('#mapOptions').isHidden())
  assert.equal(await page.locator('#nodeName').textContent(), '02 · Hopper')
  await send('touchStart', await point('#fabric', 1, 0.2))
  await send('touchMove', await point('#fabric', 1, 0.7))
  await send('touchEnd')
  assert.equal(await page.locator('#nodeName').textContent(), '01 · Tesla')
  for (let i = 0; i < 15; i++) await tick()
  await tap('#deploy')
  await tap('#skip')
  await tick()
  // Clean HUD puts course selection inside the pause menu.
  assert.ok(await page.locator('#choose').isHidden())
  await tap('#menu')
  await tap('#switch')
  assert.ok(await page.locator('#cluster').isVisible())
  await tap('#mapToggle')
  await tap('#toFree')
  assert.ok(await page.locator('#freePlay').isVisible())
  await tap('#back')
  assert.ok(await page.locator('#resume').isVisible())
  await tap('#switch')
  assert.ok(await page.locator('#cluster').isVisible())
  await tap('#mapToggle')
  await tap('#toFree')
  await tap('#nextCourse') // Tesla → Hopper
  await tap('#play')
  await tap('#skip')
  await tick()
  assert.ok(await page.locator('#speech.nearby').isVisible())
  assert.ok(await page.locator('#stick').isVisible())
  // Both taps finish between frames. No finger needs to stay on Gather.
  await tap('#gather')
  await tick()
  assert.equal(await page.locator('#gather').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Spread')
  await tap('#gather')
  await tick()
  assert.equal(await page.locator('#gather').getAttribute('aria-pressed'), 'false')
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Gather')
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
  for (let i = 0; i < 12; i++) await tick()
  assert.equal(await page.locator('#state').textContent(), 'Warp Pop Ready')
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Blast')
  for (let i = 0; i < 55; i++) await tick()
  assert.equal(await page.locator('#state').textContent(), 'Tap Blast!')
  assert.equal(await page.locator('#lanes').textContent(), '4')
  for (let i = 0; i < 10; i++) await tick()
  assert.equal(await page.locator('#lanes').textContent(), '3')
  assert.equal(await page.locator('#gatherLabel').textContent(), 'Blast')
  assert.equal(await page.locator('#gather').getAttribute('aria-pressed'), 'true')
  await tap('#gather')
  await tick()
  assert.equal(await page.locator('#state').textContent(), 'WARP POP!')
  assert.deepEqual(await pressed(), [])
  await tap('#gather')
  await tick()
  const beforePause = await charge()
  await tap('#menu')
  await tick()
  assert.equal(await charge(), beforePause)
  assert.ok(await page.locator('#stick').isHidden())
  await tap('#settings')
  assert.ok(await page.locator('#touchHelp').isVisible())
  // Exercise the Original HUD's direct course button for the next two races.
  await tap('#hudMode')
  await tap('#hudMode')
  assert.equal(await page.locator('#hudMode b').textContent(), 'Original')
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
  // Chromium coalesces the two fingers' pointer events separately.
  // Wait for delivery before stepping the manually controlled clock.
  await page.waitForFunction(() => !document.querySelector('#jump').classList.contains('pressed'), null, {
    polling: 10,
    timeout: 3000,
  })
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
  for (const frames of [17, 36]) {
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
  await advance(13)
  assert.match(await page.locator('#toast').textContent(), /Peer copy/)
  await send('touchEnd')
  // Wrap past Hopper and Tesla and redirect the first prism while airborne.
  await tap('#choose')
  await tap('#prevCourse')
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

  // A tap on the stick rim nearest Gather must still steer at maximum size.
  await page.setViewportSize({ width: 390, height: 844 })
  for (const left of [false, true]) {
    await tap('#menu')
    await tap('#settings')
    await page.locator('#controlSize').evaluate((slider) => {
      slider.value = slider.max
      slider.dispatchEvent(new Event('input'))
    })
    if (left) await tap('#leftHanded')
    await tap('#settingsBack')
    await tap('#resume')
    await send('touchStart', await point('#stick', 1, left ? 0.08 : 0.92, 0.29))
    assert.ok((await pressed()).includes('stick'))
    await send('touchEnd')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
