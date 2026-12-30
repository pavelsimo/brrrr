import { writeFileSync as write, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import clears from '../../../tests/pilot/clears.json' with { type: 'json' }
import { decode } from '../../../tests/pilot/tape.ts'
import shots from './game.json' with { type: 'json' }
const dir = 'test-results/cut/'
const keys = process.argv.slice(2)
const width = 2560,
  height = 1440
const server = await createServer({
  // Only the trailer uses a generic entrance sign. Keep the game's level data intact.
  plugins: [
    {
      name: 'trailer-tunnel-sign',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/hardware.ts')) {
          return code.replace('c.tunnel.name.toUpperCase()', "'TUNNEL'")
        }
      },
    },
  ],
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
    r.fulfill({ contentType: 'text/html', body: '<canvas id="game"></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'shoot')
  await page.evaluate(async () => {
    const [{ View }, { Game }, { defaults }] = await Promise.all(
      ['src/view', 'src/sim', 'src/save'].map((s) => import('/brrrr/' + s + '.ts')),
    )
    await import('/brrrr/src/style.css')
    await document.fonts.ready
    const canvas = document.querySelector('canvas'),
      view = new View(canvas)
    view.resize(false)
    await view.load()
    const gl = view.renderer.getContext()
    console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
    const draw = view.draw.bind(view)
    let pilot,
      arena,
      frame,
      progress = 0,
      lens = 1,
      angle = 0,
      pivot = 0.5
    view.draw = function (c = view.camera) {
      const cam = c.clone(false)
      cam.setViewOffset(
        1920,
        1080,
        960 * (1 - 1 / lens),
        1080 * pivot * (1 - 1 / lens),
        1920 / lens,
        1080 / lens,
      )
      if (window.id == 'launch' && progress < 0.19) {
        let b = Math.min(1, progress / 0.19)
        b = b * b * (3 - 2 * b)
        const p = view.hero.position
        cam.position.set(p.x + 1.4 - 2.1 * progress, p.y + 2.25 + progress * 5, p.z + 5.1 + progress * 4)
        cam.lookAt(p.x, p.y + 0.75, p.z - 3)
        cam.rotateZ(-0.058)
        cam.position.lerp(c.position, b)
        cam.quaternion.slerp(c.quaternion, b)
      }
      cam.rotateZ(angle)
      let special = 0.1
      if (window.id === 'getsting') {
        const p = pilot
        const u = progress
        const smooth = (arg) => {
          const t = Math.max(0, Math.min(1, arg))
          return t * t * (3 - 2 * t)
        }
        const b = smooth(u / 0.49)
        const sweep = smooth((u - 0.38) / 0.62)
        const point = (x, y, z, at, up, to, deg, roll) => {
          cam.clearViewOffset()
          cam.near = 0.08
          cam.fov = deg
          cam.position.set(x, p.y + y, -p.z + z)
          cam.lookAt(at, p.y + up, -p.z + to)
          cam.rotateZ(roll)
          cam.updateProjectionMatrix()
        }
        point(
          3.7 - 5 * b + 3.1 * sweep + p.x * b * 0.54,
          5.1 - 3.23 * b + 1.6 * sweep,
          2 - 10 * b - 1.6 * sweep,
          p.x * b * 0.54,
          5.35 - b * 3.25,
          10 - 7 * b,
          44 + b * 11,
          0.1 - 0.18 * b + 0.12 * sweep,
        )
        view.locator.visible = false
      }
      if (['clash', 'guards'].includes(window.id)) {
        const u = progress,
          p = view.hero.position,
          side = 1
        cam.clearViewOffset()
        cam.near = 0.08
        view.locator.visible = false
        if (window.id === 'clash') {
          cam.fov = 52 + 9 * u
          const a = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u * 1.86))
          cam.position.set(
            p.x + 8.7 * (1 - a) + 1.2,
            p.y + 3.45 + 3.2 * Math.sin(u * Math.PI),
            p.z + 6 + 4.2 * a,
          )
          cam.lookAt(p.x, p.y + 0.8, p.z - 3.15 + 2.3 * Math.sin(u * Math.PI))
        } else {
          cam.fov = 51 + 4 * u
          cam.position.set(
            p.x * 0.92 + side * (4 - 7 * u),
            p.y + 6.6 + 2.7 * Math.cos(u * 2.8),
            p.z + 11 - 4 * u,
          )
          cam.lookAt(p.x * 0.93, p.y + 0.94, p.z - 2.45 - 0.8 * u)
        }
        cam.rotateZ(side * (0.082 - u * 0.144))
        cam.updateProjectionMatrix()
      }
      // Reveal the whole formation before the jump, then follow it onto the pad.
      if (window.id === 'gather') {
        const p = view.hero.position,
          u = progress
        const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)))
        const s = smooth((u - 0.015) / 0.52),
          landing = smooth((u - 0.46) / 0.51)
        cam.clearViewOffset()
        cam.near = 0.075
        view.locator.visible = false
        const a = 0.11 - 3.08 * s - 0.66 * landing
        const d = 3.35 + 5.4 * s - 1.2 * landing
        const height = 1.75 + 4.65 * Math.sin(u * Math.PI) + 2.45 * s
        cam.fov = 53 + 7 * Math.sin(u * Math.PI)
        cam.position.set(p.x + d * Math.sin(a), p.y + height, p.z - d * Math.cos(a))
        cam.lookAt(p.x, p.y + 0.81, p.z + 0.15 - 1.3 * Math.sin(u * Math.PI) + 1.25 * s + 0.8 * landing)
        cam.rotateZ(-0.09 + 0.2 * s)
        cam.updateProjectionMatrix()
      }
      // Bank across the Ada rail as the crew threads the pickups.
      if (window.id === 'bank') {
        const p = view.hero.position
        const smooth = (start, end) => {
          const v = Math.max(0, Math.min(1, (frame - start) / (end - start)))
          return v * v * (3 - 2 * v)
        }
        const u = progress * 0.6
        const turn = smooth(1017, 1204)
        const exit = smooth(1162, 1350)
        cam.clearViewOffset()
        cam.near = 0.075
        view.locator.visible = false
        cam.position.set(
          p.x + 2.5 - 7.5 * turn + 3 * exit,
          p.y + 2.4 + 3.9 * u,
          p.z + 6.7 + 1.4 * Math.sin(u * Math.PI),
        )
        cam.lookAt(p.x, p.y + 0.72, p.z - 2.14)
        cam.fov = 56 + 4 * u
        cam.rotateZ(-0.115 + 0.28 * turn - 0.14 * exit)
        cam.updateProjectionMatrix()
      }
      // Follow the launch from the rear, then face 07 at the apex.
      if (window.id === 'spring') {
        const p = view.hero.position,
          u = progress
        const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)))
        const s = smooth((u - 0.185) / 0.47),
          launch = smooth((u - 0.3) / 0.57)
        cam.clearViewOffset()
        cam.near = 0.075
        view.locator.visible = false
        const a = 0.45 + 2.92 * s
        const d = 9.4 - 5.3 * launch
        const height = 5.1 + 2.4 * Math.sin(u * 3.4) - 2.9 * s
        cam.fov = 52 + 9 * Math.sin(u * Math.PI)
        cam.position.set(p.x + d * Math.sin(a), p.y + height, p.z + d * Math.cos(a))
        cam.lookAt(p.x, p.y + 0.5, p.z - 2.2 + 2.8 * s)
        cam.rotateZ(0.13 - 0.27 * s)
        cam.updateProjectionMatrix()
      }
      if (window.id === 'venom' || window.id === 'teeth') {
        const u = window.id === 'venom' ? progress * 1.125 : progress,
          p = view.hero.position
        const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)))
        cam.clearViewOffset()
        cam.near = 0.07
        view.locator.visible = false
        if (window.id === 'venom') {
          // Follow the projectile from the left flank to the lane, then tuck behind 07.
          const follow = smooth((u - 0.12) / 0.58),
            dodge = smooth((u - 0.53) / 0.32)
          cam.position.set(
            7.6 - 7.3 * follow + 0.84 * p.x,
            p.y + 6.2 - 2.55 * follow + 3.05 * dodge,
            p.z + 6.7 - 1.75 * follow + dodge * 1.85,
          )
          cam.lookAt(-4.3 + 4.3 * follow + 0.72 * p.x, p.y + 2.6 - follow * 1.74, p.z - 5.1 + follow * 2.8)
          cam.fov = 52 + 6 * follow
          cam.rotateZ(-0.13 + 0.22 * follow - 0.2 * dodge)
        } else {
          // Long lens on the last bend, pushing in as the wall catches the light.
          const brake = smooth((u - 0.7) / 0.3)
          cam.position.set(p.x - 1.4 + 2.7 * u, p.y + 2.85 - 1.51 * u, p.z - 10 + 4.8 * u)
          cam.lookAt(p.x * 0.96, p.y + 1.7 - 0.18 * u, p.z + 2.3)
          cam.fov = 40 - u * 6 - 2 * brake
          cam.rotateZ(0.09 - 0.16 * u)
        }
        cam.updateProjectionMatrix()
      }
      if (window.id === 'surge') {
        // Follow one Ampere clear, from the Thread Block to the exposed visor.
        const { x, y, z } = arena
        const smooth = (start, end) => {
          const t = Math.max(0, Math.min(1, (frame - start) / (end - start)))
          return t * t * (3 - 2 * t)
        }
        const angle = (cx, cy, cz, ax, ay, az, fov, roll) => {
          cam.clearViewOffset()
          cam.near = 0.08
          cam.position.set(x + cx, y + cy, -z + cz)
          cam.lookAt(x + ax, y + ay, -z + az)
          cam.rotateZ(roll)
          cam.fov = fov
          cam.updateProjectionMatrix()
        }
        view.locator.visible = false
        if (frame < 6446) {
          const u = smooth(6325, 6460)
          angle(-3 + 5.2 * u, 3.2 + 3.7 * u, 5 + 9 * u, 0, 3.8 - u, -6 + 5 * u, 43 + 10 * u, -0.1 + 0.19 * u)
        } else if (frame < 6570) {
          const u = smooth(6440, 6575)
          angle(
            -10.1 + 1.5 * u,
            5.2 - 2.25 * u,
            14 - 6.7 * u,
            -2 - 1.5 * u,
            2.1,
            2.7 - 5.3 * u,
            51 + 9 * u,
            0.11 - u * 0.21,
          )
        } else if (frame < 6730) {
          const u = smooth(6550, 6730)
          angle(
            -2.2 + 8.7 * u,
            7.7 - 3.2 * u,
            11.6 - 1.8 * u,
            -0.6 + 3.4 * u,
            3 - 0.9 * u,
            -2,
            53 + 4 * u,
            -0.1 + 0.23 * u,
          )
        } else {
          const u = smooth(6730, 6915)
          angle(-6.7 - 0.8 * u, 4.6 - 1.0 * u, 3.7 - 5.2 * u, 0.7, 3.1, -4.8, 49 + 11 * u, 0.09 - 0.24 * u)
        }
      }
      if (window.id === 'deadlock') {
        // Deadlock's third dive. Track the eye, then see the stomp from the side.
        const { x, y, z } = arena
        const rise = (start, end) =>
          0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, (frame - start) / (end - start))))
        const shot = (cx, cy, cz, ax, ay, az, fov, roll) => {
          cam.clearViewOffset()
          cam.near = 0.08
          cam.position.set(x + cx, y + cy, -z + cz)
          cam.lookAt(x + ax, y + ay, -z + az)
          cam.rotateZ(roll)
          cam.fov = fov
          cam.updateProjectionMatrix()
        }
        view.locator.visible = false
        if (frame < 7492) {
          const u = rise(7380, 7498)
          const lift = rise(7428, 7480)
          shot(
            3.2 - 7 * u,
            4 - 1.8 * u,
            11.9 + 1.7 * u,
            -1.1,
            5 + 0.63 * lift - 2 * rise(7477, 7494),
            -4.4,
            48 + 3 * u,
            0.1 - 0.19 * u,
          )
        } else {
          const u = rise(7480, 7600)
          const drop = rise(7484, 7513)
          const rebound = rise(7548, 7573)
          shot(
            -8.8 + 5.2 * u,
            5.6 + 2.9 * u,
            -0.5 + 6.7 * u + 3 * rebound,
            -1.25,
            3.2 - 0.95 * drop + 3.75 * rebound,
            -2.35 + rebound,
            47 - 10 * u + 19 * rebound,
            -0.12 + 0.21 * u,
          )
        }
      }
      if (window.id === 'recruits') {
        // Rubin, 4 to 32 without an edit. Swing wide as the rail turns into the launch.
        const p = view.hero.position,
          u = progress
        const rise = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))
        const first = rise(u / 0.31),
          climb = rise((u - 0.35) / 0.31),
          fly = rise((u - 0.665) / 0.29),
          apex = rise((u - 0.73) / 0.255)
        cam.clearViewOffset()
        cam.near = 0.075
        view.locator.visible = false
        cam.position.set(
          p.x + 1.25 - 0.97 * first + 4.9 * fly + 2.7 * apex,
          p.y + 2.44 + 2.64 * first - 3.93 * climb + 6.21 * fly - 4.35 * apex,
          p.z + 4.65 + 1.9 * first + 1.2 * climb + 1.05 * fly - 15.4 * apex,
        )
        cam.lookAt(
          p.x - 0.33 + 0.74 * fly + 0.52 * apex,
          p.y + 0.36 + climb * 1.14 - 1.6 * fly,
          p.z - 1.52 + 0.8 * first - 0.48 * fly + 2.35 * apex,
        )
        cam.fov = 52 + 6 * first + 2 * climb - 5 * fly
        cam.rotateZ(0.1 - 0.23 * first + 0.24 * climb - 0.27 * fly)
        cam.updateProjectionMatrix()
      }
      draw(cam, special)
    }
    window.run = async (
      [, start, end, z1 = 1, z2 = z1, p = 0.5, tilt = 0],
      lvl,
      inputs,

      fullStep = 2,
    ) => {
      const g = new Game(lvl)
      let tick = 0
      await view.warm(lvl)
      let from = Math.max(0, start - 144)
      const advance = (to) => {
        while (tick < to) {
          view.last.set(g.p.x, g.p.y, -g.p.z)
          view.trail.record(g.p.x)
          g.step(inputs[tick])
          tick++
          if (g.tick === 1) g.emit('kernel')
          if (tick > from)
            for (let e of g.events) {
              view.signal(e.type, g.tick / 120, g.p.z, e.value)
            }
        }
      }
      advance(from)
      view.signal('recover', g.tick / 120, g.p.z)
      view.last.set(g.p.x, g.p.y, -g.p.z)
      let t0 = from
      for (let t = from; t <= end; t = t < start ? Math.min(t + 4, start) : t + fullStep) {
        advance(t)
        let u = Math.max(0, (t - start) / (end - start))
        pilot = g.p
        arena = g.boss.center
        frame = t

        progress = u
        lens = z1 + u * (z2 - z1)
        angle = tilt * (1 - 2 * u)
        pivot = p
        let dt = Math.min(0.05, Math.max(1 / 120, (t - t0) / 120))
        t0 = t
        if (g.finished && tick > g.tick + 2) view.finish(g, (tick - g.tick) / 120, dt)
        else view.render(g, defaults, dt, 1)
        if (t >= start) await window.storeFrame(t, canvas.toDataURL('image/jpeg', 0.98).split(',')[1])
      }
    }
  })
  let folder
  await page.exposeFunction('storeFrame', (t, b) =>
    write(folder + String(t).padStart(5, '0') + '.jpg', Buffer.from(b, 'base64')),
  )
  for (let [id, shot] of Object.entries(shots)) {
    if (keys.length && !keys.includes(id)) continue
    folder = dir + 'game/' + id + '/'
    mkdirSync(folder, { recursive: true })
    await page.evaluate((id) => (window.id = id), id)
    const lvl = shot[0]
    const inputs = [...decode(clears[lvl].tape)]
    // A later steering input leaves the whole crew clear of the splash.
    if (id === 'venom') {
      for (let t = 6250; t < 6400; t++) inputs[t] = { x: t >= 6291 && t < 6327 ? 1 : 0 }
    }
    console.log(id, shot.join(','))
    await page.evaluate((a) => run(...a), [shot, lvl, inputs.slice(0, shot[2] + 2), shot[7] ?? 2])
  }
} finally {
  await browser.close()
  await server.close()
}
