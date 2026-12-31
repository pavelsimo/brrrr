import { clipInfo, setupCamera } from './skill-camera.mjs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
const [era = 'before', ...ids] = process.argv.slice(2)
const root = resolve(process.env.ROOT || '.')
const out = resolve('output/gauntlet/' + era)
mkdirSync(out, { recursive: true })
const data = JSON.parse(readFileSync(process.env.TAPES || 'output/gauntlet/' + era + '.json'))
const server = await createServer({ root, server: { host: '127.0.0.1', hmr: false, watch: null } })
const fps = Number(process.env.FPS || 12)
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
  for (const id of ids.length ? ids : Object.keys(data)) {
    const q = data[id][process.env.LINE || 'fast']
    const z = Number(
      process.env[id] ??
        {
          tesla: 309,
          hopper: 273,
          volta: 498,
          ampere: 260,
          kepler: 121,
          rubin: 75,
          fermi: 86,
          maxwell: 356,
          pascal: 62,
          turing: 21,
          blackwell: 365,
          ada: 400,
        }[id],
    )
    let from = Math.max(0, (q.frames.find((f) => f[3] >= z)?.[0] ?? 1) - 0.5)
    const duration = +process.env.DURATION || 6
    console.log(id, from, duration)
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
    await page.evaluate(
      async ({ id, tape, from, duration, fps, checkpoint, info }) => {
        const { v, canvas, Game, Student, defaults, decode } = window.run
        const s = new Student(id),
          g = new Game(id)
        await v.warm(id)
        v.resetCamera = true
        if (checkpoint) {
          const dock = g.course.terrain.find((s) => s.id === checkpoint.id)
          g.tick = checkpoint.tick
          g.lifts = g.course.lifts(g.tick)
          g.p = { x: dock.x, y: dock.y, z: dock.z + checkpoint.dz }
          g.ground = dock.id
          g.anchor = { ...dock }
          g.lanes = g.awake = 32
          g.v.z = 12
        }
        const start = g.tick + Math.round(from * 120)
        let tap = -1
        for (const i of decode(tape)) {
          g.step(i)
          if (i.jump) tap = g.tick + 18
          if (g.tick < start - 40) continue
          for (const e of g.events) v.signal(e.type, g.tick / 120, g.p.z, e.value, g.p)
          if ((g.tick - start) % (120 / fps)) continue
          v.last.set(g.p.x, g.p.y, -g.p.z)
          v.render(g, defaults, 1 / fps, 1, undefined, s)
          if (g.tick >= start)
            await window.save(
              (info ? window.annotate(canvas, info, g, i, tap > g.tick) : canvas).toDataURL(
                'image/jpeg',
                0.92,
              ),
            )
          if (g.tick >= start + duration * 120 - 1) break
        }
      },
      {
        id,
        tape: q.tape,
        from,
        duration,
        fps,
        checkpoint: q.checkpoint,
        info: era === 'shortcuts' ? clipInfo(id) : null,
      },
    )
    writer.stdin.end()
    if (await done) throw new Error('Encoder failed')
  }
} finally {
  await browser.close()
  await server.close()
}
