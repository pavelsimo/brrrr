import { chromium, firefox } from 'playwright'
import { preview } from 'vite'
import { readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { rail, pads, tunnel, volta, ampere, blackwell } from './routes.ts'
const all = await readdir('dist', { recursive: true })
assert.ok(!all.some((x) => /studies|\.blend|\.wav|\.pdf/.test(x)))
for (const file of ['hopper.glb', 'lane.glb']) assert.ok((await stat('dist/' + file)).size > 500000)
const server = await preview({ preview: { host: '127.0.0.1', port: 4317 } })
const ff = process.env.BROWSER === 'firefox'
const gpu = process.env.GPU === '1'
const long = process.env.REPLAY === '1'
const capture = process.env.CAPTURE === '1'
let browser
try {
  browser = ff
    ? await firefox.launch()
    : await chromium.launch({
        args: gpu ? ['--ignore-gpu-blocklist', '--use-angle=gl'] : ['--enable-unsafe-swiftshader'],
      })
  const page = await browser.newPage({
    viewport: gpu ? { width: 1440, height: 900 } : { width: 800, height: 500 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  // Advance the actual browser loop with a deterministic clock. No game state is injected.
  await page.addInitScript(() => {
    let callbacks = [],
      time = 0
    window.requestAnimationFrame = (cb) => callbacks.push(cb)
    window.advance = (ticks) => {
      while (ticks > 0) {
        const n = Math.min(8, ticks)
        time += (n * 1000) / 120
        ticks -= n
        const queue = callbacks
        callbacks = []
        queue.forEach((cb) => cb(time))
      }
    }
    window.AudioContext = class extends AudioContext {
      constructor() {
        super()
        window.audio = this
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  const loaded = async () => {
    await page.waitForFunction(() => document.querySelector('#load')?.hidden, null, {
      polling: 100,
      timeout: 45000,
    })
    await page.evaluate(() => document.fonts.ready)
  }
  await loaded()
  const size = await page.evaluate(() =>
    performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0),
  )
  assert.ok(size < 10000000)
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.best')))
  const advance = (n) => page.evaluate((n) => window.advance(n), n)
  const frame = () =>
    page.evaluate(() => {
      window.advance(1)
      const canvas = document.getElementById('game'),
        ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(canvas, 0, 0, 200, 125)
      const pixels = ctx.getImageData(0, 0, 200, 125).data
      return [new Set(pixels).size, canvas.toDataURL('image/jpeg', 0.65).slice(-2000)]
    })
  const before = await frame()
  assert.ok(before[0] > 100)
  await page.keyboard.down('w')
  await advance(56)
  await page.keyboard.up('w')
  assert.equal(await page.locator('#lanes').textContent(), '8')
  assert.notEqual((await frame())[1], before[1])
  await page.waitForFunction(() => window.audio?.state === 'running', null, { polling: 100 })
  await page.keyboard.press('m')
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.settings')).muted))
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#pauseMenu').isVisible())
  await page.locator('#restart').evaluate((e) => e.click())
  await advance(8)
  assert.equal(await page.locator('#time').innerText(), '00.00')
  assert.equal(await page.locator('#lanes').innerText(), '4')
  assert.equal(await read(), null)
  console.log('Production smoke passed at', server.resolvedUrls.local[0], size, 'resource bytes')
  async function play(script, name) {
    const codes = { a: 'a', s: 's', d: 'd', w: 'w', j: 'Space', g: 'Shift', r: 'r' }
    let down = '',
      tick = 0
    for (const block of script.split(',')) {
      const [time, cmd = ''] = block.split(' ')
      for (const c of down) if (!cmd.includes(c)) await page.keyboard.up(codes[c])
      for (const c of cmd) if (!down.includes(c)) await page.keyboard.down(codes[c])
      down = cmd
      let remaining = Number(time)
      while (remaining > 0) {
        const n = capture ? Math.min(16, remaining) : remaining
        tick += n
        if (capture) {
          const bytes = await page.evaluate((n) => {
            window.advance(n)
            return document.querySelector('canvas').toDataURL('image/jpeg', 0.9)
          }, n)
          await writeFile('test-results/' + name + tick + '.jpg', Buffer.from(bytes.split(',')[1], 'base64'))
        } else await advance(n)
        remaining -= n
      }
    }
    for (const c of down) await page.keyboard.up(codes[c])
    return tick
  }
  if (capture) await mkdir('test-results', { recursive: true })

  await play('220 w', 'spring')
  assert.equal(await page.locator('#lanes').textContent(), '16')
  await page.keyboard.press('r')
  await page.keyboard.press('l')
  assert.equal(await page.locator('#list button').count(), 4)
  await page.keyboard.press('Escape')
  assert.ok(!(await page.locator('#courses').isVisible()))
  const lesson = (level) =>
    page.evaluate((id) => JSON.parse(localStorage.getItem('brrrr.student.' + id)), level)
  if (long) {
    for (const [name, script] of Object.entries({ rail, pads, tunnel })) {
      await play(script, name)
      assert.ok(await page.locator('#result').isVisible())
      assert.match(await page.locator('#math').innerText(), /32 lanes delivered/)
      const best = await read()
      assert.equal(best.lanes, 32)
      assert.ok(best.trace.length > 500)
      console.log(name, await page.locator('#math').innerText(), await page.locator('#score').innerText())
      assert.match(await page.locator('#validation').innerText(), /Cleared Hopper/)
      assert.ok((await lesson('hopper')).passed)
      await page.locator('#again').evaluate((e) => e.click())
      await advance(8)
      assert.equal(await page.locator('#lanes').textContent(), '4')
      assert.equal(await page.locator('#time').innerText(), '00.00')
      await page.reload()
      await loaded()
      assert.deepEqual(await read(), best)
      assert.equal(await page.locator('#best').innerText(), ((best.lanes * 120) / best.ticks).toFixed(2))
    }
    await page.keyboard.press('2')
    for (const [name, script] of Object.entries({ volta, ampere, blackwell })) {
      await play(script, name)
      assert.ok(await page.locator('#result').isVisible(), name)
      const model = await lesson(name)
      assert.equal(model.passed, true)
      assert.equal(model.lanes, 32)
      assert.match(await page.locator('#math').innerText(), /32 lanes delivered/)
      console.log(name, await page.locator('#validation').innerText())
      if (name !== 'blackwell') await page.locator('#next').evaluate((e) => e.click())
    }
    assert.equal(await page.locator('#chips .passed').count(), 4)
    assert.match(await page.locator('#verdict').textContent(), /graduated/)
    await page.reload()
    await loaded()
    await page.keyboard.press('l')
    await page
      .locator('#list button')
      .nth(1)
      .evaluate((e) => e.click())
    await advance(1)
    assert.equal(await page.locator('#status').textContent(), 'Race ready')
    await play(volta, 'rematch')
    assert.match(await page.locator('#compare').innerText(), /Tied 08/)
    assert.equal((await lesson('volta')).version, 1)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
