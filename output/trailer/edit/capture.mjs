import { writeFileSync as write, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import clears from '../../../tests/pilot/clears.json' with { type: 'json' }
import { decode } from '../../../tests/pilot/tape.ts'
import runs from './runs.json' with { type: 'json' }
import shots from './game.json' with { type: 'json' }
import routes from '../../../tests/pilot/routes.json' with { type: 'json' }
import { frames } from '../../../tests/routes.ts'
const preview = Number(process.env.PREVIEW || 0)
const dir = preview ? 'test-results/revision/' : 'test-results/cut/'
const keys = process.argv.slice(2)
const width = preview ? 768 : 2560,
  height = preview ? 432 : 1440
const server = await createServer({
  server: { host: '127.0.0.1', port: 4620, hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
try {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', console.log)
  page.on('console', (m) => {
    if (m.type() !== 'debug') console.log(m.text().slice(-300))
  })
  await page.route('**/brrrr/shoot', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="stylesheet" href="./src/style.css"><canvas id="game"></canvas>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'shoot')
  await page.evaluate(async () => {
    const [{ View }, { Game }, { defaults }] = await Promise.all(
      ['src/view', 'src/sim', 'src/save'].map((s) => import('/brrrr/' + s + '.ts')),
    )
    await document.fonts.ready
    const canvas = document.querySelector('canvas'),
      view = new View(canvas)
    view.resize(false)
    await view.load()
    const gl = view.renderer.getContext()
    console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
    const draw = view.draw.bind(view)

    let game, frame, progress
    const smooth = (x) => {
      const v = Math.min(1, Math.max(0, x))
      return v * v * (3 - 2 * v)
    }
    view.draw = function (c = view.camera) {
      const cam = c.clone(false)
      const p = view.hero.position,
        u = progress,
        t = smooth(u)
      const arena = game.boss.center
      view.locator.visible = false
      let special = 0.1
      const shot = (dx, dy, dz, tx, ty, tz, fov, tilt) => {
        const x = game.split ? (game.split.right + p.x) / 2 : p.x
        cam.clearViewOffset()
        cam.near = 0.07
        cam.fov = fov
        cam.position.set(x + dx, p.y + dy, p.z + dz)
        cam.lookAt(x + tx, p.y + ty, p.z + tz)
        cam.rotateZ(tilt)
        cam.updateProjectionMatrix()
      }
      if (window.id === 'rise') {
        const w = smooth((frame - 14) / 45) - smooth((frame - 169) / 51)
        const a = smooth((frame - 68) / 120) * Math.PI
        const d = 7.6 + 6.5 * w
        shot(
          Math.sin(a) * d,
          d * 0.4 + 5.1 * Math.sin(a),
          d * Math.cos(a),
          0,
          1.05,
          1,
          54 + 6 * w,
          0.16 - 0.29 * t,
        )
      }
      if (window.id === 'blast') {
        cam.fov += 5
        cam.updateProjectionMatrix()
        if (frame >= 133) {
          const q = smooth((frame - 144) / 148)
          const b = smooth((frame - 133) / 32)
          const a = 0.1 + 2.92 * q
          const d = 8.6 - 4.1 * q
          const original = cam.clone(false)
          shot(
            Math.sin(a) * d,
            2.65 - 1.15 * q + 3.8 * (1 - smooth((frame - 144) / 26)),
            d * Math.cos(a),
            0,
            0.9,
            0.42,
            52,
            0.09 - 0.18 * q,
          )
          cam.position.lerp(original.position, 1 - b)
          cam.quaternion.slerp(original.quaternion, 1 - b)
          cam.fov += (original.fov - cam.fov) * (1 - b)
          cam.updateProjectionMatrix()
        }
      }
      if (window.id === 'arc') {
        const p = view.hero.position,
          u = 0.04 + 0.96 * smooth((frame + 8) / 253),
          t = u * u * (3 - 2 * u)
        cam.clearViewOffset()
        cam.near = 0.07
        cam.fov = 55 + 8 * t
        const a = 3.52 - 1.32 * smooth((frame - 12) / 109) + smooth((frame - 135) / 93)
        const d = 9.6 + 1.1 * t
        cam.position.set(
          p.x - d * Math.sin(a),
          p.y + 2.4 + 0.8 * Math.cos(u * Math.PI) + 1.1 * (1 - smooth(frame / 82)),
          p.z - d * Math.cos(a),
        )
        cam.lookAt(p.x, p.y + 0.5, p.z + 0.62 - 1.6 * t)
        cam.rotateZ(0.14 - 0.29 * t)
        cam.updateProjectionMatrix()
      }

      if (window.id === 'get2fire' || window.id === 'arcfire') {
        const u = (frame + (window.id === 'arcfire' ? 1 : 0)) / 254
        const b = smooth(u / 0.49),
          sweep = smooth((u - 0.38) / 0.62)
        if (window.id === 'arcfire') {
          const a = Math.PI * smooth((u - 0.17) / 0.54)
          const swing = Math.sin(a)
          const pan = (1 - Math.cos(a)) / 2
          const x = p.x * (0.32 + 0.35 * pan)
          shot(
            x - (8.9 + x) * swing - p.x,
            2.4 + 2.9 * pan + 3.2 * swing,
            -7.5 * Math.cos(a),
            p.x * (-0.45 + 0.09 * pan),
            2.32 - 1.6 * pan,
            2 - 6.8 * pan,
            54 + swing * 10,
            0.047 - 0.15 * swing - 0.055 * pan,
          )
          special = 0.19 + 0.56 * swing
        } else {
          const x = p.x * (b * 0.54 - 1)
          shot(
            -3.7 + 5 * b - 3.1 * sweep + x,
            5.1 - 3.23 * b + 1.6 * sweep,
            3 - 10 * b - 1.6 * sweep,
            x,
            5.8 - b * 3.74,
            10 - 7 * b,
            44 + b * 11,
            -0.1 + 0.18 * b - 0.12 * sweep,
          )
        }
      }
      if (window.id === 'coolant') {
        // Hold the whale's breach over the ice, then centre 07 for the gate cut.
        const lift = smooth((frame - 16) / 55)
        const land = smooth((frame - 88) / 31)
        shot(
          2.5 - 4.5 * t,
          3.6 - 1.65 * lift + 3 * land,
          10.4 + lift,
          -2.6 * (1 - t),
          2.45 + 1.55 * lift - 3.25 * land,
          -6.5 * (1 - land),
          60 + 7 * lift - 6 * land,
          0.075 - 0.14 * t,
        )
      }
      if (window.id === 'volt') {
        const v = 1 - smooth((frame - 12) / 30)
        const original = cam.quaternion.clone()
        cam.lookAt(p.x, p.y + 0.75, p.z)
        cam.quaternion.slerp(original, 1 - v)
        cam.fov -= v * 6
        cam.updateProjectionMatrix()
      }
      if (window.id === 'guards') {
        // Swing off axis to see the beam connect with the gallery wall.
        const fire = smooth((frame - 32) / 43) - smooth((frame - 103) / 58)
        shot(
          3.2 - 11.6 * fire,
          5.2 - 1.3 * fire,
          9.5 - 4.9 * fire,
          0,
          1.75,
          -4.8,
          58 + 7 * fire,
          0.08 - 0.15 * t,
        )
      }
      if (window.id === 'clash') {
        // Bank up over the summoned drones. Widen on the wave itself.
        const attack = smooth((frame - 7) / 44)
        const blast = smooth((frame - 46) / 36)
        const a = -0.22 - 0.49 * attack + 0.86 * smooth((frame - 52) / 95)
        const dive = smooth((frame - 83) / 62)
        const d = 5.7 + 3.8 * attack + 2.7 * blast - 5.3 * dive
        shot(
          d * Math.sin(a),
          2.3 + 7.3 * attack + 1.3 * blast - 7.7 * dive,
          d * Math.cos(a),
          0,
          0.95,
          -3.4 + 3.2 * attack + 1.45 * dive,
          72 - 17 * attack + 6 * blast,
          -0.05 + 0.13 * attack - 0.14 * blast,
        )
      }
      if (window.id === 'swarm') {
        shot(-3.8 + 6 * t, 6.6 - 2 * t, 11.4 - 1.7 * t, 0, 0.8, -3.3, 57, 0.09 - 0.16 * t)
      }
      if (window.id === 'gather') {
        // Climb with the eight plates as they rise out of the track bed.
        const build = smooth((frame - 9) / 72)
        shot(
          3.1 + 8.6 * build,
          5.3 + 2.1 * build,
          10 + 3.4 * build,
          0,
          1.2 + 3.8 * build,
          -4.3 - 4 * build,
          58 + 6 * build,
          -0.07 + 0.14 * t,
        )
      }
      if (window.id === 'bank') {
        // Look up from the crest as the return train crosses the roof.
        cam.fov += 7
        cam.rotateZ(0.055 - 0.13 * t)
        cam.rotateX(0.11 * smooth((frame - 105) / 66))
        cam.updateProjectionMatrix()
      }
      if (window.id === 'recruits') {
        shot(
          3.1 - 6.2 * t,
          5.1 + 2.5 * Math.sin(u * Math.PI),
          10.4 - 1.4 * t,
          0,
          0.7,
          -3.1,
          59,
          0.095 - 0.18 * t,
        )
      }
      if (window.id === 'surge') {
        // Stay over the near side of the arena so 07 crosses in front of Surge.
        const { x, y, z } = arena
        const follow = smooth((frame - 30) / 66)
        const pan = smooth((frame - 100) / 63)
        cam.clearViewOffset()
        cam.near = 0.08
        cam.position.set(x - 5 + 12 * follow - 14 * pan, y + 6 + 6.8 * follow, -z + 21 - 6.7 * follow)
        cam.lookAt(x - 2.4 * follow + 5.4 * pan, y + 2.35 + 0.6 * follow, -z + 2.7 - 2.8 * follow)
        cam.fov = 52
        cam.rotateZ(0.038 - 0.074 * t)
        cam.updateProjectionMatrix()
      }
      draw(cam, special)
    }

    // Each take maps output frames to simulation ticks. Use the same
    // interpolation as the game when a speed ramp falls between ticks.
    window.run = async ({ level, takes, checkpoint }, inputs, preview) => {
      const g = new Game(level)
      if (checkpoint) {
        g.anchor = g.course.terrain.find((q) => q.id === checkpoint)
        g.recover()
        // Start just past Tesla's checkpoint ring with four threads.
        g.p.z += 3
      }
      game = g
      await view.warm(level)
      const end = takes.at(-1).at(-1)[0]
      for (const take of takes) {
        const [first, start] = take[0]
        const from = Math.max(0, start - (level === 'kepler' ? 240 : 144))
        if (take.at(-1)[1] > inputs.length) throw Error(window.id + ' exceeds replay')
        while (g.tick < from) {
          g.step(inputs[g.tick])
          if (g.finished) throw Error('Replay ended before ' + window.id)
        }
        view.signal('recover', g.tick / 120, g.p.z)
        view.last.set(g.p.x, g.p.y, -g.p.z)
        let lastTime = g.tick
        const render = async (n, tick, expected) => {
          const before = lastTime
          lastTime = tick
          while (g.tick < tick) {
            view.last.set(g.p.x, g.p.y, -g.p.z)
            view.trail.record(g.p.x)
            g.step(inputs[g.tick])
            for (const e of g.events) view.signal(e.type, g.tick / 120, g.p.z, e.value, g.p)
            if (g.finished) throw Error('Replay ended early')
          }
          if (
            expected === 'warpPop' &&
            window.id === 'clash' &&
            (g.lanes !== 32 ||
              g.events.filter((e) => e.type === 'smash').length !== 5 ||
              !g.events.some((e) => e.type === 'strike'))
          )
            throw Error('Warp Pop must clear five drones and hit the guardian at full strength')
          if (window.id === 'surge' && expected === 'strike' && !g.mega)
            throw Error('Surge must be hit in Mega form')
          if (window.id === 'bank' && n >= 127 && !g.ground && g.rail < 0)
            throw Error('Stay grounded after the rail')
          if (expected === 'sync' && !g.crew.shot?.stop) throw Error('Beam missed the wall')
          if (window.id === 'gather' && n === 72 && g.ground !== 'span0') throw Error('Missed first step')
          if (expected === 'launchRamp' && !g.events.some((e) => e.type === 'launchRamp' && e.value === 4))
            throw Error('Missed a boost strip')
          if (
            window.id === 'recruits' &&
            expected === 'wake' &&
            g.lanes !==
              Math.min(
                32,
                4 + 4 * take.filter(([f, , event]) => f <= n && event === 'wake').length + Number(n >= 59),
              )
          )
            throw Error('Crew counter out of sync')
          if (expected && !g.events.some((e) => e.type === expected))
            throw Error(window.id + ' missing ' + expected + ' at tick ' + tick)
          frame = Math.max(first, n)
          progress = frame / end
          view.render(g, defaults, (tick - before) / 120, 1 + tick - g.tick)
          if (n >= first && (!preview || n % preview === 0 || n === end || expected))
            await window.storeFrame(n, canvas.toDataURL('image/jpeg', 0.98).split(',')[1])
        }
        for (let t = from + 4; t < start; t += 4) await render(first - 1, t)
        await render(...take[0])
        for (let i = 1; i < take.length; i++) {
          const [a, lo] = take[i - 1],
            [b, hi, event] = take[i]
          for (let n = a + 1; n <= b; n++) {
            await render(n, lo + ((hi - lo) * (n - a)) / (b - a), n === b ? event : null)
          }
        }
      }
    }
  })
  let folder
  await page.exposeFunction('storeFrame', (t, b) =>
    write(folder + String(t).padStart(5, '0') + '.jpg', Buffer.from(b, 'base64')),
  )
  for (const [id, shot] of Object.entries(shots)) {
    if (keys.length && !keys.includes(id)) continue
    folder = dir + 'gameplay/' + id + '/'
    mkdirSync(folder, { recursive: true })
    await page.evaluate((id) => (window.id = id), id)
    const run = shot.run ? runs[shot.level] : clears[shot.level].tape
    const inputs = shot.route ? frames(routes[shot.route]) : [...decode(run.tape ?? run)]
    // A trailer take can pick up the recorded clear at the power-up.
    if (shot.finish) {
      const [tick, tape] = shot.finish
      inputs.splice(tick, inputs.length - tick, ...decode(tape))
    }
    // Replay analogue stick movements at simulation rate, independent of retiming.
    for (const axis of ['x', 'z']) {
      const curve = run[axis]
      if (!curve) continue
      for (let k = 1; k < curve.length; k++) {
        const [start, a] = curve[k - 1]
        const [end, b] = curve[k]
        for (let tick = start; tick <= end; tick++)
          inputs[tick - 1] = { ...inputs[tick - 1], [axis]: a + ((b - a) * (tick - start)) / (end - start) }
      }
    }
    console.log(id, shot.level)
    await page.evaluate((a) => run(...a), [shot, inputs, preview])
  }
} finally {
  await browser.close()
  await server.close()
}
