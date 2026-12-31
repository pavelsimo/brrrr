// Run GPU=1 node art/previews.mjs from the project root to refresh the course cards.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { levels } from '../src/levels.ts'

// Pass course IDs to update just those cards when the art changes.
const requested = process.argv.slice(2)
for (const name of requested) {
  if (!levels.includes(name)) throw new Error('Unknown course ' + name)
}

// Flythrough phase, eye and target in course coordinates (+Z forward), vertical FOV, roll.
const shots = {
  tesla: [0.28, [1, 11, 132], [1, 6, 152], 56, -0.04],
  hopper: [0.79, [-1, 20, 39], [-4, 21, 72], 54, 0],
  volta: [0.35, [2, 14, 215], [6.8, 7.2, 235], 55, 0],
  ampere: [0.47, [-2, 10, 94], [2, 6, 118], 54, -0.035],
  kepler: [0.35, [-6.4, 17.4, 148], [-4.3, 7.3, 173], 59, -0.035],
  rubin: [0.87, [-6, 7, 1], [0, 10, 26], 54, -0.055],
  fermi: [0.51, [-6, 11, 20], [7, 6, 42], 53, 0.045],
  maxwell: [0.86, [9, 8.9, 17], [-7, 4.5, 34], 51, 0.054],
  pascal: [0.74, [7, 18, 42], [3, 16, 63], 49, -0.06],
  turing: [0.72, [-3, 31, 72], [-7, 21, 97], 54, -0.035],
  blackwell: [0.52, [5, 21, 79], [11, 16, 104], 58, -0.035],
  ada: [0.79, [5, 12, 12], [0, 6, 36], 55, 0.03],
}

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    args:
      process.env.GPU === '1'
        ? ['--ignore-gpu-blocklist', '--use-angle=gl']
        : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } })
  await page.route('**/previews.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="stylesheet" href="./src/style.css?direct"><canvas></canvas>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'previews.html')
  await page.evaluate(async () => {
    const [{ View }, { Game }, { Flythrough }, { defaults }] = await Promise.all([
      import('./src/view.ts'),
      import('./src/sim.ts'),
      import('./src/flythrough.ts'),
      import('./src/save.ts'),
    ])
    const canvas = document.querySelector('canvas')
    const view = new View(canvas)
    view.resize(false)
    await view.load()
    window.capture = async (level, [phase, [x, y, z], [tx, ty, tz], fov, roll]) => {
      await view.warm(level)
      // Hopper loads its scenery separately from shader warmup.
      if (level === 'hopper') {
        const deadline = performance.now() + 15000
        while (!view.rails.children.length) {
          if (performance.now() > deadline) throw Error('Hopper scenery did not load')
          await new Promise((resolve) => requestAnimationFrame(resolve))
        }
      }
      const game = new Game(level)
      const tour = new Flythrough(game)
      tour.advance(tour.seconds * phase)
      const camera = view.camera.clone()
      camera.position.set(x, y, -z)
      camera.lookAt(tx, ty, -tz)
      camera.rotateZ(roll)
      camera.near = 2
      camera.fov = fov
      camera.updateProjectionMatrix()
      view.resetCamera = true
      view.render(game, defaults, 0, 1, undefined, undefined, undefined, {
        preview: tour.preview,
        cameraFor: () => camera,
      })
      if (view.renderer.getContext().isContextLost()) throw Error('Lost WebGL context on ' + level)

      // Downsample the HUD-free frame before WebP encoding.
      const card = document.createElement('canvas')
      card.width = 1280
      card.height = 720
      const ctx = card.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, card.width, card.height)
      return card.toDataURL('image/webp', 0.86).split(',')[1]
    }
  })
  for (const level of requested.length ? requested : levels) {
    const data = await page.evaluate(([level, shot]) => window.capture(level, shot), [level, shots[level]])
    await writeFile('public/previews/' + level + '.webp', Buffer.from(data, 'base64'))
  }
} finally {
  await browser?.close()
  await server.close()
}
