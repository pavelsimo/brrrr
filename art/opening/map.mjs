// Capture the final two seconds of the city fly-in at twice delivery resolution.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const fps = process.argv.includes('--trailer') ? 60 : 24
const folder = fps === 60 ? 'test-results/cut/map60' : 'test-results/opening/map'
mkdirSync(folder, { recursive: true })
const width = 3840
const height = 2160
const server = await createServer({
  plugins: [
    {
      name: 'offline-map-resolution',
      enforce: 'pre',
      transform(code, id) {
        // Only lift the real-time resolution cap for this offline camera.
        if (id.endsWith('/src/skyline.ts'))
          return code.replace('2400 / Math.max(w, h)', width + ' / Math.max(w, h)')
      },
    },
  ],
  server: { host: '127.0.0.1', port: 5872, hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
try {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.route('**/brrrr/shoot', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="stylesheet" href="./src/style.css"><canvas id="game"></canvas>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'shoot')
  await page.exposeFunction('storeFrame', (frame, data) =>
    writeFileSync(folder + '/' + String(frame).padStart(4, '0') + '.png', Buffer.from(data, 'base64')),
  )
  await page.evaluate(async (fps) => {
    const [{ View }, { skyline, rail }, { Flight }, { Bloom }] = await Promise.all(
      ['view', 'skyline', 'flight', 'bloom'].map((s) => import('/brrrr/src/' + s + '.ts')),
    )
    await document.fonts.ready
    const view = new View(document.querySelector('canvas'))
    view.resize(false)
    await view.load()
    const sky = document.createElement('canvas')
    const city = skyline(sky, view)
    await city.ready
    city.resize(innerWidth, innerHeight, false)
    if (sky.width !== innerWidth || sky.height !== innerHeight) throw Error('Map capture resolution capped')
    const pilot = new Flight(rail(0))
    let q
    const draw = Bloom.prototype.draw
    Bloom.prototype.draw = function (renderer, scene, camera, ...args) {
      const { x, y, z } = pilot
      // Start on the visor and pull up to reveal the courses behind the pilot.
      const angle = 2.42 * q + 0.14
      const distance = 6.25 + 11.6 * q
      camera.position.set(
        x + distance * Math.cos(angle),
        y + 2.4 + 14 * q,
        z + 1.65 + distance * Math.sin(angle),
      )
      camera.lookAt(x + 2.4 * q, y + 1.55 - 4.2 * q, z + 0.9 - 4.5 * q)
      camera.rotateZ(0.1 - 0.2 * q)
      camera.updateMatrixWorld()
      return draw.call(this, renderer, scene, camera, ...args)
    }
    // Preserve the original flight path and sample at film frame centres.
    let tick = -45
    for (let frame = 0; frame < 2 * fps; frame++) {
      const sample = 45 + Math.floor(((frame + 0.5) * 60) / fps)
      while (tick <= sample) {
        const u = tick++ / 299
        const turn = Math.min(1, Math.max(0, (u - 0.21) * 1.95))
        pilot.step(
          1 / 74,
          Math.cos(turn * 1.52),
          -Math.sin(turn * 1.52),
          0.68 * Math.sin(u * 6.28),
          u > 0.5 && u < 0.76,
          false,
        )
      }
      const u = sample / 299
      q = u * u * (3 - 2 * u)
      city.draw(1 + 5 * q, 0, 1, 1 + sample / 74, 0, 12, pilot)
      await window.storeFrame(frame + 1, sky.toDataURL('image/png').split(',')[1])
    }
  }, fps)
} finally {
  await browser.close()
  await server.close()
}
