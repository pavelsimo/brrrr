// Fixed 1080p, two physics ticks per draw. Measure CPU work and WebGL
// submission without the display refresh cap. See render-budget.mjs for GPU time.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import clears from './pilot/clears.json' with { type: 'json' }

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route('**/timing.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'timing.html')
  const result = await page.evaluate(async (clears) => {
    const [{ View }, { Game }, { Student }, { defaults }, { decode }, { levels }] = await Promise.all([
      import('./src/view.ts'),
      import('./src/sim.ts'),
      import('./src/student.ts'),
      import('./src/save.ts'),
      import('./tests/pilot/tape.ts'),
      import('./src/levels.ts'),
    ])
    const view = new View(document.querySelector('canvas'))
    const gl = view.renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const device = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    await view.load()
    view.wardrobe.wear('Classic', 'Classic')
    const rows = []
    for (const level of levels) {
      const g = new Game(level)
      const student = new Student(level)
      const start = performance.now()
      await view.warm(level)
      const ready = performance.now()
      view.resetCamera = true
      view.last.set(g.p.x, g.p.y, -g.p.z)
      const draw = () => view.render(g, defaults, 1 / 60, 1, undefined, student)
      draw()
      const first = performance.now()
      // Let the optional Hopper model finish loading between tasks.
      if (level === 'hopper') await new Promise((resolve) => setTimeout(resolve, 500))
      const times = []
      const tape = [...decode(clears[level].tape)]
      for (let i = 0; i < tape.length && !g.finished; i += 2) {
        const before = performance.now()
        g.step(tape[i])
        view.last.set(g.p.x, g.p.y, -g.p.z)
        if (!g.finished && i + 1 < tape.length) g.step(tape[i + 1])
        draw()
        times.push(performance.now() - before)
      }
      if (!g.finished) throw Error('Incomplete replay on ' + level)
      if (gl.isContextLost()) throw Error('Lost WebGL context on ' + level)
      times.sort((a, b) => a - b)
      rows.push({
        level,
        warmMs: Math.round(ready - start),
        firstDrawMs: Math.round(first - ready),
        frames: times.length,
        meanMs: +(times.reduce((a, b) => a + b) / times.length).toFixed(3),
        p95Ms: +times[Math.floor(0.95 * times.length)].toFixed(2),
        maxMs: +times.at(-1).toFixed(2),
      })
    }
    // Keep Ada visible and cycle three previews through the two remaining slots.
    // Shared programs can stay cached, but evicted materials must release their references.
    const previewCycle = async () => {
      for (const id of ['tesla', 'volta', 'ampere']) await view.warm(id)
      return view.renderer.info.programs.reduce((sum, program) => sum + program.usedTimes, 0)
    }
    const refs = await previewCycle()
    if ((await previewCycle()) > refs) throw Error('Shader references grew after preview eviction')
    return { device, rows }
  }, clears)
  if (errors.length) throw Error(errors.join('\n'))
  console.log(result.device)
  console.table(result.rows)
} finally {
  await browser?.close()
  await server.close()
}
