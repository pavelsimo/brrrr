// Fixed viewpoints isolate GPU cost from the live pilot and browser frame cap.
// Run on hardware with WebGL 2 timer queries. For full frame times use perf.mjs.
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text())
  })
  await page.route('**/budget.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'budget.html')
  const result = await page.evaluate(async () => {
    const [{ View }, { Game }, { Student }, { Panic }, { defaults }, { levels }] = await Promise.all([
      import('./src/view.ts'),
      import('./src/sim.ts'),
      import('./src/student.ts'),
      import('./src/panic.ts'),
      import('./src/save.ts'),
      import('./src/levels.ts'),
    ])
    const canvas = document.querySelector('canvas')
    const view = new View(canvas)
    const gl = view.renderer.getContext()
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if (!ext) throw Error('This renderer does not expose GPU timing')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const device = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    view.resize(false)
    await view.load()
    const rows = []
    for (const level of levels) {
      await view.warm(level)
      for (const scene of ['start', 'hub', 'arena']) {
        const g = new Game(level),
          s = new Student(level)
        if (scene === 'arena') {
          g.tick = 500
          const b = g.boss
          g.anchor = b.center
          g.p = { ...b.center, z: b.center.z - 7 }
          g.ground = 'dome'
          g.lanes = g.awake = 32
          b.age = 220
          b.actAt = 10
          b.act = 2
          b.hits = b.spec.hp
          b.panic = new Panic(level)
          b.panic.step(b, g, 0, 0, -7)
        } else if (scene === 'hub') {
          const deck = g.course.terrain.find((q) => q.id === (g.course.crossing ?? 'dispatch'))
          g.p = { x: deck.x, z: deck.z, y: deck.y }
          g.tick = 600
          g.ground = deck.id
          g.anchor = deck
        }
        view.resetCamera = true
        view.last.set(g.p.x, g.p.y, -g.p.z)
        const draw = () => view.render(g, defaults, 1 / 60, 1, undefined, s)
        for (const scale of [1, 0.75]) {
          view.scale = scale
          view.resize(false)
          for (let i = 0; i < 5; i++) draw()
          const times = []
          for (let i = 0; i < 11; i++) {
            const query = gl.createQuery()
            gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
            draw()
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            gl.flush()
            const deadline = performance.now() + 5000
            while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
              if (gl.isContextLost() || performance.now() > deadline) throw Error('GPU query timed out')
              await new Promise((resolve) => setTimeout(resolve, 4))
            }
            if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error('GPU timer reset during measurement')
            times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6)
            gl.deleteQuery(query)
          }
          times.sort((a, b) => a - b)
          rows.push({
            level,
            scene,
            width: canvas.width,
            height: canvas.height,
            medianMs: +times[5].toFixed(2),
            draws: view.renderer.info.render.calls,
          })
        }
      }
    }
    return { device, rows }
  })
  console.log(result.device)
  console.table(result.rows)
} finally {
  await browser?.close()
  await server.close()
}
