import { writeFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { rail, pads, tunnel } from './routes.ts'
const server = await preview({ preview: { host: '127.0.0.1', port: 4318 } })
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const film = process.env.FILM === '1'
  const script = film ? '120,' + tunnel + ',200' : [rail, '1 r', pads, '1 r', tunnel].join(',')
  await page.addInitScript(
    ({ script, low, film }) => {
      localStorage.setItem('brrrr.warp.settings', JSON.stringify({ low }))
      const queue = script.split(',').map((b) => b.split(' '))
      const native = window.requestAnimationFrame.bind(window)
      const codes = {
        a: 'KeyA',
        s: 'KeyS',
        d: 'KeyD',
        w: 'KeyW',
        j: 'Space',
        g: 'ShiftLeft',
        r: 'KeyR',
      }
      let held = '',
        ticks = 0,
        fake = 0,
        last = 0,
        steps = 0
      window.times = []
      const start = () => {
        document.getElementById('start').click()
        document.getElementById('play').click()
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
          if (ticks === 0) {
            const [length, keys = ''] = queue.shift() || [120, '']
            ticks = Number(length)
            for (const c of held)
              if (!keys.includes(c)) window.dispatchEvent(new KeyboardEvent('keyup', { code: codes[c] }))
            for (const c of keys)
              if (!held.includes(c)) window.dispatchEvent(new KeyboardEvent('keydown', { code: codes[c] }))
            held = keys
          }
          const step = Math.min(2, ticks)
          ticks -= step
          steps += step
          cb((fake += (step * 1000) / 120))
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
