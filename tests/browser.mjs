import { HZ } from '../src/course.ts'
import { powerUpTicks } from '../src/boss.ts'
import { levels } from '../src/levels.ts'
import { Chain } from '../src/chain.ts'
import { tflops } from '../src/medals.ts'
import { Game } from '../src/sim.ts'
import { chromium, firefox } from 'playwright'
import { preview } from 'vite'
import { readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { frames } from './routes.ts'
import { decode, encode } from './pilot/tape.ts'
import routes from './pilot/routes.json' with { type: 'json' }
import clears from './pilot/clears.json' with { type: 'json' }
const all = await readdir('dist', { recursive: true })
assert.deepEqual(all.filter((x) => x.endsWith('.mp4')).sort(), ['blackout.mp4', 'mirage.mp4'])
assert.ok(!all.some((x) => /^(art|docs)\/|\.(blend|wav|pdf)$/i.test(x)))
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
  // On CI, software rendering can delay the next DOM read by over 30s after a long advance.
  if (process.env.CI && !gpu) page.setDefaultTimeout(120_000)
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
    // A zero-tick frame polls input and paints without advancing the clock.
    window.advance = (ticks, batch = 8) => {
      do {
        const n = Math.min(batch, ticks)
        time += (n * 1000) / 120
        ticks -= n
        const queue = callbacks
        callbacks = []
        queue.forEach((cb) => cb(time))
      } while (ticks > 0)
    }
    window.theme = () => window.track?.buffer?.getChannelData(0).slice(1000, 1016).join()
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
  assert.ok(await page.locator('#titleSettings').isHidden())
  await page.locator('#more').evaluate((b) => b.click())
  assert.ok(await page.locator('#titleSettings:focus').isVisible())
  assert.ok(await page.locator('#start').isHidden())
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#more:focus').isVisible())
  await page.locator('#adventure').focus()
  assert.equal(await page.title(), 'BRRRR')
  assert.equal((await page.locator('#gameTitle').textContent()).trim(), 'BRRRR')
  const size = await page.evaluate(() =>
    performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0),
  )
  assert.ok(size < 10000000)
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.endsWith('/hopper.glb')),
    ),
    false,
  )
  assert.ok(all.includes('warp-split.glb'))
  assert.ok(all.includes('copper.glb'))
  assert.ok(all.includes('carriers.glb'))
  assert.ok(all.includes('silicon.glb'))
  assert.equal(await page.locator('#prologue video').getAttribute('src'), null)
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.best.hopper.acts1')))
  const advance = (n) => page.evaluate((n) => window.advance(n), n)
  const gridResult = async () => (await page.locator('#gridResult').textContent()).trim().replace(/\s+/g, ' ')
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
    if (key === 'Enter') {
      assert.ok(await page.locator('#prologue:modal').isVisible())
      await page.keyboard.press('Escape')
    }
    await page.locator('#mapLoading').waitFor({ state: 'hidden', timeout: 45000 })
    const marker = page.locator('#cityTag')
    const startX = await marker.evaluate((tag) => tag.style.getPropertyValue('--sign-x'))
    await advance(60)
    assert.ok(await marker.isVisible())
    assert.notEqual(await marker.evaluate((tag) => tag.style.getPropertyValue('--sign-x')), startX)
    await page.keyboard.up(key)
    assert.ok(await page.locator('#courses:modal').isVisible())
    assert.ok(await page.locator('#cluster').isVisible())
    assert.equal(await page.locator('.gpu.locked').count(), 11)
    assert.equal(await page.locator('#nodeName').textContent(), '01 · Tesla')
    if (key === 'Enter') {
      await page.keyboard.down('d')
      await advance(84)
      await page.keyboard.up('d')
      await page.keyboard.press('t')
      assert.ok(await page.locator('#courses:modal').isVisible())
      assert.equal(await page.locator('#clusterTitle').textContent(), 'Warp shop')
      await page.keyboard.press('Enter')
      assert.ok(await page.locator('#shop:modal').isVisible())
      await page.keyboard.press('Escape')
      assert.ok(await page.locator('#cluster').isVisible())
      await page.locator('#mapToggle').evaluate((b) => b.click())
      assert.ok(await page.locator('#routeChart i').isVisible())
      await page.locator('#fly').evaluate((b) => b.click())
    }
    await page.keyboard.press('=')
    const route = 'RRRULLLURRR'
    const arrows = { R: 'ArrowRight', L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown' }
    assert.ok(await page.locator('#mapOptions').isHidden())
    await page.locator('#mapToggle').evaluate((b) => b.click())
    assert.equal(await page.locator('#routeChart .locked:visible').count(), 11)
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#mapOptions').isHidden())
    assert.ok(await page.locator('#deploy:focus').isVisible())
    for (const step of route) await page.keyboard.press(arrows[step])
    assert.equal(await page.locator('#nodeName').textContent(), '12 · Ada Lovelace')
    assert.equal(await page.locator('#deploy').isDisabled(), true)
    assert.match(await page.locator('#nodeTitle').textContent(), /Blackwell/)
    await page.keyboard.press('Enter')
    assert.ok(await page.locator('#cluster').isVisible())
    for (const step of 'LLLDRRRDLLL') await page.keyboard.press(arrows[step])
    assert.ok(await page.locator('#deploy:focus').isVisible())
    assert.equal(await page.locator('#nodeName').textContent(), '01 · Tesla')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#courses').isVisible(), false)
    assert.ok(await page.locator('#adventure:focus').isVisible())
  }
  await page.locator('#more').evaluate((b) => b.click())
  await page.locator('#watchIntro').evaluate((button) => button.click())
  assert.ok(await page.locator('#prologue:modal').isVisible())
  await page.keyboard.press('Space')
  assert.ok(await page.locator('#title:modal').isVisible())
  assert.ok(await page.locator('#courses').isHidden())
  assert.equal(await page.locator('#prologue video').getAttribute('src'), null)
  await page.locator('#moreBack').evaluate((b) => b.click())
  // The hidden picker should already have its artwork when Free Play opens.
  const previews = await page.locator('#list img').evaluateAll(async (images) => {
    await Promise.all(images.map((img) => img.decode()))
    return images.map((img) => img.currentSrc.split('/').pop())
  })
  assert.deepEqual(
    previews,
    levels.map((id) => id + '.webp'),
  )
  const start = await page.locator('#start').boundingBox()
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  assert.match(
    await page.locator('#start:hover').evaluate((b) => getComputedStyle(b).backgroundImage),
    /linear-gradient/,
  )
  await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2)
  assert.ok(await page.locator('#courses').isVisible())
  assert.equal(await selected(), 'Tesla')
  assert.equal(await page.locator('#warning').isVisible(), false)
  // Jump across the carousel without waiting for any transition between selections.
  for (const [i, id] of levels.entries()) {
    await page
      .locator('#markers button')
      .nth(i)
      .evaluate((b) => b.click())
    const image = page.locator('#list .current img')
    assert.ok(await image.isVisible(), id)
    assert.ok(
      await image.evaluate(
        (img) =>
          img.getBoundingClientRect().left < innerWidth / 2 &&
          img.getBoundingClientRect().right > innerWidth / 2,
      ),
      id,
    )
  }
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
  assert.ok(await page.locator('#cluster').isVisible())
  await holdPad(3)
  assert.ok(await page.locator('#freePlay').isVisible())
  // Tesla opens the picker. Move right to exercise Hopper's spring and rail.
  await holdPad(15)
  assert.equal(await selected(), 'Hopper')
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
  const caption = () => intro.evaluate((e) => Number(e.style.getPropertyValue('--caption')))
  assert.ok(await intro.isVisible())
  assert.equal(await page.locator('#introName').textContent(), 'Hopper')
  // Launch effects share the master bus and decay while the animation is paused.
  const checkMusic = (playing = true, theme) =>
    page.waitForFunction(
      ({ expected, theme }) => {
        if (!window.track?.loop || window.audio.state !== 'running') return false
        if (theme && window.theme() !== theme) return false
        const samples = new Float32Array(window.meter.fftSize)
        window.meter.getFloatTimeDomainData(samples)
        return samples.some((sample) => Math.abs(sample) > 0.005) === expected
      },
      { expected: playing, theme },
      { polling: 50, timeout: 5000 },
    )
  await checkMusic()
  await page.evaluate(() => (window.firstTrack = window.track))
  const opening = await frame()
  assert.ok(opening[0] > 100)
  await advance(32)
  assert.notEqual((await frame())[1], opening[1])
  assert.equal(await timer(), '00.00')
  assert.equal(await caption(), 0)
  for (let i = 0; i < 20 && (await caption()) === 0; i++) await advance(8)
  const pausedAt = await caption()
  assert.ok(pausedAt > 0 && pausedAt < 1)
  await page.keyboard.press('Escape')
  await advance(32)
  await page.waitForFunction(() => window.audio.state === 'suspended', null, { polling: 50 })
  assert.equal(await caption(), pausedAt)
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
  assert.notEqual(await caption(), pausedAt)
  await page.keyboard.press('Space')
  await advance(8)
  assert.ok(await intro.isHidden())
  assert.equal(await timer(), '00.00')
  assert.equal(await page.locator('#status').textContent(), 'Ready')
  await checkRaceUI()
  const speech = page.locator('#speech')
  assert.ok(await page.locator('#menu').isVisible())
  assert.ok(await page.locator('#time').isVisible())
  assert.ok(await page.locator('#lanes').isVisible())
  assert.equal(
    await page.locator('#wallet:visible, #mute:visible, #timeTarget:visible, #choose:visible').count(),
    0,
  )
  assert.ok((await page.locator('.warp').boundingBox()).y < 70)
  assert.ok(await speech.isVisible())
  assert.ok(await page.locator('#speech.nearby').isVisible())
  assert.match(await speech.textContent(), /08.*wake the crew/s)
  assert.equal(await speech.evaluate((node) => getComputedStyle(node).pointerEvents), 'none')
  const before = await frame()
  const fingerprint = () => page.evaluate(() => window.theme())
  const hopperTheme = await fingerprint()
  if (long) {
    const themes = new Set([hopperTheme])
    for (const key of '134567890-=') {
      await page.evaluate(() => (window.track = undefined))
      await page.keyboard.press(key)
      await checkMusic()
      themes.add(await fingerprint())
    }
    assert.equal(themes.size, 12)
    // Sample the crew in flight before the landing.
    await advance(240)
    assert.equal(await page.locator('#introName').textContent(), 'Ada Lovelace')
    assert.ok(await intro.isVisible())
    await advance(1800)
    assert.ok(await intro.isHidden())
    assert.equal(await timer(), '00.00')
    await page.keyboard.press('2')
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
    await page.keyboard.press('2')
    assert.ok(await intro.isHidden())
    assert.deepEqual(await bank(), await bank())
    await toggleMotion()
  }
  await page.keyboard.down('w')
  await advance(56)
  await page.keyboard.up('w')
  assert.equal(await page.locator('#lanes').textContent(), '8')
  assert.notEqual((await frame())[1], before[1])
  assert.ok(await speech.isVisible())
  assert.ok(await page.locator('#speech.nearby').isHidden())
  assert.ok(await page.locator('#coach').isVisible())
  assert.ok((await page.locator('dialog[open]').count()) === 0)
  await page.waitForFunction(() => window.audio?.state === 'running', null, { polling: 100 })
  await page.keyboard.press('m')
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.warp.settings')).muted))
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#pauseMenu').isVisible())
  let pausedTime = await timer()
  const tip = () => page.locator('#tip').textContent()
  const firstTip = await tip()
  assert.match(firstTip, /mint PCIe Rail to 02.*HBM Stack to 06/)
  assert.ok(await page.locator('#resume:focus').isVisible())
  assert.ok(await page.locator('#tips').isHidden())
  assert.equal(await page.locator('#pauseHome button:visible').count(), 4)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  assert.ok(await page.locator('#preferences').isVisible())
  assert.ok(await page.locator('#tips').isVisible())
  await advance(120 * 9)
  assert.notEqual(await tip(), firstTip)
  await click('prevTip')
  assert.equal(await tip(), firstTip)
  assert.equal(await page.locator('#hudMode').count(), 0)
  assert.deepEqual(await page.locator('#settingsGrid h2').allInnerTexts(), [
    'AUDIO',
    'CONTROLS',
    'GAMEPLAY',
    'DISPLAY',
  ])
  const audio = await page.locator('#settingsGrid section').first().boundingBox()
  const controls = await page.locator('#settingsGrid section').nth(1).boundingBox()
  assert.ok(audio.x + audio.width <= controls.x && Math.abs(audio.y - controls.y) < 1)
  await page.locator('#musicVolume').focus()
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.locator('#musicVolume + span').textContent(), '79%')
  await page.keyboard.press('ArrowRight')
  await click('hints')
  assert.ok(await page.locator('#tips').isHidden())
  await click('controlGuide')
  await click('bind-jump')
  await page.keyboard.press('j')
  await page.keyboard.press('2')
  await advance(120)
  assert.equal(await timer(), pausedTime)
  assert.equal(await page.evaluate(() => window.audio.state), 'suspended')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#controlGuide:focus').isVisible())
  await click('settingsBack')
  assert.ok(await page.locator('#tips').isHidden())
  await click('resume')
  await advance(1)
  pausedTime = await timer()
  assert.ok(await page.locator('#coach').isHidden())
  assert.ok(await speech.isVisible())
  await page.keyboard.press('Escape')
  await click('settings')
  await click('controlGuide')
  assert.equal(await page.locator('#bind-jump').textContent(), 'J')
  await click('bind-jump')
  await page.keyboard.press('Space')
  await click('bind-restart')
  await page.keyboard.press('ShiftRight')
  assert.equal(await page.locator('#bind-gather').textContent(), 'Left Shift')
  assert.equal(await page.locator('#bind-restart').textContent(), 'Right Shift')
  assert.equal(await page.locator('#restart').getAttribute('title'), 'Right Shift')
  await click('bind-restart')
  await page.keyboard.press('r')
  assert.equal(await page.locator('#bind-gather').textContent(), 'Shift')
  await click('settingsBack')
  await click('hints')
  await click('dialogue')
  await click('reduced')
  assert.equal(await page.locator('#title.still, #pauseMenu.still').count(), 2)
  await click('settingsBack')
  await advance(120 * 9)
  assert.equal(await tip(), firstTip)
  await holdPad(0)
  assert.ok(await page.locator('#preferences').isVisible())
  await click('nextTip')
  assert.notEqual(await tip(), firstTip)
  await holdPad(13)
  assert.ok(await page.locator('#pauseShop:focus').isVisible())
  await holdPad(-1)
  await holdPad(13)
  assert.ok(await page.locator('#muted:focus').isVisible())
  await click('reduced')
  assert.equal(await page.locator('#title.still, #pauseMenu.still').count(), 0)
  await holdPad(1)
  await page.evaluate(() => delete navigator.getGamepads)
  assert.ok(await page.locator('#settings:focus').isVisible())
  assert.equal(await timer(), pausedTime)
  await click('restart')
  assert.ok(await intro.isHidden())
  await advance(8)
  assert.equal(await page.locator('#time').innerText(), '00.00')
  assert.equal(await page.locator('#lanes').innerText(), '4')
  assert.ok(await speech.isHidden())
  await page.keyboard.press('Escape')
  await click('settings')
  await click('dialogue')
  await click('settingsBack')
  await click('resume')
  await advance(1)
  assert.ok(await speech.isVisible())
  assert.equal(await read(), null)
  // A short tap latches Gather across devices, repeats and pause.
  const meter = page.locator('#coherence')
  await page.keyboard.down('Shift')
  await page.keyboard.down('Shift')
  await page.keyboard.up('Shift')
  await advance(1)
  assert.ok(await meter.isVisible())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await advance(1)
  assert.ok(await meter.isVisible())
  await holdPad(2)
  await holdPad(2)
  assert.ok(await meter.isHidden())
  await holdPad(-1)
  await holdPad(2)
  await holdPad(-1)
  assert.ok(await meter.isVisible())
  await page.evaluate(() => delete navigator.getGamepads)
  await page.keyboard.press('r')
  await advance(1)
  assert.ok(await meter.isHidden())
  // A sustained press also fires on key-up with the default tap controls.
  await page.keyboard.down('Shift')
  await page.keyboard.press('Space')
  await advance(48)
  assert.equal(await page.locator('#state').textContent(), 'Charging…')
  await advance(52)
  assert.equal(await page.locator('#state').textContent(), 'Release Shift · Blast')
  await page.keyboard.up('Shift')
  await advance(4)
  assert.equal(await page.locator('#state').textContent(), 'WARP POP!')
  await page.keyboard.press('r')
  await advance(1)
  // A tap keeps the crew folded through redline until a second tap fires the Pop.
  await page.keyboard.press('Shift')
  await page.keyboard.press('Space')
  // The slow test clock triggers adaptive resolution. Sample the very frame
  // that changed size, before a later render can cover up a cleared canvas.
  const resizeColors = await page.evaluate(() => {
    const canvas = document.getElementById('game')
    const samples = []
    for (let left = 530; left > 0; left -= 8) {
      const width = canvas.width
      window.advance(Math.min(left, 8))
      if (canvas.width === width) continue
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(canvas, 0, 0, 32, 18)
      samples.push(new Set(ctx.getImageData(0, 0, 32, 18).data).size)
    }
    return samples
  })
  assert.ok(resizeColors.length > 0 && resizeColors.every((n) => n > 16), String(resizeColors))
  assert.equal(await page.locator('#state').textContent(), 'Tap Shift!')
  assert.equal(await page.locator('#lanes').textContent(), '4')
  await advance(80)
  assert.equal(await page.locator('#lanes').textContent(), '3')
  assert.equal(await page.locator('#state').textContent(), 'Tap Shift!')
  await page.keyboard.press('Shift')
  await advance(4)
  assert.equal(await page.locator('#state').textContent(), 'WARP POP!')
  await page.keyboard.press('r')
  await advance(1)
  console.log('Production smoke passed at', server.resolvedUrls.local[0], size, 'resource bytes')
  // Drive the same keys as a player. Hold Gather follows the tape directly,
  // and reduced motion removes hitstop and the chase exit's slow motion.
  async function toggleReplaySettings() {
    await page.keyboard.press('Escape')
    await click('settings')
    await click('holdGather')
    await click('reduced')
    await click('settingsBack')
    await click('resume')
  }
  // Sample the HUD on either side of the actual handoff. A different
  // approach or a faster connection can shift these moments by seconds.
  const marker = (name, type) => {
    const game = new Game(name)
    for (const input of decode(clears[name].tape)) {
      game.step(input)
      if (game.events.some((event) => event.type === type)) return game.tick
    }
    assert.fail(name + ' never reached ' + type)
  }
  async function replay(target, tape, name, inspect = {}) {
    const { keyboard } = target
    const keys = { w: 'w', a: 'a', s: 's', d: 'd', h: 'Space', g: 'Shift', b: 'b' }
    const checks = Object.keys(inspect).map(Number)
    let down = '',
      tick = 0
    // Paint the loading screen before counting any race inputs.
    await target.evaluate(() => window.advance(0))
    for (const part of tape.split(' ')) {
      // Some old routes mark Jump held from spawn, before the first
      // press. Only a jump edge can start holding Space on a keyboard.
      const cmd = part.includes('j') || down.includes('h') ? part : part.replace('h', '')
      for (const [key, code] of Object.entries(keys)) {
        const jump = key === 'h' && cmd.includes('j')
        if (down.includes(key) && (!cmd.includes(key) || jump)) await keyboard.up(code)
        if (cmd.includes(key) && (!down.includes(key) || jump)) await keyboard.down(code)
      }
      down = cmd
      let remaining = parseInt(part)
      while (remaining > 0) {
        // Check for a reveal after each frame. A long held input can span
        // the start and midpoint before the browser reports charging.
        const n = Math.min(remaining, capture ? 16 : 30, (checks[0] ?? Infinity) - tick)
        tick += n
        remaining -= n
        const { charging, bytes } = await target.evaluate(
          ({ n, capture }) => {
            // The game clock accepts up to a quarter second per frame.
            window.advance(n, 30)
            return {
              charging: !!document.querySelector('#rush.charging'),
              bytes: capture ? document.querySelector('#game').toDataURL('image/jpeg', 0.9) : null,
            }
          },
          { n, capture },
        )
        if (checks[0] === tick) await inspect[checks.shift()]()
        // The boss reveal consumes wall time but no tape inputs. Keep
        // the current keys down for the full duration, even mid-block.
        if (charging) {
          const time = () => target.locator('#time').textContent()
          const dock = await time()
          assert.match(await target.locator('#rushCount').textContent(), /Space to skip/)
          await target.evaluate((n) => window.advance(n), powerUpTicks / 2)
          assert.equal(await time(), dock)
          assert.ok(await target.locator('#rush.charging').isVisible())
          await target.evaluate((n) => window.advance(n), powerUpTicks / 2)
          assert.ok(await target.locator('#rush.charging').isHidden())
        }
        if (bytes)
          await writeFile('test-results/' + name + tick + '.jpg', Buffer.from(bytes.split(',')[1], 'base64'))
      }
    }
    assert.deepEqual(checks, [], name)
    for (const [key, code] of Object.entries(keys)) if (down.includes(key)) await keyboard.up(code)
    assert.ok(await target.locator('#result').isVisible(), name)
    assert.equal(await target.locator('#elapsed').textContent(), (tick / HZ).toFixed(2) + 's', name)
    assert.match(await target.locator('#math').textContent(), /32 threads delivered/, name)
    console.log(
      name,
      await target.locator('#elapsed').textContent(),
      await target.locator('#score').textContent(),
    )
  }
  async function play(script, name) {
    const codes = { a: 'a', s: 's', d: 'd', w: 'w', j: 'Space', g: 'Shift', b: 'b', r: 'r' }
    let down = '',
      tick = 0
    for (const block of script.split(',')) {
      const [time, cmd = ''] = block.split(' ')
      if (cmd.includes('g') !== down.includes('g')) await page.keyboard.press(codes.g)
      // Consecutive jump blocks each start with a fresh press, as in frames().
      for (const c of down) if (c === 'j' || (c !== 'g' && !cmd.includes(c))) await page.keyboard.up(codes[c])
      for (const c of cmd)
        if (c === 'j' || (c !== 'g' && !down.includes(c))) await page.keyboard.down(codes[c])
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
    for (const c of down) {
      if (c === 'g') await page.keyboard.press(codes.g)
      else await page.keyboard.up(codes[c])
    }
    return tick
  }
  if (capture) await mkdir('test-results', { recursive: true })

  // Hold forward through the spring, pause and retry with a drifting stick attached.
  await page.evaluate(() => {
    navigator.getGamepads = () => [{ connected: true, axes: [0.1, 0, 0, 0], buttons: [] }]
  })
  await page.keyboard.down('w')
  await advance(102)
  await page.keyboard.press('Escape')
  await advance(40)
  await page.keyboard.press('Escape')
  await advance(145)
  assert.equal(await page.locator('#lanes').textContent(), '16')
  await page.keyboard.press('r')
  await advance(215)
  assert.equal(await page.locator('#lanes').textContent(), '16')
  await page.keyboard.press('r')
  await page.keyboard.press('Escape')
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await advance(30)
  assert.equal(await timer(), '00.00')
  await page.evaluate(() => delete navigator.getGamepads)

  await play('220 w', 'spring')
  assert.equal(await page.locator('#lanes').textContent(), '16')
  await page.keyboard.press('r')
  await advance(1)
  await page.keyboard.press('l')
  assert.equal(await page.locator('#list button').count(), 12)
  assert.equal(await selected(), 'Hopper')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await selected(), 'Tesla')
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
  if (long) {
    // Training runs in a worker. Wait for the new route before checking
    // the stored lesson or reloading the page for a rematch.
    const lesson = async (level, dock = '') => {
      const key = 'brrrr.student.' + level + '.acts1' + dock
      await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key))?.passed, key, {
        polling: 50,
        timeout: 5000,
      })
      return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
    }
    const route = (name) => encode(frames(routes[name]))
    const ticks = (name) => frames(routes[name]).length
    const elapsed = (n) => (n / HZ).toFixed(2) + 's'
    const clear = async (name, inspect) => {
      await replay(page, clears[name].tape, name, inspect)
      const model = await lesson(name)
      assert.equal(model.ticks, clears[name].ticks, name)
      assert.equal(model.lanes, 32, name)
      assert.equal(await page.locator('#verdict').textContent(), 'Course clear!')
      await checkRaceUI()
    }
    // Derive expectations from the exact input tapes. The browser has
    // separate storage and must keep the strongest *single* run.
    function stats(level, tape) {
      const game = new Game(level),
        chain = new Chain()
      for (const input of decode(tape)) {
        game.step(input)
        chain.update(game)
      }
      assert.ok(game.finished)
      return { chain: chain.best, score: tflops(level, game.tick, game.lanes, chain.best, game.warpPops) }
    }
    let expected = 0
    await toggleReplaySettings()
    // Rail earns Warp and Time with an eight-chain. Pads earns the missing Chain medal.
    for (const [name, dock, earned, fresh] of [
      ['rail', '02', 2, 2],
      ['pads', '06', 3, 1],
      ['tunnel', '04', 3, 0],
    ]) {
      await replay(page, route(name), name)
      assert.ok(await page.locator('#summary').isVisible())
      assert.equal(await page.locator('#earned .earned').count(), earned)
      assert.equal(await page.locator('#earned .fresh').count(), fresh)
      assert.equal(await page.locator('#runDetails').isVisible(), false)
      assert.equal(await page.locator('#delivery').isVisible(), name !== 'rail')
      assert.ok(await page.locator('#rank').isVisible())
      assert.ok(await page.locator('#score').isHidden())
      assert.ok(await page.locator('#earned').isHidden())
      assert.equal(await page.locator('#blocks > div').count(), name === 'rail' ? 1 : 2)
      assert.match(await page.locator('#yourThreads').textContent(), /32 \/ 32/)
      assert.equal(await page.locator('#blocks strong').first().isVisible(), false)
      assert.equal(await page.locator('#gridResult').isVisible(), name !== 'rail')
      assert.match(await page.locator('#delivered').textContent(), name === 'rail' ? /32.*32/ : /64.*64/)
      await page.locator('#showDetails').evaluate((e) => e.click())
      assert.ok(await page.locator('#runDetails').isVisible())
      assert.ok(await page.locator('#delivery').isVisible())
      assert.ok(await page.locator('#score').isVisible())
      assert.ok(await page.locator('#earned').isVisible())
      assert.match(await page.locator('#math').innerText(), /32 threads delivered/)
      if (name === 'pads') {
        assert.equal(await gridResult(), '64 / 64 threads Grid time ' + elapsed(ticks('pads')))
        assert.ok(await page.locator('#blocks strong').first().isVisible())
        assert.deepEqual(await page.locator('#blocks span small').allTextContents(), ['Dock 06', 'Dock 02'])
        assert.match(await page.locator('#blocks').textContent(), /HBM Stack.*PCIe Rail/)
        assert.match(await page.locator('#gridNote').textContent(), /Parallel delivery/)
        assert.equal(
          await page.locator('#gridNote').textContent(),
          '08 won by ' + elapsed(ticks('pads') - ticks('rail')) + ' · Parallel delivery',
        )
      }
      const best = await read()
      assert.equal(best.lanes, 32)
      assert.ok(best.trace.length > 500)
      const score = await page.locator('#best').textContent()
      expected = Math.max(expected, stats('hopper', route(name)).score)
      assert.equal(score.replace(/\D/g, ''), String(expected))
      assert.equal(
        await page.locator('#verdict').textContent(),
        name === 'rail' ? 'Course clear!' : 'Grid clear!',
      )
      await checkRaceUI()
      // The fastest learned route owns the main slot. Other docks
      // retain their own policy when 04 takes over from 02.
      if (name === 'tunnel') await lesson('hopper', '.02')
      const saved = await lesson('hopper', name === 'pads' ? '.06' : '')
      assert.equal(saved.lanes, 32)
      assert.equal(saved.sm, dock)
      if (name === 'tunnel') assert.equal((await lesson('hopper', '.02')).ticks, ticks('rail'))
      await page.keyboard.press('Escape')
      assert.ok(await page.locator('#summary').isVisible())
      await page.locator('#again').evaluate((e) => e.click())
      await advance(8)
      assert.equal(await page.locator('#lanes').textContent(), '4')
      assert.equal(await page.locator('#time').innerText(), '00.00')
      await page.reload()
      await loaded()
      await page.keyboard.press('f')
      await page.keyboard.press('ArrowRight')
      assert.equal(await selected(), 'Hopper')
      assert.equal(await page.locator('#medalTotal').textContent(), earned + ' / 36')
      assert.equal(await page.locator('#list .current .earned').count(), earned)
      await page.keyboard.press('Enter')
      await advance(1)
      assert.deepEqual(await read(), best)
      assert.equal(await page.locator('#best').innerText(), score)
    }
    const plan = page.locator('#plan')
    assert.ok(await page.locator('#gridBest').isVisible())
    assert.match(await page.locator('#gridBest').textContent(), /Grid best/)
    for (const sm of ['02', '06', '04', '02']) {
      await click('plan')
      await advance(2)
      assert.match(await plan.textContent(), new RegExp('SM ' + sm))
    }
    await replay(page, route('splitRun'), 'warp-split', {
      2480: async () => {
        assert.ok(await plan.isHidden())
        assert.ok(await page.locator('#gridBest').isHidden())
        assert.equal(await page.locator('#tracker .rail:visible').count(), 2)
        assert.ok((await page.locator('#tracker').boundingBox()).height <= 48)
        assert.equal(await page.locator('#playerStatus').getAttribute('aria-label'), '32 threads')
        assert.equal(await page.locator('#state').textContent(), 'Warp Split')
        assert.equal(await page.locator('#grid .gold').count(), 16)
        assert.match(await page.locator('#rushCue').textContent(), /Left.*Spread/)
        assert.match(await page.locator('#rushNext').textContent(), /→ Gather/)
      },
      2524: async () => {
        assert.match(await page.locator('#rushCue').textContent(), /Right.*Gather/)
        assert.match(await page.locator('#rushNext').textContent(), /Center Spread/)
      },
      2580: async () => {
        assert.match(await page.locator('#rushCue').textContent(), /Center.*Spread/)
        assert.ok(await page.locator('#rushNext').isHidden())
      },
      2610: async () => {
        assert.equal(await page.locator('#rushCue').textContent(), 'Full boost!')
        assert.equal(await page.locator('#speed').textContent(), '380')
      },
    })
    assert.match(await page.locator('#stats').textContent(), /perfect gathers/)
    assert.ok(
      (await page.locator('#gridNote').textContent()).startsWith(
        'You won by ' + elapsed(ticks('rail') - ticks('splitRun')),
      ),
    )
    assert.equal(await page.locator('#earned .earned').count(), 3)
    assert.equal(await page.locator('#earned .fresh').count(), 0)
    await page.keyboard.press('r')
    await replay(page, route('wings'), 'wings', {
      1844: async () => {
        assert.match(await page.locator('#coach').textContent(), /Right/)
        assert.ok(await page.locator('#effect').isHidden())
      },
      2040: async () => assert.match(await page.locator('#coach').textContent(), /Drones down/),
    })
    await page.keyboard.press('3')
    await clear('volta', {
      [marker('volta', 'runners') + 18]: async () => {
        assert.ok(await page.locator('#effect').isVisible())
        assert.equal(await page.locator('#powerName').textContent(), 'Ring Runners')
      },
      [marker('volta', 'tunnel') + 19]: async () => {
        assert.match(await page.locator('#rushCue').innerText(), /LEFT/i)
        assert.match(await page.locator('#rushNext').innerText(), /LEFT/i)
        const entry = await timer()
        await page.keyboard.press('Escape')
        await advance(120)
        assert.equal(await timer(), entry)
        await page.keyboard.press('Escape')
      },
    })
    assert.ok(await page.locator('#rush').isHidden())
    await click('next')
    let ampereTheme
    const pursuit = marker('ampere', 'chase')
    await clear('ampere', {
      [marker('ampere', 'buildBridge') + 18]: async () => {
        assert.equal(await page.locator('#powerName').textContent(), 'Tile Bridge')
        assert.match(await page.locator('#powerHint').textContent(), /Cross the cyan tiles/)
      },
      [pursuit - HZ]: async () => {
        ampereTheme = await fingerprint()
        assert.ok(ampereTheme)
      },
      [pursuit + HZ]: async () => {
        assert.ok(await page.locator('#wall').isVisible())
        assert.notEqual(await fingerprint(), ampereTheme)
      },
      [marker('ampere', 'outrun') + HZ]: async () => {
        assert.ok(await page.locator('#wall').isHidden())
        assert.equal(await fingerprint(), ampereTheme)
      },
    })
    await page.keyboard.press('-')
    await clear('blackwell', {
      [marker('blackwell', 'beamCharge') + 18]: async () => {
        assert.equal(await page.locator('#powerName').textContent(), 'Reduction Beam')
        assert.match(await page.locator('#powerTime').textContent(), /^\d+%$/)
      },
      [marker('blackwell', 'tunnel')]: async () => {
        // W held from the runway auto-levels at side gates. Re-press
        // inside the tunnel to climb to the pilot's first boost packet.
        await page.keyboard.up('w')
        await advance(0)
        await page.keyboard.down('w')
      },
    })
    await page.keyboard.press('r')
    await replay(page, route('right'), 'right')
    const fasterRight = ticks('right') < clears.blackwell.ticks
    await lesson('blackwell', fasterRight ? '.31' : '.32')
    assert.equal((await lesson('blackwell')).sm, fasterRight ? '32' : '31')
    assert.ok(await page.locator('#highlight').isVisible())
    assert.match(await page.locator('#highlight').textContent(), /09 unlocked/)
    const duo = Math.max(clears.blackwell.ticks, ticks('right'))
    assert.equal(await gridResult(), '64 / 64 threads Grid time ' + elapsed(duo))
    // The right route falls short of Blackwell's chain target. The first clear still counts.
    await click('showDetails')
    assert.equal(await page.locator('#earned .goalChain.prior small').textContent(), 'Prior run')
    assert.ok(await page.locator('#earned .goalChain.prior .pinCheck').isHidden())
    await page.reload()
    await loaded()
    await page.keyboard.press('f')
    await page.keyboard.press('-')
    await advance(1)
    assert.ok(await page.locator('#reserve').isVisible())
    await replay(page, route('core'), 'core', {
      120: async () => {
        assert.equal(await page.locator('#tracker .rail:visible').count(), 3)
        assert.ok((await page.locator('#tracker').boundingBox()).height <= 72)
      },
    })
    console.log('Finale', await gridResult())
    assert.match(await page.locator('#delivered').innerText(), /96.*96/)
    assert.equal(await page.locator('#blocks .on').count(), 96)
    const bestChain = stats('blackwell', route('core')).chain
    assert.equal(await page.locator('#bestChain').textContent(), String(bestChain))
    await click('showDetails')
    assert.equal(await page.locator('#earned .goalChain.earned small').textContent(), 'Collected')
    assert.ok(await page.locator('#earned .goalChain .pinCheck').isVisible())
    assert.ok(await page.locator('#earned .goalWarp .pinCheck').isVisible())
    assert.equal(await gridResult(), '96 / 96 threads Grid time ' + elapsed(Math.max(duo, ticks('core'))))
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.grid.blackwell.acts1.trio')).lanes),
      96,
    )
    await page.keyboard.press('r')
    await toggleReplaySettings()
    await page.reload()
    await loaded()
    await page.keyboard.press('f')
    await page
      .locator('#list button')
      .nth(2)
      .evaluate((e) => e.click())
    assert.equal(await selected(), 'Volta')
    assert.ok(await page.locator('#courses').isVisible())
    await page.keyboard.press('Enter')
    assert.ok(await intro.isVisible())
    await advance(1)
    assert.equal(await page.locator('#status').textContent(), 'Race ready')
    await toggleReplaySettings()
    await replay(page, clears.volta.tape, 'rematch')
    await page.locator('#showDetails').evaluate((e) => e.click())
    assert.match(await page.locator('#gridNote').innerText(), /Tied 08/)
    assert.equal((await lesson('volta')).version, 1)
    assert.match(await page.locator('#gridNote').textContent(), /Dock 11 recharging/)
    assert.equal(await page.locator('#blocks strong small').textContent(), '+1.50s')
    const times = await page
      .locator('#blocks strong')
      .evaluateAll((rows) => rows.map((r) => r.firstChild.textContent))
    const solo = clears.volta.ticks
    assert.deepEqual(times, [elapsed(solo), elapsed(solo)])
    assert.equal(await page.locator('#gridClock').textContent(), 'Grid time ' + elapsed(solo + 180))
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('brrrr.grid.volta.acts1')).ticks),
      (await lesson('volta')).ticks + 180, // Tied at the same dock, plus one full recharge.
    )
    await page.keyboard.press('5')
    for (const name of ['kepler', 'rubin', 'fermi', 'maxwell', 'pascal', 'turing', 'tesla', 'ada']) {
      await clear(name)
      if (name === 'ada') {
        assert.ok(await page.locator('#thanks').isVisible())
        await page.waitForTimeout(450)
        await click('resultsButton')
        assert.ok(await page.locator('#next:focus').isVisible())
      }
      if (name === 'turing') await page.keyboard.press('1')
      else if (name === 'tesla') await page.keyboard.press('=')
      else if (name !== 'ada') await page.locator('#next').evaluate((e) => e.click())
    }
    await page.reload()
    await loaded()
    await page.keyboard.press('f')
    await checkRaceUI()
    const bests = await page.locator('#list .fastest').allTextContents()
    assert.equal(bests.length, levels.length)
    for (const best of bests) assert.match(best, /^Best/)
    assert.equal(await page.locator('#list button').nth(1).locator('.earned').count(), 3)
    await page.keyboard.press('8')
    await advance(1)
    assert.equal(await page.locator('#status').textContent(), 'Race ready')
    await toggleReplaySettings()
  }
  await page.keyboard.press('2')
  await advance(1)
  await page.keyboard.press('m')
  // The outgoing course can still be audible while Hopper decodes.
  await checkMusic(true, hopperTheme)
  await page.keyboard.press('l')
  for (const key of ['b', 'g', 'n']) await page.keyboard.press(key)
  for (const button of [2, 5]) await holdPad(button)
  await page.evaluate(() => delete navigator.getGamepads)
  assert.ok(await page.locator('#courses:modal').isVisible())
  assert.ok(await page.locator('#play:focus').isVisible())
  await page.keyboard.press('Escape')
  const saved = () => page.evaluate(() => JSON.stringify(localStorage))
  await page.keyboard.press('3')
  await advance(2)
  assert.ok(await page.locator('#boss').isHidden())
  assert.equal(await page.locator('#lanes').textContent(), '4')
  await page.keyboard.down('w')
  await advance(120)
  await page.keyboard.press('Space')
  await advance(139)
  await page.keyboard.press('Space')
  await page.keyboard.press('Shift')
  await advance(55)
  assert.match(await page.locator('#coach').textContent(), /Stomp it before it grows/)
  await advance(69)
  // Movement hints retire after the first clear. The long replay already cleared Volta.
  if (long) assert.ok(await page.locator('#coach').isHidden())
  else assert.match(await page.locator('#coach').textContent(), /Run onto the coil/)
  await page.keyboard.press('Shift')
  await advance(26)
  await page.keyboard.up('w')
  // The Pop clears the Leak and frees its captive.
  assert.equal(await page.locator('#lanes').textContent(), '21')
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
  if (long || process.env.TUTORIAL === '1') {
    await play('220 w,90 a,850 w', 'tutorial-rail')
    const cue = () => page.locator('#guideKey').textContent()
    assert.equal(await cue(), 'Tap Shift')
    await page.keyboard.press('Shift')
    await advance(24)
    assert.equal(await cue(), 'Space')
    await page.keyboard.press('Space')
    await advance(180)
    assert.equal(await cue(), 'Tap Shift')
    await page.keyboard.press('Escape')
    await advance(10)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Shift')
    await advance(30)
    assert.equal(await cue(), 'Space')
    await page.keyboard.press('Space')
    await advance(250)
    assert.equal(await page.locator('#lanes').textContent(), '32')
    assert.ok(await page.locator('#rush.charging').isVisible())
    assert.match(await page.locator('#rushCount').textContent(), /GPU power-up/)
    assert.match(await page.locator('#rushCue').textContent(), /Space/)
    const dock = await timer()
    for (let i = 0; i < powerUpTicks && (await page.locator('#rush.charging').isVisible()); i += 4) {
      assert.equal(await timer(), dock)
      await advance(4)
    }
    assert.ok(await page.locator('#rush.charging').isHidden())
    assert.equal(await cue(), 'Space')
    assert.equal(await page.locator('#guide').evaluate((node) => getComputedStyle(node).opacity), '1')
    await play('36,110 j,500 w', 'tutorial-finish')
    assert.equal(await page.locator('#verdict').textContent(), 'Tutorial clear!')
    assert.equal(await page.locator('#delivered').textContent(), '32 / 32')
    assert.equal(await page.locator('#next span').textContent(), 'Race on Tesla')
    await click('next')
    await advance(1)
    assert.ok(await intro.isVisible())
    assert.ok(await page.locator('#guide').isHidden())
    assert.equal(await page.locator('#course').textContent(), 'GPU 1 · Tesla')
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
    const releasedAt = await time()
    assert.notEqual(releasedAt, '00.00')
    // Cancelling the stick stops movement. The real-time tutorial clock keeps running.
    await ticks(24)
    assert.ok(Number(await time()) > Number(releasedAt))
    assert.equal(await mobile.locator('#speed').textContent(), '0')
    assert.ok((await mobile.locator('#stick.pressed').count()) === 0)

    await mobile.setViewportSize({ width: 667, height: 375 })
    await mobile.locator('#resume').waitFor({ state: 'visible' })
    await tap('#resume')
    await tap('#choose')
    await tap('#play')
    await tap('#skip')
    await ticks(1)
    assert.ok(await mobile.locator('#menu').isVisible())
    assert.ok(await mobile.locator('#wallet').isHidden())
    assert.ok(await mobile.locator('#grid').isVisible())
    await send('touchStart', await point('#stick', 1, 0.15), await point('#gather', 2))
    await ticks(24)
    assert.equal(await mobile.locator('#state').textContent(), 'Charging…')
    await send('touchEnd')
    await ticks(24)
    assert.equal(await mobile.locator('#state').textContent(), 'Charging…')
    await tap('#gather')
    await ticks(24)
    assert.equal(await mobile.locator('#state').textContent(), 'Threads')
    await tap('#menu')
    await tap('#restart')
    await ticks(8)
    assert.equal(await time(), '00.00')
    await tap('#jump')
    await ticks(8)
    assert.notEqual(await time(), '00.00')
  }
  if (process.env.MIRAGE === '1') {
    // Replay the reference clear through the real keyboard handlers. Reduced
    // motion removes hitstop and Hold Gather maps directly onto the tape.
    const finale = await browser.newPage({ viewport: { width: 880, height: 550 } })
    finale.on('pageerror', (e) => errors.push(e.message))
    await finale.addInitScript(init)
    // Observe real scheduled sources. Every act should start all four
    // instrument stems together and use the same four-bar mirror loop.
    await finale.addInitScript(() => {
      window.stems = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop && this.loopEnd > 0) window.stems.push([args[0], this.loopStart, this.loopEnd, args[1]])
        return start.apply(this, args)
      }
    })
    await finale.addInitScript(() =>
      localStorage.setItem(
        'brrrr.warp.settings',
        JSON.stringify({ low: true, holdGather: true, reduced: true }),
      ),
    )
    await finale.goto(server.resolvedUrls.local[0])
    await finale.locator('#load').waitFor({ state: 'hidden' })
    const { keyboard } = finale
    await keyboard.press('f')
    await keyboard.press('=')
    // Use normal motion for the lift and film only. The rest of the tape
    // needs reduced motion for a one-to-one mapping from frames to inputs.
    const toggleMotion = async () => {
      await keyboard.press('Escape')
      for (const id of ['settings', 'reduced', 'settingsBack', 'resume'])
        await finale.locator('#' + id).evaluate((b) => b.click())
    }
    await replay(finale, clears.ada.tape, 'mirage', {
      [marker('ada', 'elevator') - 1]: toggleMotion,
      [marker('ada', 'dome')]: async () => {
        const video = finale.locator('#prologue:modal video')
        assert.match(await video.getAttribute('src'), /mirage\.mp4$/)
        await finale.waitForFunction(() => document.querySelector('#prologue video').currentTime > 0, null, {
          polling: 50,
        })
        const dock = await finale.locator('#time').textContent()
        await finale.evaluate(() => window.advance(360))
        assert.equal(await finale.locator('#time').textContent(), dock)
        assert.deepEqual(await finale.evaluate(() => window.stems), [])
        await keyboard.press('m')
        assert.ok(await video.evaluate((v) => v.muted))
        await keyboard.press('m')
        await keyboard.press('Space')
        assert.ok(await video.isHidden())
        assert.equal(await finale.evaluate(() => localStorage.getItem('brrrr.prologue.blackout')), null)
        await toggleMotion()
      },
    })
    const stems = await finale.evaluate(() => window.stems)
    assert.equal(stems.length, 15)
    for (let act = 0; act < 3; act++) {
      const voices = stems.slice(act * 5, act * 5 + 5)
      const beat = 60 / 144
      for (const [i, [at, from, to, start]] of voices.entries()) {
        assert.equal(at, voices[0][0])
        assert.equal(start, from)
        assert.equal(from, i === 4 ? 0 : act * 32 * beat)
        assert.equal(to, i === 4 ? 16 * beat : (act + 1) * 32 * beat)
      }
    }
    await finale.evaluate(() => window.advance(180))
    assert.ok(await finale.locator('#thanks').isVisible())
    await finale.waitForTimeout(450)
    await keyboard.press('Enter')
    assert.ok(await finale.locator('#next:focus').isVisible())
    assert.match(await finale.locator('#math').innerText(), /32 threads delivered/)
    await finale.close()
  }
  // The smoke browser has an isolated save. Buy once, then equip on the
  // whole crew after a reload and render the instanced hats in a race.
  await page.evaluate(() => localStorage.setItem('brrrr.crystals', JSON.stringify({ balance: 36245 })))
  await page.reload()
  await loaded()
  await click('more')
  await click('titleShop')
  const pose = () => page.locator('#crew').evaluate((canvas) => canvas.toDataURL())
  const front = await pose()
  await click('turnRight')
  assert.notEqual(await pose(), front)
  await click('trailTab')
  await click('trailSpectrum')
  assert.equal(await page.locator('#shop [data-balance]').textContent(), '36,245')
  await click('equip')
  assert.equal(await page.locator('#shop [data-balance]').textContent(), '35,045')
  await click('upgradeTab')
  await page.locator('#upgradebonus button').evaluate((b) => b.click())
  assert.match(await page.locator('#ringReward').textContent(), /\+7 credits per ring/)
  await click('outfitTab')
  await page.locator('#lookCrown').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  assert.ok(await page.locator('#lookZenith:focus').isVisible())
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('#lookName').textContent(), 'Zenith')
  await click('equip')
  assert.equal(await page.locator('#shop [data-balance]').textContent(), '0')
  await page.reload()
  await loaded()
  await click('more')
  await click('titleShop')
  assert.equal(await page.locator('#lookName').textContent(), 'Zenith')
  await click('trailTab')
  assert.equal(await page.locator('#lookName').textContent(), 'Spectrum')
  assert.ok(await page.locator('#equip').isDisabled())
  await click('outfitTab')
  await click('friends')
  await click('lookPhoenix')
  assert.ok(await page.locator('#equip').isDisabled())
  await click('lookZenith')
  assert.equal(await page.locator('#equip').textContent(), 'Equip')
  await click('equip')
  await click('closeShop')
  await click('moreBack')
  await click('tutorial')
  await play('120 w', 'shop-crew')
  assert.equal(await page.locator('#lanes').textContent(), '12')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
