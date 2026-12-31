import { clipInfo, setupCamera } from './skill-camera.mjs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
const ids = process.argv.slice(2)
const root = resolve('.')
const out = resolve('output/gauntlet/shortcuts')
mkdirSync(out, { recursive: true })
const server = await createServer({ root, server: { host: '127.0.0.1', hmr: false, watch: null } })
const fps = Number(process.env.FPS || 24)
await server.listen()
const browser = await chromium.launch({
  args: ['--ignore-gpu-blocklist', '--use-angle=gl', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 432 } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  await page.route('**/proof.html', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto(server.resolvedUrls.local[0] + 'proof.html')
  await page.evaluate(setupCamera)
  let writer
  await page.exposeFunction('save', async (data) => {
    const b = Buffer.from(data.split(',')[1], 'base64')
    if (!writer.stdin.write(b)) await new Promise((r) => writer.stdin.once('drain', r))
  })
  console.log(
    await page.evaluate(async () => {
      const [{ View }, { Game }, { Student }, { defaults }, { decode }] = await Promise.all([
        import('./src/view.ts'),
        import('./src/sim.ts'),
        import('./src/student.ts'),
        import('./src/save.ts'),
        import('./tests/pilot/tape.ts'),
      ])
      const canvas = document.querySelector('canvas'),
        v = new View(canvas)
      defaults.low = true
      v.resize(true)
      await v.load()
      v.wardrobe.wear('Classic', 'Classic')
      window.run = { v, canvas, Game, Student, defaults, decode }
      const gl = v.renderer.getContext()
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  for (const id of ids.length
    ? ids
    : ['tesla', 'hopper', 'hopper-local', 'volta', 'ampere', 'pascal', 'fermi', 'ada']) {
    writer = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-an',
        '-vcodec',
        'libx264',
        '-threads',
        '3',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        out + '/' + id + '.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = new Promise((r) => writer.once('close', r))
    console.log(
      await page.evaluate(
        async ({ id, fps, info }) => {
          const { v, canvas, Game, Student, defaults } = window.run
          const [name, mode] = id.split('-')
          const s = new Student(name),
            g = new Game(name)
          await v.warm(name)
          v.resetCamera = true
          const [source, tick, speed, picks] = {
            tesla: ['k0x1', 100, 12, [582]],
            hopper: ['join1', 100, 12.2, [1, 80, 140, 200, 270, 350, 400, 480, 520, 560, 620]],
            ada: ['join2', 100, 12.2, [1, 20, 45, 75, 95, 115, 145, 190, 250, 315, 375, 430, 480, 540]],
            volta: [
              'join3',
              100,
              12.2,
              [1, 40, 90, 120, 165, 205, 240, 290, 355, 410, 460, 510, 580, 630, 700],
            ],
            ampere: ['join1', 240, 0, [700]],
            fermi:
              mode === 'late'
                ? ['join2', 100, 12.2, [1, 110, 220, 350, 480, 610]]
                : ['pinB', 100, 12.2, [1, 45, 85, 130, 180, 225, 270, 335, 385, 425, 460, 505]],
            pascal: ['piston3', 500, 0, [1, 30, 50, 80, 110, 135, 160, 185, 210, 230, 260, 280]],
          }[name]
          g.tick = tick
          g.lifts = g.course.lifts(tick)
          const q = g.course.terrain.find((s) => s.id === source) || g.lifts.find((s) => s.id === source)
          g.ground = source
          g.anchor = { ...q }
          g.p = { x: q.x, z: q.z, y: q.y }
          g.v = { x: 0, z: speed, y: 0 }
          g.lanes = g.awake = mode === 'rescue' ? 8 : 32
          if (name === 'fermi' && mode !== 'late') {
            g.ground = ''
            g.land(q)
          }
          if (name === 'tesla') g.p.x = -5
          if (name === 'pascal') {
            g.p.x -= 3.2
            g.p.z -= 1
          }
          if (name === 'volta' && !mode) g.p.x += 4.8
          let hop = 0
          let one = false,
            two = false,
            jumped = new Set()
          const ctrl = (t) => {
            const z = g.p.z - q.z,
              dx = g.p.x - q.x,
              steer = (tx, w = 0.55, k = 0.1) =>
                Math.abs(tx - dx - g.v.x * k) > w ? Math.sign(tx - dx - g.v.x * k) : 0
            if (name === 'tesla') {
              const at = g.p.z
              const aim = at < 366 ? -6.2 : at < 377 ? -8.6 : at < 385 ? -5.7 : 2
              const jump = !!(g.ground && at > [366, 377, 385][hop])
              if (jump) hop++
              return {
                z: 1,
                x: steer(aim - q.x, 0.26, 0.08),
                gather: at > 357 && at < 398,
                jump,
                jumpHeld: true,
              }
            }
            if (mode === 'local' || mode === 'late') return { z: 1 }
            if (name === 'hopper') {
              let tx = !one ? 0 : z < 38 ? 6.8 : z < 43 ? 5.5 : 0
              let jump =
                !one && z > 24 && g.ground === 'expressRear'
                  ? (one = true)
                  : !two && z > 41 && g.ground === 'stationClock'
                    ? (two = true)
                    : false
              return { z: 1, x: steer(tx), gather: z > 14 && z < 60, jump, jumpHeld: true }
            }
            if (name === 'volta')
              return {
                z: 1,
                x: steer(z < 8 ? 4.8 : z < 24 ? -5.2 : z < 40 ? 0 : z < 56 ? 5.2 : 0, 0.55, 0.08),
              }
            if (name === 'ampere') {
              if (mode === 'center') return { gather: z < 10 || (z > 31 && z < 45), z: 1 }
              const aim = z < 12 ? -5.1 : z < 24 ? 0 : z < 49 ? 5.1 : 0
              return { x: steer(aim, 0.3, 0.08), gather: z < 13 || (z > 30 && z < 50), z: 1 }
            }
            if (name === 'ada')
              return { z: 1, jump: t === 0, jumpHeld: true, gather: t < 45 || mode === 'rail' }
            if (name === 'pascal') return { z: t > 30 ? 1 : 0, gather: true, jump: t === 80, jumpHeld: true }
            if (name === 'fermi') {
              let tx = z < 25 ? 1 : z < 33 ? 2 : z < 42 ? 0 : -2
              let s = g.ground,
                takeoff =
                  s === 'pinB'
                    ? 2
                    : s === 'chord'
                      ? 18
                      : s === 'bank3'
                        ? 28
                        : s === 'bank4'
                          ? 38
                          : s === 'bank5'
                            ? 48
                            : 95
              const jump = !!s && !jumped.has(s) && z > takeoff
              if (jump) jumped.add(s)
              return { z: 1, x: steer(tx, 0.65), jump, jumpHeld: true, gather: true }
            }
          }
          let log = [],
            last = ''
          let tap = -1
          for (let t = 0; t < picks.at(-1); t++) {
            const i = ctrl(t)
            g.step(i)
            if (i.jump) tap = g.tick + 18
            for (const e of g.events) v.signal(e.type, g.tick / 120, g.p.z, e.value, g.p)
            const here = g.ground || g.coil
            if (here && here !== last) {
              last = here
              log.push([t, here, g.lanes])
            }
            if (t % (120 / fps)) continue
            v.last.set(g.p.x, g.p.y, -g.p.z)
            v.render(g, defaults, 1 / fps, 1, undefined, s)
            await window.save(window.annotate(canvas, info, g, i, tap > g.tick).toDataURL('image/jpeg', 0.92))
          }
          return [id, log, g.machines.locks]
        },
        { id, fps, info: clipInfo(id) },
      ),
    )
    writer.stdin.end()
    if (await done) throw new Error('Encoder failed')
  }
} finally {
  await browser.close()
  await server.close()
}
