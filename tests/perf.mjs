import { writeFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import routes from './pilot/routes.json' with { type: 'json' }
const server = await preview({ preview: { host: '127.0.0.1', port: 4318 } })
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const film = process.env.FILM === '1'
  const script = film ? '120,' + routes.tunnel + ',200' : routes.rail
  await page.addInitScript(
    ({ script, low, film }) => {
      localStorage.setItem('brrrr.warp.settings', JSON.stringify({ low, holdGather: true }))
      const queue = script.split(',').map((b) => b.split(' '))
      const native = window.requestAnimationFrame.bind(window)
      const codes = {
        a: 'KeyA',
        s: 'KeyS',
        d: 'KeyD',
        w: 'KeyW',
        j: 'Space',
        g: 'ShiftLeft',
        b: 'KeyB',
      }
      let held = '',
        ticks = 0,
        fake = 0,
        last = 0,
        steps = 0
      window.times = []
      const start = () => {
        document.getElementById('start').click()
        document.getElementById('nextCourse').click()
        document.getElementById('play').click()
        document.getElementById('skip').click()
      }
      window.requestAnimationFrame = (cb) =>
        native((now) => {
          if (film && !last) {
            const video = document.querySelector('canvas').captureStream(60)
            const Base = window.AudioContext
            window.AudioContext = class extends Base {
              constructor() {
                super()
                window.a = this
                window.sink = this.createMediaStreamDestination()
              }
            }
            const connect = AudioNode.prototype.connect
            AudioNode.prototype.connect = function (node, ...args) {
              if (window.a && node === window.a.destination) connect.call(this, window.sink)
              return connect.call(this, node, ...args)
            }
            start()
            video.addTrack(window.sink.stream.getAudioTracks()[0])
            const chunks = []
            const recorder = (window.recorder = new MediaRecorder(video, {
              mimeType: 'video/webm;codecs=vp8,opus',
              videoBitsPerSecond: 10000000,
            }))
            recorder.ondataavailable = (event) => chunks.push(event.data)
            recorder.onstop = () => {
              window.movie = new Blob(chunks)
            }
            recorder.start()
          } else if (!last) start()
          if (last) window.times.push(now - last)
          last = now
          if (document.querySelector('#rush.charging')) {
            cb((fake += 1000 / 60))
            return
          }
          if (ticks === 0) {
            const [length, keys = ''] = queue.shift() || [120, '']
            ticks = Number(length)
            // j starts a fresh jump, t releases it. Otherwise keep Space down.
            const next = keys.replace('t', '') + (held.includes('j') && !/[jt]/.test(keys) ? 'j' : '')
            for (const c of held)
              if (!next.includes(c) || (c === 'j' && keys.includes(c)))
                window.dispatchEvent(new KeyboardEvent('keyup', { code: codes[c] }))
            for (const c of next)
              if (!held.includes(c) || (c === 'j' && keys.includes(c)))
                window.dispatchEvent(new KeyboardEvent('keydown', { code: codes[c] }))
            held = next
          }
          const step = Math.min(2, ticks)
          const timer = document.getElementById('time')
          const before = timer.textContent
          cb((fake += (step * 1000) / 120))
          // A hit freezes the race for a few frames. Keep timing those draws.
          if (
            step === 2 &&
            before !== '00.00' &&
            timer.textContent === before &&
            !document.getElementById('result').open
          )
            return
          ticks -= step
          steps += step
          if (film && !window.done && !queue.length && ticks <= 0) {
            window.recorder.stop()
            window.done = true
          } else if (!film) window.done = steps >= 7200
        })
    },
    { script, film, low: process.env.LOW === '1' },
  )
  page.on('pageerror', console.error)
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.done, null, { timeout: 180000, polling: 500 })
  if ((await page.locator('#course').textContent()) !== 'Hopper') throw Error('Expected Hopper replay')
  if (film) {
    await page.waitForFunction(() => window.movie, null, { polling: 100 })
    await mkdir('test-results', { recursive: true })
    const movie = await page.evaluate(async () => {
      const r = new FileReader()
      return new Promise((resolve) => {
        r.onload = () => resolve(r.result)
        r.readAsDataURL(window.movie)
      })
    })
    await writeFile('test-results/hopper.webm', Buffer.from(movie.split(',')[1], 'base64'))
  }
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      const t = window.times.sort((a, b) => a - b)
      return {
        gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        frames: t.length,
        median: t[Math.floor(t.length * 0.5)],
        p95: t[Math.floor(t.length * 0.95)],
        max: t.at(-1),
        best: document.getElementById('best').textContent,
      }
    }),
  )
} finally {
  await browser.close()
  await server.close()
}
