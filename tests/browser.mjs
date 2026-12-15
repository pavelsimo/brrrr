import { chromium, firefox } from 'playwright'
import { preview } from 'vite'
import { readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import {
  rail,
  wings,
  rally,
  pads,
  tunnel,
  volta,
  ampere,
  blackwell,
  right,
  core,
  kepler,
  maxwell,
  pascal,
  turing,
  rubin,
} from './routes.ts'
const all = await readdir('dist', { recursive: true })
assert.ok(!all.some((x) => /^(art|docs)\/|\.(blend|wav|pdf|mp4)$/i.test(x)))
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
  const init = () => {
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
      createBufferSource() {
        const source = super.createBufferSource()
        window.track = source
        return source
      }
      createDynamicsCompressor() {
        const mix = super.createDynamicsCompressor()
        window.meter = this.createAnalyser()
        mix.connect(window.meter)
        return mix
      }
    }
  }
  await page.addInitScript(init)
  await page.goto(server.resolvedUrls.local[0])
  const loaded = async () => {
    await page.waitForFunction(() => document.querySelector('#load')?.hidden, null, {
      polling: 100,
      timeout: 45000,
    })
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.locator('#start').isVisible())
    assert.ok(await page.locator('#intro').isHidden())
    assert.ok(!(await page.locator('#courses').isVisible()))
  }
  await loaded()
  assert.equal(await page.title(), 'BRRRR')
  assert.equal((await page.locator('#gameTitle').textContent()).trim(), 'BRRRR')
  const size = await page.evaluate(() =>
    performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0),
  )
  assert.ok(size < 10000000)
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.best.hopper.dome2')))
  const advance = (n) => page.evaluate((n) => window.advance(n), n)
  const checkRaceUI = async () => {
    assert.doesNotMatch(
      await page.locator('body').textContent(),
      /\b(?:learn\w*|teach\w*|train\w*|graduat\w*|lesson\w*|model v\d+)\b/i,
    )
  }
  const selected = () => page.locator('#list .current strong').textContent()
  await page.keyboard.down('w')
  for (const key of ['Escape', 'l', '2', 'r']) await page.keyboard.press(key)
  await advance(240)
  await page.keyboard.up('w')
  assert.ok(await page.locator('#title:modal').isVisible())
  assert.equal(await page.locator('#time').innerText(), '00.00')
  assert.equal(await page.locator('#pauseMenu').isVisible(), false)
  for (const key of ['Enter', 'Space']) {
    await page.keyboard.down(key)
    await page.keyboard.down(key)
    await advance(60)
    await page.keyboard.up(key)
    assert.ok(await page.locator('#courses:modal').isVisible())
    assert.equal(await selected(), 'Hopper')
    assert.equal(await page.locator('#warning').isVisible(), false)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#courses').isVisible(), false)
    assert.ok(await page.locator('#start:focus').isVisible())
  }
  const start = await page.locator('#start').boundingBox()
  await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2)
  assert.ok(await page.locator('#courses').isVisible())
  await page.locator('#back').evaluate((b) => b.click())
  const holdPad = (index) =>
    page.evaluate((index) => {
      navigator.getGamepads = () => [
        {
          connected: true,
          buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: index === i })),
          axes: [0, 0, 0, 0],
        },
      ]
      window.advance(60)
    }, index)
  await holdPad(9)
  assert.ok(await page.locator('#courses').isVisible())
  await holdPad(1)
  assert.equal(await page.locator('#courses').isVisible(), false)
  await holdPad(0)
  assert.ok(await page.locator('#courses').isVisible())
  await holdPad(-1)
  await holdPad(0)
  await page.evaluate(() => delete navigator.getGamepads)
  assert.equal(await page.locator('#title').isVisible(), false)
  assert.equal(await page.locator('#courses').isVisible(), false)
  assert.equal(await page.locator('#time').innerText(), '00.00')
  const frame = () =>
    page.evaluate(() => {
      window.advance(1)
      const canvas = document.getElementById('game'),
        ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(canvas, 0, 0, 200, 125)
      const pixels = ctx.getImageData(0, 0, 200, 125).data
      return [new Set(pixels).size, canvas.toDataURL('image/jpeg', 0.65).slice(-2000)]
    })
  const intro = page.locator('#intro')
  const timer = () => page.locator('#time').textContent()
  const progress = () => page.locator('#introProgress').evaluate((e) => e.style.transform)
  assert.ok(await intro.isVisible())
  assert.equal(await page.locator('#introName').textContent(), 'Hopper')
  // During a flythrough the soundtrack is the only signal on the master bus.
  const checkMusic = (playing = true) =>
    page.waitForFunction(
      (expected) => {
        if (!window.track?.loop || window.audio.state !== 'running') return false
        const samples = new Float32Array(window.meter.fftSize)
        window.meter.getFloatTimeDomainData(samples)
        return samples.some((sample) => Math.abs(sample) > 0.005) === expected
      },
      playing,
      { polling: 50, timeout: 5000 },
    )
  await checkMusic()
  await page.evaluate(() => (window.firstTrack = window.track))
  const opening = await frame()
  assert.ok(opening[0] > 100)
  await advance(32)
  assert.notEqual((await frame())[1], opening[1])
  assert.equal(await timer(), '00.00')
  const pausedAt = await progress()
  await page.keyboard.press('Escape')
  await advance(32)
  await page.waitForFunction(() => window.audio.state === 'suspended', null, { polling: 50 })
  assert.equal(await progress(), pausedAt)
  await page.keyboard.press('Escape')
  await checkMusic()
  assert.ok(await page.evaluate(() => window.track === window.firstTrack))
  const click = (id) => page.locator('#' + id).evaluate((button) => button.click())
  const toggleMusic = async () => {
    await page.keyboard.press('Escape')
    await click('settings')
    assert.ok(await page.locator('#music').isVisible())
    await click('music')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#settings:focus').isVisible())
    assert.ok(await page.locator('#music').isHidden())
    await page.keyboard.press('Escape')
  }
  await toggleMusic()
  await checkMusic(false)
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.settings')).muted),
    false,
  )
  await toggleMusic()
  await checkMusic()
  await page.keyboard.press('m')
  await checkMusic(false)
  await page.keyboard.press('m')
  await checkMusic()
  await advance(8)
  assert.notEqual(await progress(), pausedAt)
  await page.keyboard.press('Space')
  await advance(8)
  assert.ok(await intro.isHidden())
  assert.equal(await timer(), '00.00')
  assert.equal(await page.locator('#status').textContent(), 'Ready')
  await checkRaceUI()
  const before = await frame()
  const fingerprint = () =>
    page.evaluate(() => window.track.buffer.getChannelData(0).slice(1000, 1016).join())
  const hopperTheme = await fingerprint()
  if (long) {
    const themes = new Set([hopperTheme])
    for (let course = 2; course <= 9; course++) {
      await page.evaluate(() => (window.track = undefined))
      await page.keyboard.press(String(course))
      await checkMusic()
      themes.add(await fingerprint())
    }
    assert.equal(themes.size, 9)
    await advance(600)
    assert.equal(await page.locator('#introName').textContent(), 'Rubin')
    assert.ok(await intro.isVisible())
    await advance(1800)
    assert.ok(await intro.isHidden())
    assert.equal(await timer(), '00.00')
    await page.keyboard.press('1')
    await advance(8)
    await page.locator('#skip').evaluate((e) => e.click())
    assert.ok(await intro.isHidden())
    // Sample the left capacitor bank with the player and camera stationary.
    const bank = () =>
      page.evaluate(() => {
        window.advance(60)
        const canvas = document.getElementById('game')
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(canvas, 0, 0, 240, 150)
        return Array.from(ctx.getImageData(14, 48, 42, 38).data)
      })
    await advance(240)
    assert.notDeepEqual(await bank(), await bank())
    assert.equal(await page.locator('#time').innerText(), '00.00')
    const toggleMotion = async () => {
      await page.keyboard.press('Escape')
      await click('settings')
      await click('reduced')
      await click('settingsBack')
      await click('resume')
    }
    await toggleMotion()
    await page.keyboard.press('1')
    assert.ok(await intro.isHidden())
    assert.deepEqual(await bank(), await bank())
    await toggleMotion()
  }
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
  const pausedTime = await timer()
  const tip = () => page.locator('#tip').textContent()
  const firstTip = await tip()
  assert.match(firstTip, /mint PCIe Rail to 02.*HBM Stack to 06/)
  assert.ok(await page.locator('#resume:focus').isVisible())
  await advance(120 * 9)
  assert.notEqual(await tip(), firstTip)
  await click('prevTip')
  assert.equal(await tip(), firstTip)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  assert.ok(await page.locator('#preferences').isVisible())
  await click('hints')
  await click('bind-jump')
  await page.keyboard.press('j')
  await page.keyboard.press('2')
  await advance(120)
  assert.equal(await timer(), pausedTime)
  assert.equal(await page.evaluate(() => window.audio.state), 'suspended')
  await click('settingsBack')
  assert.ok(await page.locator('#tips').isHidden())
  await click('settings')
  assert.equal(await page.locator('#bind-jump').textContent(), 'J')
  await click('bind-jump')
  await page.keyboard.press('Space')
  await click('hints')
  await click('reduced')
  await click('settingsBack')
  await advance(120 * 9)
  assert.equal(await tip(), firstTip)
  await holdPad(15)
  assert.notEqual(await tip(), firstTip)
  await holdPad(0)
  assert.ok(await page.locator('#preferences').isVisible())
  await holdPad(13)
  assert.ok(await page.locator('#muted:focus').isVisible())
  await click('reduced')
  await holdPad(1)
  await page.evaluate(() => delete navigator.getGamepads)
  assert.ok(await page.locator('#settings:focus').isVisible())
  assert.equal(await timer(), pausedTime)
  await click('restart')
  assert.ok(await intro.isHidden())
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
  await advance(1)
  await page.keyboard.press('l')
  assert.equal(await page.locator('#list button').count(), 9)
  assert.equal(await selected(), 'Hopper')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await selected(), 'Rubin')
  await page.locator('#nextCourse').evaluate((e) => e.click())
  assert.equal(await selected(), 'Hopper')
  if (long) {
    const { x, y, width, height } = await page.locator('#list').boundingBox()
    await page.mouse.move(x + width * 0.5, y + height * 0.5)
    await page.mouse.wheel(0, 100)
    await page.locator('#list .current strong').filter({ hasText: 'Volta' }).waitFor()
    await page.mouse.down()
    await page.mouse.move(x + width * 0.25, y + height * 0.5, { steps: 6 })
    await page.mouse.up()
    assert.equal(await selected(), 'Ampere')
    assert.ok(await page.locator('#courses').isVisible())
  }
  await page
    .locator('#markers button')
    .nth(4)
    .evaluate((e) => e.click())
  assert.equal(await selected(), 'Kepler')
  assert.equal(await page.locator('#time').innerText(), '00.00')
  assert.ok(
    await page.locator('#list img').evaluateAll(async (images) => {
      await Promise.all(images.map((i) => i.decode()))
      return images.every((i) => i.naturalWidth >= 800)
    }),
  )
  await page.keyboard.press('Escape')
  assert.ok(!(await page.locator('#courses').isVisible()))
  const lesson = (level) =>
    page.evaluate((id) => JSON.parse(localStorage.getItem('brrrr.student.' + id + '.dome2')), level)
  if (long) {
    for (const [name, script] of Object.entries({ rail, pads, tunnel })) {
      await play(script, name)
      assert.ok(await page.locator('#result').isVisible())
      assert.ok(await page.locator('#summary').isVisible())
      assert.equal(await page.locator('#earned .earned').count(), 3)
      assert.equal(await page.locator('#earned .fresh').count(), name === 'rail' ? 3 : 0)
      assert.equal(await page.locator('#runDetails').isVisible(), false)
      assert.match(await page.locator('#delivered').innerText(), name === 'rail' ? /32.*32/ : /64.*64/)
      await page.locator('#showDetails').evaluate((e) => e.click())
      assert.ok(await page.locator('#runDetails').isVisible())
      assert.match(await page.locator('#math').innerText(), /32 lanes delivered/)
      if (name === 'pads') {
        assert.match(await page.locator('#gridResult').textContent(), /64 .*45.99s/)
        assert.match(await page.locator('#gridNote').textContent(), /Parallel delivery/)
        assert.match(await page.locator('#compare').textContent(), /07 won by 0.27s/)
      }
      const best = await read()
      assert.equal(best.lanes, 32)
      assert.ok(best.trace.length > 500)
      console.log(name, await page.locator('#math').innerText(), await page.locator('#score').innerText())
      assert.equal(
        await page.locator('#verdict').textContent(),
        name === 'rail' ? 'Course clear!' : 'Grid clear!',
      )
      await checkRaceUI()
      assert.ok((await lesson('hopper')).passed)
      await page.keyboard.press('Escape')
      assert.ok(await page.locator('#summary').isVisible())
      await page.locator('#again').evaluate((e) => e.click())
      await advance(8)
      assert.equal(await page.locator('#lanes').textContent(), '4')
      assert.equal(await page.locator('#time').innerText(), '00.00')
      await page.reload()
      await loaded()
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('#medalTotal').textContent(), '3 / 27')
      assert.equal(await page.locator('#list .current .earned').count(), 3)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Space')
      assert.deepEqual(await read(), best)
      assert.equal(await page.locator('#best').innerText(), ((best.lanes * 120) / best.ticks).toFixed(2))
    }
    const plan = page.locator('#plan')
    await plan.evaluate((b) => b.click())
    await advance(2)
    assert.match(await plan.textContent(), /SM 02/)
    await page.keyboard.press('2')
    for (const [name, script] of Object.entries({ volta, ampere, blackwell })) {
      if (name === 'volta') {
        const [approach, flight] = script.split('220 a,')
        await play(approach.slice(0, -1), name)
        assert.match(await page.locator('#rushCue').innerText(), /LEFT/i)
        assert.match(await page.locator('#rushNext').innerText(), /UP/i)
        const entry = await timer()
        await page.keyboard.press('Escape')
        await advance(120)
        assert.equal(await timer(), entry)
        await page.keyboard.press('Escape')
        await play('220 a,' + flight, 'flight')
        assert.ok(await page.locator('#rush').isHidden())
      } else await play(script, name)
      assert.ok(await page.locator('#result').isVisible(), name)
      const model = await lesson(name)
      assert.equal(model.passed, true)
      assert.equal(model.lanes, 32)
      assert.match(await page.locator('#math').innerText(), /32 lanes delivered/)
      assert.equal(await page.locator('#verdict').textContent(), 'Course clear!')
      await checkRaceUI()
      if (name !== 'blackwell') await page.locator('#next').evaluate((e) => e.click())
    }
    await page.keyboard.press('r')
    await play(right, 'right')
    assert.match(await page.locator('#highlight').textContent(), /09 unlocked/)
    assert.match(await page.locator('#gridResult').textContent(), /64 .*43.92s/)
    await page.reload()
    await loaded()
    await page.keyboard.press('Enter')
    await page.keyboard.press('4')
    await page.keyboard.press('Space')
    await advance(1)
    assert.ok(await page.locator('#reserve').isVisible())
    await play(core, 'core')
    console.log('Finale', await page.locator('#gridResult').textContent())
    assert.match(await page.locator('#delivered').innerText(), /96.*96/)
    assert.equal(await page.locator('#blocks .on').count(), 96)
    assert.match(await page.locator('#gridResult').textContent(), /96 .*43.98s/)
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.grid.blackwell.dome2.trio')).lanes),
      96,
    )
    await page.reload()
    await loaded()
    await page.keyboard.press('Enter')
    await page
      .locator('#list button')
      .nth(1)
      .evaluate((e) => e.click())
    assert.equal(await selected(), 'Volta')
    assert.ok(await page.locator('#courses').isVisible())
    await page.keyboard.press('Enter')
    assert.ok(await intro.isVisible())
    await advance(1)
    assert.equal(await page.locator('#status').textContent(), 'Race ready')
    await play(volta, 'rematch')
    assert.match(await page.locator('#compare').innerText(), /Tied 08/)
    assert.equal((await lesson('volta')).version, 1)
    assert.match(await page.locator('#gridNote').textContent(), /recharging/)
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.grid.volta.dome2')).ticks),
      (await lesson('volta')).ticks + 180, // Tied at the same dock, plus one full recharge.
    )
    await page.keyboard.press('5')
    for (const [name, script] of Object.entries({ kepler, maxwell, pascal, turing, rubin })) {
      await play(script, name)
      assert.ok(await page.locator('#result').isVisible(), name)
      const model = await lesson(name)
      assert.equal(model.passed, true)
      assert.equal(model.lanes, 32)
      assert.match(await page.locator('#math').innerText(), /32 lanes delivered/)
      assert.equal(await page.locator('#verdict').textContent(), 'Course clear!')
      await checkRaceUI()
      if (name !== 'rubin') await page.locator('#next').evaluate((e) => e.click())
    }
    await page.reload()
    await loaded()
    await page.keyboard.press('Enter')
    await checkRaceUI()
    for (const best of await page.locator('#list .fastest').allTextContents()) assert.match(best, /^Best/)
    await page.keyboard.press('8')
    await advance(1)
    assert.equal(await page.locator('#status').textContent(), 'Race ready')
    await page.evaluate(() => (window.track = undefined))
  }
  await page.keyboard.press('1')
  await advance(1)
  await page.keyboard.press('m')
  await checkMusic()
  assert.equal(await fingerprint(), hopperTheme)
  await page.keyboard.press('l')
  assert.ok(await page.locator('#practice').isVisible())
  const saved = () => page.evaluate(() => JSON.stringify(localStorage))
  const beforePractice = await saved()
  await page.evaluate(() => (window.track = undefined))
  await page.keyboard.press('b')
  await advance(2)
  await checkMusic()
  const bossTheme = await fingerprint()
  assert.notEqual(bossTheme, hopperTheme)
  assert.equal(await page.locator('#bossName').textContent(), 'Deadlock')
  assert.equal(await page.locator('#rushCue').textContent(), 'Move to start')
  assert.ok(await page.locator('#tracker').isHidden())
  await play('72 w,1 j,70', 'stomp')
  assert.equal(await page.locator('#health .empty').count(), 1)
  await play('42 aw,9 a,6,1 w,12,1 a,19,1 j,70,28 ds,62 d,1 dj,70,50 aw,6 w,1 aw,100 w', 'practice')
  assert.ok(await page.locator('#boss').isHidden())
  assert.equal(await fingerprint(), hopperTheme)
  await play('155 w', 'exit')
  assert.equal(await page.locator('#verdict').textContent(), 'Boss clear!')
  assert.ok(await page.locator('#earned').isHidden())
  assert.equal(await saved(), beforePractice)
  await page.locator('#next').evaluate((e) => e.click())
  await advance(2)
  assert.equal(await page.locator('#bossName').textContent(), 'Arc Flash')
  assert.equal(await page.locator('#health .empty').count(), 0)
  await page.keyboard.press('r')
  await advance(2)
  assert.ok(await page.locator('#boss').isVisible())
  await page.keyboard.press('2')
  await advance(2)
  assert.ok(await page.locator('#boss').isHidden())
  assert.equal(await page.locator('#lanes').textContent(), '4')
  // Compile every entrance shader, including the three moth copies. The
  // display advances in practice even before the first movement input.
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('l')
    await page
      .locator('#markers button')
      .nth(i)
      .evaluate((e) => e.click())
    await page.keyboard.press('b')
    const changed = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d')
      function guardian(ticks) {
        window.advance(ticks)
        ctx.drawImage(document.getElementById('game'), 0, 0, 240, 150)
        return ctx.getImageData(90, 20, 60, 50).data
      }
      const start = guardian(1)
      return guardian(48).filter((v, j) => Math.abs(v - start[j]) > 50).length
    })
    assert.ok(changed > 100, await page.locator('#bossName').textContent())
    assert.equal(await fingerprint(), bossTheme)
    assert.equal(await timer(), '00.00')
  }
  if (long) {
    await page.keyboard.press('1')
    await page.keyboard.press('l')
    await page.keyboard.press('b')
    await advance(2)
    await play(rally, 'flywheel')
    assert.equal(await page.locator('#verdict').textContent(), 'Boss clear!')
    assert.match(await page.locator('#stats').textContent(), /2 parries/)
    assert.equal(await page.locator('#delivered').textContent(), '32 / 32')
    await page.keyboard.press('6')
    await page.keyboard.press('l')
    await page.keyboard.press('b')
    await advance(2)
    assert.ok(await page.locator('#briefing').isVisible())
    await play('32 w,72 wd,1 wdg,55', 'vent-parry')
    assert.equal(await page.locator('#health .empty').count(), 1)
    assert.equal(await page.locator('#state').textContent(), 'Guard ready')
    await page.keyboard.press('1')
    await page.keyboard.press('Space')
    await advance(4)
    const [launch] = wings.split(',145 wa')
    await play(launch + ',145 wa', 'wings')
    assert.match(await page.locator('#coach').textContent(), /Right/)
    assert.ok(await page.locator('#effect').isHidden())
    await play('83 wdg,83 wa,1 waj,6 wa,24 w', 'roll')
    assert.match(await page.locator('#coach').textContent(), /Drones down/)
    await page.keyboard.press('9')
    await advance(2)
    // Start from the last course and wrap through the entire rush. Use the
    // real result buttons to check that Retry doesn't bank a second win.
    const { runs } = await import('./overdrive-routes.ts')
    const { levels } = await import('../src/levels.ts')
    const before = await saved()
    await page.keyboard.press('l')
    await page.keyboard.press('g')
    for (const [i, level] of [...levels.slice(-1), ...levels.slice(0, -1)].entries()) {
      await advance(8)
      assert.ok(await page.locator('#briefing').isVisible())
      assert.equal(
        await page
          .locator('#course')
          .innerText()
          .then((s) => s.toLowerCase()),
        'overdrive · ' + (i + 1) + ' / 9',
      )
      await play(runs[level], 'rush-' + level)
      assert.equal(await page.locator('#score').textContent(), i + 1 + ' / ' + (i + 1))
      assert.equal(await page.locator('#delivered').textContent(), '32 / 32')
      if (i === 1) {
        const time = await page.locator('#elapsed').textContent()
        await page.locator('#again').evaluate((e) => e.click())
        await advance(8)
        await play(runs[level], 'rush-retry')
        assert.equal(await page.locator('#elapsed').textContent(), time)
        assert.equal(await page.locator('#score').textContent(), '2 / 2')
      }
      if (i < levels.length - 1) await page.locator('#next').evaluate((e) => e.click())
    }
    assert.equal(await page.locator('#verdict').textContent(), 'Rush clear!')
    assert.equal(await saved(), before)
  }
  await page.reload()
  await loaded()
  const beforeTutorial = await saved()
  await holdPad(4)
  assert.equal(await page.locator('#guideKey').textContent(), 'Stick ↑')
  await page.evaluate(() => delete navigator.getGamepads)
  await page.keyboard.press('l')
  await click('courseTutorial')
  await advance(1)
  assert.ok(await page.locator('#guide').isVisible())
  assert.ok(await intro.isHidden())
  assert.ok(await page.locator('#tracker').isHidden())
  assert.equal(await timer(), '00.00')
  if (long) {
    await play('240 w,680 a,315 w', 'tutorial-rail')
    assert.equal(await page.locator('#guideKey').textContent(), 'W + Space')
    await play('60 wj', 'tutorial-jump')
    assert.equal(await page.locator('#guideKey').textContent(), 'W + Shift')
    await page.keyboard.press('Escape')
    await advance(10)
    await page.keyboard.press('Escape')
    await play('60 wg,80 w,60 wj,60 wg,100 w,200 j,300 w', 'tutorial-finish')
    assert.equal(await page.locator('#verdict').textContent(), 'Tutorial clear!')
    assert.equal(await page.locator('#delivered').textContent(), '32 / 32')
    await click('next')
    await advance(1)
    assert.ok(await intro.isVisible())
    assert.ok(await page.locator('#guide').isHidden())
    assert.equal(await page.locator('#course').textContent(), 'Hopper')
  }
  assert.equal(await saved(), beforeTutorial)
  assert.ok(await page.locator('#stick').isHidden())
  if (!ff) {
    // Send real, simultaneous touch points through Chromium's hit testing.
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    mobile.on('pageerror', (e) => errors.push(e.message))
    await mobile.addInitScript(init)
    await mobile.goto(server.resolvedUrls.local[0])
    await mobile.locator('#start').waitFor({ timeout: 45000 })
    const session = await mobile.context().newCDPSession(mobile)
    const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const point = async (selector, id = 1, y = 0.5) => {
      const box = await mobile.locator(selector).boundingBox()
      assert.ok(box, selector)
      return { id, x: box.x + box.width / 2, y: box.y + box.height * y }
    }
    const tap = async (selector) => {
      await send('touchStart', await point(selector))
      await send('touchEnd')
    }
    const ticks = (n) => mobile.evaluate((n) => window.advance(n), n)
    await tap('#tutorial')
    await ticks(1)
    assert.equal(await mobile.locator('#guideKey').textContent(), 'Stick ↑')
    await send('touchStart', await point('#stick', 1, 0.15))
    await ticks(16)
    await send('touchCancel')
    const time = () => mobile.locator('#time').textContent()
    const stopped = await time()
    assert.notEqual(stopped, '00.00')
    await ticks(16)
    assert.equal(await time(), stopped)

    await mobile.setViewportSize({ width: 667, height: 375 })
    await tap('#choose')
    await tap('#play')
    await tap('#skip')
    await ticks(1)
    await send('touchStart', await point('#stick', 1, 0.15), await point('#gather', 2))
    await ticks(24)
    assert.equal(await mobile.locator('#state').textContent(), 'Gathered')
    await send('touchEnd')
    await ticks(24)
    assert.equal(await mobile.locator('#state').textContent(), 'Warp lanes')
    await tap('#menu')
    await tap('#restart')
    await ticks(8)
    assert.equal(await time(), '00.00')
    await tap('#jump')
    await ticks(8)
    assert.notEqual(await time(), '00.00')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
